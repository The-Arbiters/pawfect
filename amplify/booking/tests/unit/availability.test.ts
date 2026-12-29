import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '../../../shared/auth';
import { GSI } from '../../core/constants';
import type { AvailabilityDeps } from '../../core/repositories/slotRepo';
import type { ProviderRecord, ProviderStatus } from '../../core/types';
import { handler } from '../../functions/availability-api/handler';
import { createAvailabilityRoutes } from '../../functions/availability-api/routes';
import { runSlotGenerator } from '../../functions/slot-generator/handler';

// 2026-12-28 is a Monday; NOW is 00:00 SLT that day. 09:00 SLT = 03:30Z.
const NOW = new Date('2026-12-27T18:30:00.000Z');
const MON = '2026-12-28';
const SLOT_0900 = '2026-12-28T03:30:00.000Z';
const SLOT_0930 = '2026-12-28T04:00:00.000Z';

function provider(id: string, status: ProviderStatus = 'APPROVED'): ProviderRecord {
  return {
    providerId: id,
    tenantId: `TEN_${id}`,
    userId: `user-${id}`,
    providerType: 'VET',
    status,
    displayName: `Clinic ${id}`,
    district: 'Colombo',
    town: 'Nugegoda',
    phone: '+94770000000',
    slotDurationMinutes: 30,
    bookingPolicy: { cancelCutoffHours: 24, bookingWindowDays: 2, slotCapacity: 1 },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

const monRule = (providerId: string) => ({
  pk: `PROV#${providerId}`,
  sk: 'RULE#MON',
  providerId,
  tenantId: `TEN_${providerId}`,
  dayOfWeek: 'MON',
  isActive: true,
  windows: [{ startTime: '09:00', endTime: '10:00' }],
  updatedAt: '2026-12-01T00:00:00.000Z',
});

const openSlot = (providerId: string, startAt: string, extra: object = {}) => ({
  pk: `PROV#${providerId}`,
  sk: `SLOT#${startAt}`,
  providerId,
  tenantId: `TEN_${providerId}`,
  startAt,
  endAt: new Date(Date.parse(startAt) + 30 * 60_000).toISOString(),
  status: 'OPEN',
  ttl: 1_900_000_000,
  ...extra,
});

function ccf(): Error {
  const err = new Error('The conditional request failed');
  err.name = 'ConditionalCheckFailedException';
  return err;
}

/** In-memory Providers + AvailabilitySlots tables honouring the expressions the repos use. */
function makeDb(
  providers: ProviderRecord[],
  slotSeed: object[] = [],
  options: { failSlotsForProvider?: string } = {},
) {
  const slots = new Map<string, Record<string, unknown>>(
    (slotSeed as Array<Record<string, unknown>>).map((i) => [`${i.pk}|${i.sk}`, i]),
  );

  const send = vi.fn(async (cmd: unknown) => {
    const input = (cmd as { input: Record<string, any> }).input;

    if (input.TableName === 'Providers') {
      if (cmd instanceof GetCommand) {
        return { Item: providers.find((p) => p.providerId === input.Key.providerId) };
      }
      if (cmd instanceof QueryCommand) {
        const v = input.ExpressionAttributeValues;
        if (input.IndexName === GSI.PROVIDERS_BY_USER) {
          return { Items: providers.filter((p) => p.userId === v[':userId']) };
        }
        if (input.IndexName === GSI.PROVIDERS_BY_STATUS) {
          return { Items: providers.filter((p) => p.status === v[':status']) };
        }
      }
      throw new Error('unexpected Providers command');
    }

    if (input.TableName !== 'Slots') throw new Error(`unexpected table ${input.TableName}`);
    const pk = (input.ExpressionAttributeValues?.[':pk'] ?? input.Key?.pk ?? input.Item?.pk) as string;
    if (pk === `PROV#${options.failSlotsForProvider}`) {
      throw new Error('ProvisionedThroughputExceededException');
    }

    if (cmd instanceof QueryCommand) {
      const v = input.ExpressionAttributeValues;
      const items = [...slots.values()]
        .filter((i) => i.pk === v[':pk'])
        .filter((i) => {
          const sk = i.sk as string;
          return v[':prefix'] !== undefined
            ? sk.startsWith(v[':prefix'])
            : sk >= v[':from'] && sk <= v[':to'];
        })
        .sort((a, b) => (a.sk as string).localeCompare(b.sk as string));
      return { Items: items };
    }
    if (cmd instanceof PutCommand) {
      const key = `${input.Item.pk}|${input.Item.sk}`;
      const current = slots.get(key);
      if (input.ConditionExpression === 'attribute_not_exists(pk)' && current) throw ccf();
      if (input.ConditionExpression === '#status = :open' && current?.status !== 'OPEN') throw ccf();
      slots.set(key, input.Item);
      return {};
    }
    if (cmd instanceof DeleteCommand) {
      const key = `${input.Key.pk}|${input.Key.sk}`;
      const current = slots.get(key);
      if (input.ConditionExpression === 'attribute_exists(pk)' && !current) throw ccf();
      if (input.ConditionExpression === '#status = :open' && current?.status !== 'OPEN') throw ccf();
      slots.delete(key);
      return {};
    }
    throw new Error('unexpected Slots command');
  });

  const deps: AvailabilityDeps = {
    docClient: { send } as unknown as DynamoDBDocumentClient,
    providersTableName: 'Providers',
    slotsTableName: 'Slots',
    now: NOW,
  };
  const slotsCalls = () =>
    send.mock.calls.filter(([c]) => (c as { input: { TableName?: string } }).input.TableName === 'Slots');

  return { deps, send, slots, slotsCalls };
}

function makeEvent(options: {
  routeKey: string;
  userId?: string;
  groups?: Role[];
  body?: unknown;
  query?: Record<string, string>;
  params?: Record<string, string>;
}): APIGatewayProxyEventV2 {
  const [method, path] = options.routeKey.split(' ');
  return {
    version: '2.0',
    routeKey: options.routeKey,
    rawPath: path,
    rawQueryString: '',
    headers: { 'content-type': 'application/json' },
    queryStringParameters: options.query,
    pathParameters: options.params,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    isBase64Encoded: false,
    requestContext: {
      requestId: 'req-p6-test',
      routeKey: options.routeKey,
      http: { method, path, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1', userAgent: 'vitest' },
      ...(options.userId
        ? {
            authorizer: {
              jwt: {
                claims: { sub: options.userId, 'cognito:groups': options.groups ?? ['VET'] },
                scopes: [],
              },
            },
          }
        : {}),
    },
  } as unknown as APIGatewayProxyEventV2;
}

const status = (res: APIGatewayProxyStructuredResultV2) => (res as { statusCode: number }).statusCode;
const body = <T>(res: APIGatewayProxyStructuredResultV2) =>
  JSON.parse((res as { body?: string }).body ?? '{}') as T;

const PROV_A = provider('PROV_A');
const asVetA = { userId: PROV_A.userId, groups: ['VET'] as Role[] };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Phase 6: GET /v1/providers/{providerId}/slots (public)', () => {
  const route = 'GET /v1/providers/{providerId}/slots';
  const call = (db: ReturnType<typeof makeDb>, providerId: string, query: Record<string, string>) =>
    createAvailabilityRoutes(db.deps)[route](
      makeEvent({ routeKey: route, params: { providerId }, query }),
    );

  it('returns 404 for missing or unapproved providers without ever querying AvailabilitySlots', async () => {
    const db = makeDb([provider('PROV_P', 'PENDING_APPROVAL')], [openSlot('PROV_P', SLOT_0900)]);

    expect(status(await call(db, 'PROV_P', { from: MON, to: MON }))).toBe(404);
    expect(status(await call(db, 'PROV_MISSING', { from: MON, to: MON }))).toBe(404);
    expect(db.slotsCalls()).toHaveLength(0);
  });

  it('returns trimmed PublicSlotRecord[] for an approved provider', async () => {
    const db = makeDb([PROV_A], [openSlot('PROV_A', SLOT_0900, { appointmentId: 'APT_X' })]);

    const res = await call(db, 'PROV_A', { from: MON, to: MON });

    expect(status(res)).toBe(200);
    expect(body<{ slots: unknown[] }>(res).slots).toEqual([
      { providerId: 'PROV_A', startAt: SLOT_0900, endAt: SLOT_0930, status: 'OPEN', durationMinutes: 30 },
    ]);
  });

  it('rejects reversed and > 62-day ranges with 400 before any DynamoDB call', async () => {
    const db = makeDb([PROV_A]);

    expect(status(await call(db, 'PROV_A', { from: '2026-12-29', to: MON }))).toBe(400);
    expect(status(await call(db, 'PROV_A', { from: '2026-12-01', to: '2027-02-02' }))).toBe(400);
    expect(db.send).not.toHaveBeenCalled();
  });
});

describe('Phase 6: provider availability workspace', () => {
  it('rejects PENDING_APPROVAL callers with 403 PROVIDER_NOT_APPROVED', async () => {
    const pending = provider('PROV_P', 'PENDING_APPROVAL');
    const db = makeDb([pending]);
    const routes = createAvailabilityRoutes(db.deps);

    for (const routeKey of [
      'GET /v1/provider/me/availability',
      'PUT /v1/provider/me/availability/rules',
      'GET /v1/provider/me/slots',
    ] as const) {
      const res = await routes[routeKey](
        makeEvent({
          routeKey,
          userId: pending.userId,
          body: { rules: [] },
          query: { from: MON, to: MON },
        }),
      );
      expect(status(res)).toBe(403);
      expect(body<{ error: { code: string } }>(res).error.code).toBe('PROVIDER_NOT_APPROVED');
    }
    expect(db.slotsCalls()).toHaveLength(0);
  });

  it('PUT rules materializes slots, then GET availability and GET /me/slots read them back', async () => {
    const db = makeDb([PROV_A]);
    const routes = createAvailabilityRoutes(db.deps);

    const put = await routes['PUT /v1/provider/me/availability/rules'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/availability/rules',
        ...asVetA,
        body: { rules: [{ dayOfWeek: 'MON', isActive: true, windows: [{ startTime: '09:00', endTime: '10:00' }] }] },
      }),
    );
    expect(status(put)).toBe(200);
    const putBody = body<{ rules: Array<{ sk: string }>; materialization: unknown }>(put);
    expect(putBody.rules).toHaveLength(7);
    expect(putBody.materialization).toEqual({ created: 2, replaced: 0, deleted: 0, preserved: 0 });

    const availability = await routes['GET /v1/provider/me/availability'](
      makeEvent({ routeKey: 'GET /v1/provider/me/availability', ...asVetA }),
    );
    expect(status(availability)).toBe(200);
    expect(body<{ rules: unknown[]; exceptions: unknown[] }>(availability)).toMatchObject({
      rules: expect.arrayContaining([expect.objectContaining({ sk: 'RULE#MON', isActive: true })]),
      exceptions: [],
    });

    const mySlots = await routes['GET /v1/provider/me/slots'](
      makeEvent({ routeKey: 'GET /v1/provider/me/slots', ...asVetA, query: { from: MON, to: MON } }),
    );
    expect(status(mySlots)).toBe(200);
    const slots = body<{ slots: Array<{ startAt: string; tenantId: string }> }>(mySlots).slots;
    expect(slots.map((s) => s.startAt)).toEqual([SLOT_0900, SLOT_0930]);
    expect(slots[0].tenantId).toBe('TEN_PROV_A'); // provider's own view keeps full records
  });

  it('PUT exception blocks the date; DELETE restores it, and 404s when the exception is missing', async () => {
    const db = makeDb([PROV_A], [monRule('PROV_A'), openSlot('PROV_A', SLOT_0900), openSlot('PROV_A', SLOT_0930)]);
    const routes = createAvailabilityRoutes(db.deps);
    const deleteRoute = 'DELETE /v1/provider/me/availability/exceptions/{date}';

    const put = await routes['PUT /v1/provider/me/availability/exceptions'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/availability/exceptions',
        ...asVetA,
        body: { date: MON, type: 'BLOCKED', reason: 'Poya day' },
      }),
    );
    expect(status(put)).toBe(200);
    expect(body(put)).toMatchObject({
      exception: { sk: `EXC#${MON}`, type: 'BLOCKED', windows: [], reason: 'Poya day' },
      materialization: { created: 0, replaced: 0, deleted: 2, preserved: 0 },
    });

    const del = await routes[deleteRoute](
      makeEvent({ routeKey: deleteRoute, ...asVetA, params: { date: MON } }),
    );
    expect(status(del)).toBe(200);
    expect(body(del)).toEqual({
      deletedDate: MON,
      materialization: { created: 2, replaced: 0, deleted: 0, preserved: 0 },
    });

    const again = await routes[deleteRoute](
      makeEvent({ routeKey: deleteRoute, ...asVetA, params: { date: MON } }),
    );
    expect(status(again)).toBe(404);

    const badDate = await routes[deleteRoute](
      makeEvent({ routeKey: deleteRoute, ...asVetA, params: { date: '2026-02-30' } }),
    );
    expect(status(badDate)).toBe(400);
  });

  it('handler returns 404 NOT_FOUND for an unknown routeKey', async () => {
    const res = await handler(makeEvent({ routeKey: 'GET /v1/unknown' }));
    expect(status(res)).toBe(404);
    expect(body<{ error: { code: string } }>(res).error.code).toBe('NOT_FOUND');
  });
});

