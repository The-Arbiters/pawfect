import {
  DeleteCommand,
  PutCommand,
  QueryCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import { describe, expect, it, vi } from 'vitest';
import { ForbiddenError, NotFoundError } from '../../../shared/errors';
import * as slotRepo from '../../core/repositories/slotRepo';
import type {
  AvailabilitySlotRecord,
  ProviderRecord,
  RequestContext,
  SlotStatus,
} from '../../core/types';

// 2026-12-28 is a Monday. NOW is 00:00 SLT on that day.
const NOW = new Date('2026-12-27T18:30:00.000Z');
const MON = '2026-12-28';
const SLOT_0900 = '2026-12-28T03:30:00.000Z';
const SLOT_0930 = '2026-12-28T04:00:00.000Z';
const SLOT_1000 = '2026-12-28T04:30:00.000Z';
const TUE_1100 = '2026-12-29T05:30:00.000Z';

const CTX: RequestContext = {
  requestId: 'req-avail-1',
  userId: 'user-vet-a',
  groups: ['VET'],
  isAdmin: false,
  tenantId: 'TEN_A',
  providerId: 'PROV_A',
  providerType: 'VET',
  providerStatus: 'APPROVED',
};

const PROVIDER: ProviderRecord = {
  providerId: 'PROV_A',
  tenantId: 'TEN_A',
  userId: 'user-vet-a',
  providerType: 'VET',
  status: 'APPROVED',
  displayName: 'Dr. Silva',
  district: 'Colombo',
  town: 'Nugegoda',
  slotDurationMinutes: 30,
  bookingPolicy: { cancelCutoffHours: 24, bookingWindowDays: 2, slotCapacity: 1 },
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function slot(startAt: string, status: SlotStatus = 'OPEN'): AvailabilitySlotRecord {
  return {
    pk: 'PROV#PROV_A',
    sk: `SLOT#${startAt}`,
    providerId: 'PROV_A',
    tenantId: 'TEN_A',
    startAt,
    endAt: new Date(Date.parse(startAt) + 30 * 60_000).toISOString(),
    status,
    ttl: 0,
  };
}

function ccf(): Error {
  const err = new Error('The conditional request failed');
  err.name = 'ConditionalCheckFailedException';
  return err;
}

/**
 * In-memory single-partition table honouring the condition expressions slotRepo uses.
 * `raceSks` simulates a concurrent writer winning the condition for those keys.
 */
function makeTable(
  seed: object[] = [],
  options: { pageSize?: number; raceSks?: string[] } = {},
) {
  const items = new Map<string, Record<string, unknown>>(
    (seed as Array<Record<string, unknown>>).map((item) => [item.sk as string, item]),
  );
  const race = new Set(options.raceSks ?? []);

  const send = vi.fn(async (cmd: unknown) => {
    if (cmd instanceof QueryCommand) {
      const v = cmd.input.ExpressionAttributeValues ?? {};
      const start = (cmd.input.ExclusiveStartKey?.sk as string | undefined) ?? '';
      const matches = [...items.values()]
        .filter((i) => i.pk === v[':pk'])
        .filter((i) => {
          const sk = i.sk as string;
          return v[':prefix'] !== undefined
            ? sk.startsWith(v[':prefix'] as string)
            : sk >= (v[':from'] as string) && sk <= (v[':to'] as string);
        })
        .filter((i) => (i.sk as string) > start)
        .sort((a, b) => (a.sk as string).localeCompare(b.sk as string));
      const page = matches.slice(0, options.pageSize ?? matches.length);
      const more = page.length < matches.length;
      return {
        Items: page,
        ...(more ? { LastEvaluatedKey: { pk: v[':pk'], sk: page[page.length - 1].sk } } : {}),
      };
    }
    if (cmd instanceof PutCommand) {
      const item = cmd.input.Item as Record<string, unknown>;
      const sk = item.sk as string;
      const condition = cmd.input.ConditionExpression;
      if (condition === 'attribute_not_exists(pk)' && (race.has(sk) || items.has(sk))) {
        throw ccf();
      }
      if (condition === '#status = :open' && (race.has(sk) || items.get(sk)?.status !== 'OPEN')) {
        throw ccf();
      }
      items.set(sk, item);
      return {};
    }
    if (cmd instanceof DeleteCommand) {
      const sk = cmd.input.Key?.sk as string;
      const current = items.get(sk);
      const condition = cmd.input.ConditionExpression;
      if (condition === '#status = :open' && (race.has(sk) || current?.status !== 'OPEN')) {
        throw ccf();
      }
      if (condition === 'attribute_exists(pk)' && !current) {
        throw ccf();
      }
      items.delete(sk);
      return {};
    }
    throw new Error('unexpected command');
  });

  const deps = {
    docClient: { send } as unknown as DynamoDBDocumentClient,
    tableName: 'AvailabilitySlots',
    now: NOW,
  };
  const commands = <T>(type: new (...args: never[]) => T) =>
    send.mock.calls.map(([c]) => c).filter((c): c is T => c instanceof type);

  return { items, send, deps, commands };
}

const MON_RULES = {
  rules: [{ dayOfWeek: 'MON' as const, isActive: true, windows: [{ startTime: '09:00', endTime: '10:00' }] }],
};

describe('Phase 6: putMyRules + materializeProviderSlots', () => {
  it('writes all 7 RULE# items and reconciles slots with conditional Put/Delete', async () => {
    const table = makeTable([slot(SLOT_0900), slot(SLOT_1000), slot(TUE_1100, 'BOOKED')]);

    const result = await slotRepo.putMyRules(CTX, MON_RULES, PROVIDER, table.deps);

    expect(result.rules.map((r) => r.sk)).toEqual([
      'RULE#MON', 'RULE#TUE', 'RULE#WED', 'RULE#THU', 'RULE#FRI', 'RULE#SAT', 'RULE#SUN',
    ]);
    expect(result.rules.every((r) => r.pk === 'PROV#PROV_A' && r.tenantId === 'TEN_A')).toBe(true);
    expect(result.rules[1]).toMatchObject({ dayOfWeek: 'TUE', isActive: false, windows: [] });
    expect(result.materialization).toEqual({ created: 1, replaced: 0, deleted: 1, preserved: 1 });

    const slotPuts = table.commands(PutCommand).filter((c) => String(c.input.Item?.sk).startsWith('SLOT#'));
    expect(slotPuts.map((c) => c.input.Item?.sk)).toEqual([`SLOT#${SLOT_0930}`]);
    expect(slotPuts[0].input.ConditionExpression).toBe('attribute_not_exists(pk)');

    const deletes = table.commands(DeleteCommand);
    expect(deletes.map((c) => c.input.Key?.sk)).toEqual([`SLOT#${SLOT_1000}`]);
    expect(deletes[0].input).toMatchObject({
      ConditionExpression: '#status = :open',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':open': 'OPEN' },
    });

    expect(table.items.get(`SLOT#${TUE_1100}`)?.status).toBe('BOOKED');

    // Range is [today, today + bookingWindowDays] in Sri Lanka time, read consistently.
    const slotQuery = table
      .commands(QueryCommand)
      .find((c) => String(c.input.ExpressionAttributeValues?.[':from']).startsWith('SLOT#'))!;
    expect(slotQuery.input.ConsistentRead).toBe(true);
    expect(slotQuery.input.ExpressionAttributeValues).toMatchObject({
      ':from': 'SLOT#2026-12-27T18:30:00.000Z',
      ':to': 'SLOT#2026-12-30T18:29:59.999Z',
    });
  });

  it('ignores ConditionalCheckFailedException when a concurrent writer wins, and rethrows other errors', async () => {
    const raced = makeTable([slot(SLOT_1000)], { raceSks: [`SLOT#${SLOT_0900}`, `SLOT#${SLOT_1000}`] });

    const result = await slotRepo.putMyRules(CTX, MON_RULES, PROVIDER, raced.deps);
    expect(result.materialization).toEqual({ created: 1, replaced: 0, deleted: 0, preserved: 0 });

    const broken = makeTable();
    broken.send.mockImplementation(async (cmd: unknown) => {
      if (cmd instanceof PutCommand) {
        throw new Error('ProvisionedThroughputExceededException');
      }
      const isRuleQuery = (cmd as QueryCommand).input.ExpressionAttributeValues?.[':prefix'] === 'RULE#';
      return { Items: isRuleQuery ? [{ pk: 'PROV#PROV_A', sk: 'RULE#MON', ...MON_RULES.rules[0] }] : [] };
    });
    await expect(
      slotRepo.materializeProviderSlots(
        { providerId: 'PROV_A', tenantId: 'TEN_A', slotDurationMinutes: 30, fromDate: MON, toDate: MON },
        { ...broken.deps, now: NOW },
      ),
    ).rejects.toThrow('ProvisionedThroughputExceededException');
  });

  it('follows LastEvaluatedKey so paged existing slots are not re-created', async () => {
    const table = makeTable(
      [
        { pk: 'PROV#PROV_A', sk: 'RULE#MON', ...MON_RULES.rules[0] },
        slot(SLOT_0900),
        slot(SLOT_0930),
      ],
      { pageSize: 1 },
    );

    const result = await slotRepo.materializeProviderSlots(
      { providerId: 'PROV_A', tenantId: 'TEN_A', slotDurationMinutes: 30, fromDate: MON, toDate: MON },
      table.deps,
    );

    expect(result).toEqual({ created: 0, replaced: 0, deleted: 0, preserved: 0 });
    expect(
      table.commands(QueryCommand).some((c) => c.input.ExclusiveStartKey !== undefined),
    ).toBe(true);
  });

  it('runInBatches never exceeds the concurrency limit', async () => {
    let inFlight = 0;
    let peak = 0;
    const results = await slotRepo.runInBatches(
      Array.from({ length: 45 }, (_, i) => i),
      20,
      async (i) => {
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await Promise.resolve();
        inFlight -= 1;
        return i * 2;
      },
    );
    expect(peak).toBe(20);
    expect(results).toHaveLength(45);
    expect(results[44]).toBe(88);
  });
});

describe('Phase 6: slot grid change (30 -> 60 min)', () => {
  const MON_RULE_ITEM = { pk: 'PROV#PROV_A', sk: 'RULE#MON', ...MON_RULES.rules[0] };
  const params = {
    providerId: 'PROV_A',
    tenantId: 'TEN_A',
    slotDurationMinutes: 60,
    fromDate: MON,
    toDate: MON,
  };

  it('replaces an OPEN slot at the same sk with a conditional Put', async () => {
    const table = makeTable([MON_RULE_ITEM, slot(SLOT_0900), slot(SLOT_0930)]);

    const result = await slotRepo.materializeProviderSlots(params, table.deps);

    expect(result).toEqual({ created: 0, replaced: 1, deleted: 1, preserved: 0 });
    expect(table.items.get(`SLOT#${SLOT_0900}`)?.endAt).toBe(SLOT_1000);
    const replacePut = table
      .commands(PutCommand)
      .find((c) => c.input.Item?.sk === `SLOT#${SLOT_0900}`)!;
    expect(replacePut.input).toMatchObject({
      ConditionExpression: '#status = :open',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':open': 'OPEN' },
    });
  });

  it('leaves a BOOKED slot at the same sk untouched and skips a replace that lost a booking race', async () => {
    const booked = makeTable([MON_RULE_ITEM, slot(SLOT_0900, 'BOOKED'), slot(SLOT_0930)]);
    const result = await slotRepo.materializeProviderSlots(params, booked.deps);

    expect(result).toEqual({ created: 0, replaced: 0, deleted: 1, preserved: 1 });
    expect(booked.items.get(`SLOT#${SLOT_0900}`)).toMatchObject({ status: 'BOOKED', endAt: SLOT_0930 });
    expect(booked.commands(PutCommand)).toHaveLength(0);

    const raced = makeTable([MON_RULE_ITEM, slot(SLOT_0900)], { raceSks: [`SLOT#${SLOT_0900}`] });
    const racedResult = await slotRepo.materializeProviderSlots(params, raced.deps);
    expect(racedResult).toEqual({ created: 0, replaced: 0, deleted: 0, preserved: 0 });
    expect(raced.items.get(`SLOT#${SLOT_0900}`)?.endAt).toBe(SLOT_0930);
  });
});

