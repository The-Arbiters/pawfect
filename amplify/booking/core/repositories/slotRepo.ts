import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  type QueryCommandInput,
  type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';
import type { z } from 'zod';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../shared/errors';
import {
  addDaysToDateString,
  buildProviderPk,
  buildSlotSk,
  diffSlots,
  generateDesiredSlots,
  sriLankaDateBoundsUtc,
  toSriLankaDateString,
} from '../availability/slotMath';
import { KEY_PREFIX, TABLE_ENV } from '../constants';
import { resolveRepoDeps, type DocClientLike, type RepoDeps } from '../db';
import { assertValidTimeRange, toCanonicalIso } from '../time';
import {
  DAYS_OF_WEEK,
  DEFAULT_BOOKING_POLICY,
  type AvailabilityExceptionRecord,
  type AvailabilityRuleRecord,
  type AvailabilitySlotRecord,
  type DayOfWeek,
  type MaterializationResult,
  type ProviderRecord,
  type PublicSlotRecord,
  type RequestContext,
} from '../types';
import type {
  PutExceptionSchema,
  PutRulesSchema,
} from '../validation/schemas';

export { buildProviderPk, buildSlotSk };

export interface ExceptionDateRange {
  fromDate?: string; // YYYY-MM-DD
  toDate?: string;   // YYYY-MM-DD
}

export interface SlotRangeInput {
  fromIso: string; // ISO-8601 timestamp (e.g., 2026-12-25T00:00:00+05:30)
  toIso: string;   // ISO-8601 timestamp
  nowEpochSeconds?: number; // Injectable clock for deterministic unit tests
}

export function buildRuleSk(dayOfWeek: DayOfWeek): string {
  return `${KEY_PREFIX.RULE_SK}${dayOfWeek}`;
}

export function buildExceptionSk(date: string): string {
  return `${KEY_PREFIX.EXCEPTION_SK}${date}`;
}

function requireProviderId(ctx: RequestContext): string {
  if (!ctx.providerId) {
    throw new ForbiddenError('Provider context is required for this operation');
  }
  return ctx.providerId;
}

/** Both bounds are required here, so a missing one is rejected too. */
function normalizeSlotRange(range: Pick<SlotRangeInput, 'fromIso' | 'toIso'>) {
  const fromIso = toCanonicalIso(range.fromIso, 'fromIso');
  const toIso = toCanonicalIso(range.toIso, 'toIso');
  assertValidTimeRange(fromIso, toIso);
  return { fromIso, toIso };
}

/**
 * Lists all weekly availability rules (RULE#MON..RULE#SUN) for the authenticated provider.
 */
export async function listMyRules(
  ctx: RequestContext,
  deps?: RepoDeps,
): Promise<AvailabilityRuleRecord[]> {
  const providerId = requireProviderId(ctx);
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);

  const response = await docClient.send(
    new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: {
        ':pk': buildProviderPk(providerId),
        ':prefix': KEY_PREFIX.RULE_SK,
      },
    }),
  );

  return (response.Items ?? []) as AvailabilityRuleRecord[];
}

/**
 * Lists date exceptions (EXC#YYYY-MM-DD) for the authenticated provider.
 * Supports an optional inclusive [fromDate, toDate] range.
 */
export async function listMyExceptions(
  ctx: RequestContext,
  range?: ExceptionDateRange,
  deps?: RepoDeps,
): Promise<AvailabilityExceptionRecord[]> {
  const providerId = requireProviderId(ctx);
  if (range?.fromDate && range.toDate && range.fromDate > range.toDate) {
    throw new ValidationError('fromDate must not be after toDate');
  }
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);

  const pk = buildProviderPk(providerId);

  if (range?.fromDate || range?.toDate) {
    const startKey = buildExceptionSk(range.fromDate ?? '0000-01-01');
    const endKey = buildExceptionSk(range.toDate ?? '9999-12-31');

    return queryAll<AvailabilityExceptionRecord>(docClient, {
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
      ExpressionAttributeValues: {
        ':pk': pk,
        ':from': startKey,
        ':to': endKey,
      },
    });
  }

  return queryAll<AvailabilityExceptionRecord>(docClient, {
    TableName: tableName,
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ExpressionAttributeValues: {
      ':pk': pk,
      ':prefix': KEY_PREFIX.EXCEPTION_SK,
    },
  });
}