describe('Phase 6: runSlotGenerator', () => {
  it('materializes every APPROVED provider, aggregates counts, and isolates per-provider failures', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = makeDb(
      [provider('PROV_A'), provider('PROV_B'), provider('PROV_C'), provider('PROV_P', 'PENDING_APPROVAL')],
      [monRule('PROV_A'), monRule('PROV_B'), monRule('PROV_C'), monRule('PROV_P')],
      { failSlotsForProvider: 'PROV_B' },
    );

    const summary = await runSlotGenerator(db.deps);

    expect(summary).toEqual({
      processed: 3,
      succeeded: 2,
      failed: 1,
      created: 4,
      replaced: 0,
      deleted: 0,
      preserved: 0,
    });
    expect([...db.slots.keys()].filter((k) => k.includes('SLOT#'))).toHaveLength(4);
    expect(db.slotsCalls().some(([c]) => JSON.stringify(c).includes('PROV#PROV_P'))).toBe(false);

    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(errorLog.mock.calls[0][1]).toEqual({
      providerId: 'PROV_B',
      errorName: 'Error',
      message: 'ProvisionedThroughputExceededException',
    });
    expect(JSON.stringify(errorLog.mock.calls)).not.toMatch(/Clinic|\+9477|user-PROV/);
  });
});