describe('Phase 6: exceptions rematerialize only the target date', () => {
  const singleDayRange = {
    ':from': 'SLOT#2026-12-27T18:30:00.000Z',
    ':to': 'SLOT#2026-12-28T18:29:59.999Z',
  };

  function slotQueryValues(table: ReturnType<typeof makeTable>) {
    return table
      .commands(QueryCommand)
      .filter((c) => String(c.input.ExpressionAttributeValues?.[':from']).startsWith('SLOT#'))
      .map((c) => c.input.ExpressionAttributeValues);
  }

  it('putMyException saves EXC#<date> and clears that date only', async () => {
    const table = makeTable([
      { pk: 'PROV#PROV_A', sk: 'RULE#MON', ...MON_RULES.rules[0] },
      slot(SLOT_0900),
      slot(SLOT_0930, 'HELD'),
    ]);

    const result = await slotRepo.putMyException(
      CTX,
      { date: MON, type: 'BLOCKED', windows: [], reason: 'Poya' },
      PROVIDER,
      table.deps,
    );

    expect(result.exception).toMatchObject({
      pk: 'PROV#PROV_A',
      sk: 'EXC#2026-12-28',
      tenantId: 'TEN_A',
      type: 'BLOCKED',
      windows: [],
      reason: 'Poya',
    });
    expect(result.materialization).toEqual({ created: 0, replaced: 0, deleted: 1, preserved: 1 });
    expect(table.items.get(`SLOT#${SLOT_0930}`)?.status).toBe('HELD');
    expect(slotQueryValues(table)).toEqual([expect.objectContaining(singleDayRange)]);
  });

  it('deleteMyException removes EXC#<date>, rebuilds that date from the weekly rule, and 404s when missing', async () => {
    const table = makeTable([
      { pk: 'PROV#PROV_A', sk: 'RULE#MON', ...MON_RULES.rules[0] },
      { pk: 'PROV#PROV_A', sk: 'EXC#2026-12-28', date: MON, type: 'BLOCKED', windows: [] },
    ]);

    const result = await slotRepo.deleteMyException(CTX, MON, PROVIDER, table.deps);
    expect(result).toEqual({ deletedDate: MON, materialization: { created: 2, replaced: 0, deleted: 0, preserved: 0 } });
    expect(table.items.has('EXC#2026-12-28')).toBe(false);
    expect(slotQueryValues(table)).toEqual([expect.objectContaining(singleDayRange)]);

    const empty = makeTable();
    await expect(slotRepo.deleteMyException(CTX, MON, PROVIDER, empty.deps)).rejects.toThrow(NotFoundError);
    expect(empty.commands(QueryCommand)).toHaveLength(0);
  });
});