/**
 * Lists all slots (OPEN, HELD, BOOKED, BLOCKED) in a time window for the authenticated provider.
 */
export async function listMySlots(
  ctx: RequestContext,
  range: Pick<SlotRangeInput, 'fromIso' | 'toIso'>,
  deps?: RepoDeps,
): Promise<AvailabilitySlotRecord[]> {
  const providerId = requireProviderId(ctx);
  const { fromIso, toIso } = normalizeSlotRange(range);
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);

  return queryAll<AvailabilitySlotRecord>(docClient, {
    TableName: tableName,
    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
    ExpressionAttributeValues: {
      ':pk': buildProviderPk(providerId),
      ':from': buildSlotSk(fromIso),
      ':to': buildSlotSk(toIso),
    },
  });
}

/**
 * Fetches a single slot strictly scoped to the authenticated provider.
 */
export async function getMySlot(
  ctx: RequestContext,
  startAtIso: string,
  deps?: RepoDeps,
): Promise<AvailabilitySlotRecord> {
  const providerId = requireProviderId(ctx);
  const startAt = toCanonicalIso(startAtIso, 'startAt');
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);

  const response = await docClient.send(
    new GetCommand({
      TableName: tableName,
      Key: {
        pk: buildProviderPk(providerId),
        sk: buildSlotSk(startAt),
      },
    }),
  );

  if (!response.Item) {
    throw new NotFoundError('Availability slot not found');
  }

  return response.Item as AvailabilitySlotRecord;
}

/**
 * Public booking calendar query: returns ONLY OPEN slots whose TTL has not expired.
 * Escapes DynamoDB reserved keywords '#status' and '#ttl'.
 */
export async function listPublicOpenSlots(
  providerId: string,
  range: SlotRangeInput,
  deps?: RepoDeps,
): Promise<PublicSlotRecord[]> {
  const { fromIso, toIso } = normalizeSlotRange(range);
  const nowEpoch = range.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
  const nowIso = new Date(nowEpoch * 1000).toISOString();

  // Past slots are never bookable.
  const effectiveFrom = fromIso > nowIso ? fromIso : nowIso;
  if (effectiveFrom > toIso) {
    return [];
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);

  // Paginate: FilterExpression runs after the 1 MB page limit, so one page can be short.
  const items = await queryAll<AvailabilitySlotRecord>(docClient, {
    TableName: tableName,
    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
    FilterExpression: '#status = :open AND #ttl > :nowEpoch',
    ExpressionAttributeNames: {
      '#status': 'status',
      '#ttl': 'ttl',
    },
    ExpressionAttributeValues: {
      ':pk': buildProviderPk(providerId),
      ':from': buildSlotSk(effectiveFrom),
      ':to': buildSlotSk(toIso),
      ':open': 'OPEN',
      ':nowEpoch': nowEpoch,
    },
  });

  return items.map(toPublicSlot);
}

// --- Phase 6: Availability writes & slot materialization ---

/** Max days materialized ahead of today, whatever bookingWindowDays says. */
export const MAX_MATERIALIZE_DAYS = 60;
const WRITE_CONCURRENCY = 20;

export interface SlotWriteDeps extends RepoDeps {
  /** Injectable clock for deterministic tests. */
  now?: Date;
}

/**
 * Deps for Lambdas that touch both Providers and AvailabilitySlots. Table names fall back
 * to env vars (TABLE_ENV) when omitted, exactly like RepoDeps.tableName.
 */