describe('Audit fixes: M2 year bounds at the HTTP layer, L2 generator isolation', () => {
  it('M2: year-9999 dates return 400 VALIDATION_ERROR (never 500) on public and provider routes', async () => {
    const db = makeDb([PROV_A]);
    const routes = createAvailabilityRoutes(db.deps);

    const publicRes = await routes['GET /v1/providers/{providerId}/slots'](
      makeEvent({
        routeKey: 'GET /v1/providers/{providerId}/slots',
        params: { providerId: 'PROV_A' },
        query: { from: '9999-12-31', to: '9999-12-31' },
      }),
    );
    expect(status(publicRes)).toBe(400);
    expect(body<{ error: { code: string } }>(publicRes).error.code).toBe('VALIDATION_ERROR');

    const excRes = await routes['PUT /v1/provider/me/availability/exceptions'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/availability/exceptions',
        ...asVetA,
        body: { date: '9999-12-31', type: 'BLOCKED' },
      }),
    );
    expect(status(excRes)).toBe(400);
    expect(body<{ error: { code: string } }>(excRes).error.code).toBe('VALIDATION_ERROR');
    expect(db.slotsCalls()).toHaveLength(0);
  });

  it('L2: a provider with invalid slotDurationMinutes fails alone and keeps its OPEN slots', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = { ...provider('PROV_Z'), slotDurationMinutes: 0 };
    const db = makeDb(
      [provider('PROV_A'), broken],
      [monRule('PROV_A'), monRule('PROV_Z'), openSlot('PROV_Z', SLOT_0900)],
    );

    const summary = await runSlotGenerator(db.deps);

    expect(summary).toMatchObject({ processed: 2, succeeded: 1, failed: 1, created: 2, deleted: 0 });
    expect(db.slots.has(`PROV#PROV_Z|SLOT#${SLOT_0900}`)).toBe(true);
    expect(errorLog.mock.calls[0][1]).toMatchObject({
      providerId: 'PROV_Z',
      message: expect.stringContaining('Invalid slotDurationMinutes'),
    });
  });
});
