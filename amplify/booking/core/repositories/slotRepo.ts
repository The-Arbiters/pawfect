import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../shared/errors';
import { KEY_PREFIX, TABLE_ENV } from '../constants';
import { resolveRepoDeps, type RepoDeps } from '../db';
import { assertValidTimeRange, toCanonicalIso } from '../time';
import type {
  AvailabilityExceptionRecord,
  AvailabilityRuleRecord,
  AvailabilitySlotRecord,
  DayOfWeek,
  RequestContext,
} from '../types';

export interface ExceptionDateRange {
  fromDate?: string; // YYYY-MM-DD
  toDate?: string;   // YYYY-MM-DD
}

export interface SlotRangeInput {
  fromIso: string; // ISO-8601 timestamp (e.g., 2026-12-25T00:00:00+05:30)
  toIso: string;   // ISO-8601 timestamp
  nowEpochSeconds?: number; // Injectable clock for deterministic unit tests
}

export function buildProviderPk(providerId: string): string {
  return `${KEY_PREFIX.PROVIDER_PK}${providerId}`;
}

export function buildRuleSk(dayOfWeek: DayOfWeek): string {
  return `${KEY_PREFIX.RULE_SK}${dayOfWeek}`;
}

export function buildExceptionSk(date: string): string {
  return `${KEY_PREFIX.EXCEPTION_SK}${date}`;
}

export function buildSlotSk(startAtIso: string): string {
  return `${KEY_PREFIX.SLOT_SK}${startAtIso}`;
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

    const response = await docClient.send(
      new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
        ExpressionAttributeValues: {
          ':pk': pk,
          ':from': startKey,
          ':to': endKey,
        },
      }),
    );

    return (response.Items ?? []) as AvailabilityExceptionRecord[];
  }

  const response = await docClient.send(
    new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: {
        ':pk': pk,
        ':prefix': KEY_PREFIX.EXCEPTION_SK,
      },
    }),
  );

  return (response.Items ?? []) as AvailabilityExceptionRecord[];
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

  const response = await docClient.send(
    new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
      ExpressionAttributeValues: {
        ':pk': buildProviderPk(providerId),
        ':from': buildSlotSk(fromIso),
        ':to': buildSlotSk(toIso),
      },
    }),
  );

  return (response.Items ?? []) as AvailabilitySlotRecord[];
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
): Promise<AvailabilitySlotRecord[]> {
  const { fromIso, toIso } = normalizeSlotRange(range);
  const nowEpoch = range.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
  const nowIso = new Date(nowEpoch * 1000).toISOString();

  // Past slots are never bookable.
  const effectiveFrom = fromIso > nowIso ? fromIso : nowIso;
  if (effectiveFrom > toIso) {
    return [];
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.SLOTS, deps);

  const response = await docClient.send(
    new QueryCommand({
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
    }),
  );

  return (response.Items ?? []) as AvailabilitySlotRecord[];
}