export interface AvailabilityDeps {
  docClient?: DocClientLike;
  providersTableName?: string;
  slotsTableName?: string;
  now?: Date;
}

export function splitAvailabilityDeps(deps: AvailabilityDeps): {
  providers: RepoDeps;
  slots: SlotWriteDeps;
} {
  return {
    providers: { docClient: deps.docClient, tableName: deps.providersTableName },
    slots: { docClient: deps.docClient, tableName: deps.slotsTableName, now: deps.now },
  };
}

export interface MaterializeParams {
  providerId: string;
  tenantId: string;
  slotDurationMinutes: number;
  fromDate: string; // YYYY-MM-DD (Sri Lanka), inclusive
  toDate: string;   // YYYY-MM-DD (Sri Lanka), inclusive
}

export function toPublicSlot(slot: AvailabilitySlotRecord): PublicSlotRecord {
  return {
    providerId: slot.providerId,
    startAt: slot.startAt,
    endAt: slot.endAt,
    status: slot.status,
    durationMinutes: Math.round(
      (Date.parse(slot.endAt) - Date.parse(slot.startAt)) / 60_000,
    ),
  };
}

/** Runs `worker` over `items`, at most `size` in flight, chunk after chunk. */
export async function runInBatches<T, R>(
  items: readonly T[],
  size: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...(await Promise.all(items.slice(i, i + size).map(worker))));
  }
  return results;
}

/** Follows LastEvaluatedKey so 1 MB pages are never silently truncated. */
async function queryAll<T>(
  docClient: DocClientLike,
  input: QueryCommandInput,
): Promise<T[]> {
  const items: T[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const response: QueryCommandOutput = await docClient.send(
      new QueryCommand({ ...input, ExclusiveStartKey: startKey }),
    );
    items.push(...((response.Items ?? []) as T[]));
    startKey = response.LastEvaluatedKey;
  } while (startKey);
  return items;
}

function isConditionalCheckFailed(err: unknown): boolean {
  return (err as { name?: string })?.name === 'ConditionalCheckFailedException';
}

/** Resolves to false (instead of throwing) when a condition lost a race. */
async function sendConditional(write: Promise<unknown>): Promise<boolean> {
  try {
    await write;
    return true;
  } catch (err) {
    if (isConditionalCheckFailed(err)) return false;
    throw err;
  }
}

/**
 * Reconciles stored slots with the provider's rules and exceptions for [fromDate, toDate].
 * Creates missing OPEN slots and deletes stale OPEN slots; HELD/BOOKED/BLOCKED slots are
 * never touched. Both writes are conditional, so a slot booked mid-run is left alone.
 * Past slots are left for TTL to purge.
 */