describe('Phase 6: access control and public DTO', () => {
  it('rejects non-provider, unapproved, or mismatched provider context before any DynamoDB call', async () => {
    const table = makeTable();
    const badCalls = [
      { ctx: { ...CTX, providerId: undefined }, provider: PROVIDER },
      { ctx: { ...CTX, providerStatus: 'PENDING_APPROVAL' as const }, provider: PROVIDER },
      { ctx: CTX, provider: { ...PROVIDER, providerId: 'PROV_B' } },
      { ctx: CTX, provider: { ...PROVIDER, tenantId: 'TEN_B' } },
    ];

    for (const { ctx, provider } of badCalls) {
      await expect(slotRepo.putMyRules(ctx, MON_RULES, provider, table.deps)).rejects.toThrow(ForbiddenError);
      await expect(
        slotRepo.putMyException(ctx, { date: MON, type: 'BLOCKED', windows: [] }, provider, table.deps),
      ).rejects.toThrow(ForbiddenError);
      await expect(slotRepo.deleteMyException(ctx, MON, provider, table.deps)).rejects.toThrow(ForbiddenError);
    }
    expect(table.send).not.toHaveBeenCalled();
  });

  it('listPublicOpenSlots returns PublicSlotRecord with internal fields stripped', async () => {
    const send = vi.fn().mockResolvedValue({
      Items: [{ ...slot(SLOT_0900), appointmentId: 'APT_1', holdExpiresAt: SLOT_0900, ttl: 123 }],
    });

    const result = await slotRepo.listPublicOpenSlots(
      'PROV_A',
      {
        fromIso: '2026-12-28T00:00:00+05:30',
        toIso: '2026-12-29T00:00:00+05:30',
        nowEpochSeconds: NOW.getTime() / 1000,
      },
      { docClient: { send } as unknown as DynamoDBDocumentClient, tableName: 'AvailabilitySlots' },
    );

    expect(result).toEqual([
      {
        providerId: 'PROV_A',
        startAt: SLOT_0900,
        endAt: SLOT_0930,
        status: 'OPEN',
        durationMinutes: 30,
      },
    ]);
  });
});