export async function materializeProviderSlots(
  params: MaterializeParams,
  deps?: SlotWriteDeps,
): Promise<MaterializationResult> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);
  const now = deps?.now ?? new Date();
  const pk = buildProviderPk(params.providerId);
  const { fromIso, toIso } = sriLankaDateBoundsUtc(params.fromDate, params.toDate);

  const [rules, exceptions, stored] = await Promise.all([
    queryAll<AvailabilityRuleRecord>(docClient, {
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': pk, ':prefix': KEY_PREFIX.RULE_SK },
      ConsistentRead: true,
    }),
    queryAll<AvailabilityExceptionRecord>(docClient, {
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
      ExpressionAttributeValues: {
        ':pk': pk,
        ':from': buildExceptionSk(params.fromDate),
        ':to': buildExceptionSk(params.toDate),
      },
      ConsistentRead: true,
    }),
    queryAll<AvailabilitySlotRecord>(docClient, {
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
      ExpressionAttributeValues: {
        ':pk': pk,
        ':from': buildSlotSk(fromIso),
        ':to': buildSlotSk(toIso),
      },
      ConsistentRead: true,
    }),
  ]);

  const nowIso = now.toISOString();
  // Past slots are never created, replaced or deleted (TTL purges them)...
  const existing = stored.filter((slot) => slot.startAt > nowIso);
  // ...but a booking already in progress must still block overlapping new slots.
  const occupied = stored.filter(
    (slot) => slot.status !== 'OPEN' && slot.startAt <= nowIso && slot.endAt > nowIso,
  );
  const desired = generateDesiredSlots({ ...params, rules, exceptions, now });
  const { toCreate, toReplace, toDelete, preserved } = diffSlots(desired, existing, occupied);

  const created = await runInBatches(toCreate, WRITE_CONCURRENCY, (slot) =>
    sendConditional(
      docClient.send(new PutCommand({
        TableName: tableName,
        Item: slot,
        ConditionExpression: 'attribute_not_exists(pk)',
      })),
    ),
  );
  // Grid change: overwrite only while still OPEN, so a slot booked mid-run is kept.
  const replaced = await runInBatches(toReplace, WRITE_CONCURRENCY, (slot) =>
    sendConditional(
      docClient.send(new PutCommand({
        TableName: tableName,
        Item: slot,
        ConditionExpression: '#status = :open',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':open': 'OPEN' },
      })),
    ),
  );
  const deleted = await runInBatches(toDelete, WRITE_CONCURRENCY, (slot) =>
    sendConditional(
      docClient.send(new DeleteCommand({
        TableName: tableName,
        Key: { pk: slot.pk, sk: slot.sk },
        ConditionExpression: '#status = :open',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':open': 'OPEN' },
      })),
    ),
  );

  return {
    created: created.filter(Boolean).length,
    replaced: replaced.filter(Boolean).length,
    deleted: deleted.filter(Boolean).length,
    preserved: preserved.length,
  };
}

/** [today, today + min(bookingWindowDays, 60)] in Sri Lanka dates. */
export function materializationWindow(
  provider: Pick<ProviderRecord, 'bookingPolicy'>,
  now: Date,
): { fromDate: string; toDate: string } {
  const windowDays = Math.min(
    provider.bookingPolicy?.bookingWindowDays ??
      DEFAULT_BOOKING_POLICY.bookingWindowDays,
    MAX_MATERIALIZE_DAYS,
  );
  const fromDate = toSriLankaDateString(now);
  return { fromDate, toDate: addDaysToDateString(fromDate, windowDays) };
}

/** Keys always come from the server-resolved ctx, never from client input. */
function requireApprovedProvider(
  ctx: RequestContext,
  provider: ProviderRecord,
): { providerId: string; tenantId: string } {
  if (
    !ctx.providerId ||
    !ctx.tenantId ||
    ctx.providerStatus !== 'APPROVED' ||
    provider.providerId !== ctx.providerId ||
    provider.tenantId !== ctx.tenantId
  ) {
    throw new ForbiddenError('Approved provider context is required');
  }
  return { providerId: ctx.providerId, tenantId: ctx.tenantId };
}

function materializeParams(
  ids: { providerId: string; tenantId: string },
  provider: ProviderRecord,
  fromDate: string,
  toDate: string,
): MaterializeParams {
  return { ...ids, slotDurationMinutes: provider.slotDurationMinutes, fromDate, toDate };
}

/**
 * Replaces the provider's whole weekly template: all 7 RULE#<DAY> items are written,
 * and days omitted from the input are stored inactive. Then rematerializes
 * [today, today + min(bookingWindowDays, 60)] in Sri Lanka time.
 */