describe('Audit fixes: H1 in-progress bookings, M1 window clamp, neighbour days, L1 paging', () => {
  const MON_9_TO_11 = {
    pk: 'PROV#PROV_A',
    sk: 'RULE#MON',
    dayOfWeek: 'MON',
    isActive: true,
    windows: [{ startTime: '09:00', endTime: '11:00' }],
  };
  const slotSks = (table: ReturnType<typeof makeTable>) =>
    [...table.items.keys()].filter((sk) => sk.startsWith('SLOT#')).sort();
  const slotWrites = (table: ReturnType<typeof makeTable>) => [
    ...table.commands(PutCommand).filter((c) => String(c.input.Item?.sk).startsWith('SLOT#')),
    ...table.commands(DeleteCommand).filter((c) => String(c.input.Key?.sk).startsWith('SLOT#')),
  ];

  it('H1: never creates 09:30 over a 09:00–10:00 booking in progress at 09:15, but creates 10:00', async () => {
    const inProgress = { ...slot(SLOT_0900, 'BOOKED'), endAt: SLOT_1000 };
    const table = makeTable([MON_9_TO_11, inProgress]);

    const result = await slotRepo.materializeProviderSlots(
      { providerId: 'PROV_A', tenantId: 'TEN_A', slotDurationMinutes: 30, fromDate: MON, toDate: MON },
      { ...table.deps, now: new Date('2026-12-28T03:45:00.000Z') }, // 09:15 SLT
    );

    expect(result).toEqual({ created: 2, replaced: 0, deleted: 0, preserved: 0 });
    expect(table.items.has(`SLOT#${SLOT_0930}`)).toBe(false);
    expect(table.items.has(`SLOT#${SLOT_1000}`)).toBe(true);
    expect(table.items.get(`SLOT#${SLOT_0900}`)).toMatchObject({ status: 'BOOKED', endAt: SLOT_1000 });
  });

  it('M1: putMyException past bookingWindowDays saves EXC# but writes no slots', async () => {
    const table = makeTable([{ pk: 'PROV#PROV_A', sk: 'RULE#MON', ...MON_RULES.rules[0] }]);

    // Window is [2026-12-28, 2026-12-30] (bookingWindowDays = 2).
    const result = await slotRepo.putMyException(
      CTX,
      { date: '2026-12-31', type: 'CUSTOM_HOURS', windows: [{ startTime: '09:00', endTime: '10:00' }] },
      PROVIDER,
      table.deps,
    );

    expect(result.materialization).toEqual({ created: 0, replaced: 0, deleted: 0, preserved: 0 });
    expect(table.items.get('EXC#2026-12-31')).toMatchObject({ type: 'CUSTOM_HOURS' });
    expect(slotWrites(table)).toHaveLength(0);
    expect(table.commands(QueryCommand)).toHaveLength(0);
  });

  it('M1: deleteMyException past bookingWindowDays deletes EXC# but writes no slots', async () => {
    const table = makeTable([
      { pk: 'PROV#PROV_A', sk: 'RULE#MON', ...MON_RULES.rules[0] },
      { pk: 'PROV#PROV_A', sk: 'EXC#2027-01-04', date: '2027-01-04', type: 'BLOCKED', windows: [] },
    ]);

    const result = await slotRepo.deleteMyException(CTX, '2027-01-04', PROVIDER, table.deps);

    expect(result).toEqual({
      deletedDate: '2027-01-04',
      materialization: { created: 0, replaced: 0, deleted: 0, preserved: 0 },
    });
    expect(table.items.has('EXC#2027-01-04')).toBe(false);
    expect(slotWrites(table)).toHaveLength(0);
  });

  it('single-date rematerialization clears that SLT date (incl. 00:30) and leaves neighbouring days alone', async () => {
    const MON_2330 = '2026-12-28T18:00:00.000Z'; // MON 23:30 SLT
    const TUE_0030 = '2026-12-28T19:00:00.000Z'; // TUE 00:30 SLT (previous UTC day)
    const WED_0000 = '2026-12-29T18:30:00.000Z'; // WED 00:00 SLT
    const table = makeTable([slot(MON_2330), slot(TUE_0030), slot(WED_0000)]);

    const result = await slotRepo.putMyException(
      CTX,
      { date: '2026-12-29', type: 'BLOCKED', windows: [] },
      PROVIDER,
      table.deps,
    );

    expect(result.materialization).toEqual({ created: 0, replaced: 0, deleted: 1, preserved: 0 });
    expect(slotSks(table)).toEqual([`SLOT#${MON_2330}`, `SLOT#${WED_0000}`]);
  });

  it('L1: listMyExceptions follows LastEvaluatedKey', async () => {
    const table = makeTable(
      ['2026-12-28', '2026-12-29', '2026-12-30'].map((date) => ({
        pk: 'PROV#PROV_A',
        sk: `EXC#${date}`,
        date,
        type: 'BLOCKED',
        windows: [],
      })),
      { pageSize: 1 },
    );

    const all = await slotRepo.listMyExceptions(CTX, undefined, table.deps);
    const ranged = await slotRepo.listMyExceptions(
      CTX,
      { fromDate: '2026-12-29', toDate: '2026-12-30' },
      table.deps,
    );

    expect(all.map((e) => e.date)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30']);
    expect(ranged.map((e) => e.date)).toEqual(['2026-12-29', '2026-12-30']);
  });
});