export async function putMyRules(
  ctx: RequestContext,
  input: z.output<typeof PutRulesSchema>,
  provider: ProviderRecord,
  deps?: SlotWriteDeps,
): Promise<{ rules: AvailabilityRuleRecord[]; materialization: MaterializationResult }> {
  const ids = requireApprovedProvider(ctx, provider);
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);
  const now = deps?.now ?? new Date();
  const updatedAt = now.toISOString();
  const byDay = new Map(input.rules.map((r) => [r.dayOfWeek, r]));

  const rules: AvailabilityRuleRecord[] = DAYS_OF_WEEK.map((dayOfWeek) => {
    const rule = byDay.get(dayOfWeek);
    return {
      pk: buildProviderPk(ids.providerId),
      sk: buildRuleSk(dayOfWeek),
      ...ids,
      dayOfWeek,
      isActive: rule?.isActive ?? false,
      windows: rule?.isActive ? rule.windows : [],
      updatedAt,
    };
  });

  await runInBatches(rules, WRITE_CONCURRENCY, (item) =>
    docClient.send(new PutCommand({ TableName: tableName, Item: item })),
  );

  const { fromDate, toDate } = materializationWindow(provider, now);
  const materialization = await materializeProviderSlots(
    materializeParams(ids, provider, fromDate, toDate),
    { ...deps, docClient, tableName, now },
  );

  return { rules, materialization };
}

const NO_CHANGES: MaterializationResult = { created: 0, replaced: 0, deleted: 0, preserved: 0 };

/**
 * Rematerializes a single Sri Lanka date, but only inside the provider's booking window:
 * outside it the daily generator never reconciles, so slots there would never be cleaned up.
 */
function materializeDateIfInWindow(
  ids: { providerId: string; tenantId: string },
  provider: ProviderRecord,
  date: string,
  deps: SlotWriteDeps & { now: Date },
): Promise<MaterializationResult> {
  const { fromDate, toDate } = materializationWindow(provider, deps.now);
  if (date < fromDate || date > toDate) {
    return Promise.resolve({ ...NO_CHANGES });
  }
  return materializeProviderSlots(materializeParams(ids, provider, date, date), deps);
}

/** Saves EXC#<date> and rematerializes only that Sri Lanka date (if inside the booking window). */
export async function putMyException(
  ctx: RequestContext,
  input: z.output<typeof PutExceptionSchema>,
  provider: ProviderRecord,
  deps?: SlotWriteDeps,
): Promise<{ exception: AvailabilityExceptionRecord; materialization: MaterializationResult }> {
  const ids = requireApprovedProvider(ctx, provider);
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);
  const now = deps?.now ?? new Date();

  const exception: AvailabilityExceptionRecord = {
    pk: buildProviderPk(ids.providerId),
    sk: buildExceptionSk(input.date),
    ...ids,
    date: input.date,
    type: input.type,
    windows: input.type === 'CUSTOM_HOURS' ? input.windows : [],
    ...(input.reason ? { reason: input.reason } : {}),
    updatedAt: now.toISOString(),
  };

  await docClient.send(new PutCommand({ TableName: tableName, Item: exception }));

  const materialization = await materializeDateIfInWindow(
    ids,
    provider,
    input.date,
    { ...deps, docClient, tableName, now },
  );
  return { exception, materialization };
}

/** Deletes EXC#<date> (404 if absent) and rematerializes that date from the weekly rule (if inside the booking window). */
export async function deleteMyException(
  ctx: RequestContext,
  date: string,
  provider: ProviderRecord,
  deps?: SlotWriteDeps,
): Promise<{ deletedDate: string; materialization: MaterializationResult }> {
  const ids = requireApprovedProvider(ctx, provider);
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);
  const now = deps?.now ?? new Date();

  const deletedNow = await sendConditional(
    docClient.send(new DeleteCommand({
      TableName: tableName,
      Key: { pk: buildProviderPk(ids.providerId), sk: buildExceptionSk(date) },
      ConditionExpression: 'attribute_exists(pk)',
    })),
  );
  if (!deletedNow) {
    throw new NotFoundError('Availability exception not found');
  }

  const materialization = await materializeDateIfInWindow(
    ids,
    provider,
    date,
    { ...deps, docClient, tableName, now },
  );
  return { deletedDate: date, materialization };
}
