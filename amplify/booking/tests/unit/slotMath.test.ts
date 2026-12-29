import { describe, expect, it } from 'vitest';
import {
  addDaysToDateString,
  diffSlots,
  generateDesiredSlots,
  getDayOfWeekForDate,
  isCalendarDate,
  sriLankaDateBoundsUtc,
  sriLankaDateTimeToUtcIso,
  toSriLankaDateString,
  type GenerateSlotsParams,
} from '../../core/availability/slotMath';
import type {
  AvailabilityExceptionRecord,
  AvailabilityRuleRecord,
  AvailabilitySlotRecord,
  DayOfWeek,
  SlotStatus,
  TimeWindow,
} from '../../core/types';
import {
  DateParamSchema,
  ProviderSlotsQuerySchema,
  PublicSlotsQuerySchema,
  PutExceptionSchema,
  PutRulesSchema,
  TimeWindowSchema,
} from '../../core/validation/schemas';

// 2026-12-28 is a Monday; 09:00 SLT on that day is 03:30Z.
const MON = '2026-12-28';
const TUE = '2026-12-29';

function rule(dayOfWeek: DayOfWeek, windows: TimeWindow[], isActive = true): AvailabilityRuleRecord {
  return {
    pk: 'PROV#PROV_A',
    sk: `RULE#${dayOfWeek}`,
    providerId: 'PROV_A',
    tenantId: 'TEN_A',
    dayOfWeek,
    isActive,
    windows,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

function exception(
  date: string,
  type: AvailabilityExceptionRecord['type'],
  windows: TimeWindow[] = [],
): AvailabilityExceptionRecord {
  return {
    pk: 'PROV#PROV_A',
    sk: `EXC#${date}`,
    providerId: 'PROV_A',
    tenantId: 'TEN_A',
    date,
    type,
    windows,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

function generate(overrides: Partial<GenerateSlotsParams>) {
  return generateDesiredSlots({
    providerId: 'PROV_A',
    tenantId: 'TEN_A',
    slotDurationMinutes: 30,
    rules: [],
    exceptions: [],
    fromDate: MON,
    toDate: MON,
    now: new Date('2026-12-01T00:00:00Z'),
    ...overrides,
  });
}

function slot(startAt: string, status: SlotStatus = 'OPEN'): AvailabilitySlotRecord {
  return {
    pk: 'PROV#PROV_A',
    sk: `SLOT#${startAt}`,
    providerId: 'PROV_A',
    tenantId: 'TEN_A',
    startAt,
    endAt: startAt,
    status,
    ttl: 0,
  };
}

describe('Phase 6: Sri Lanka (+05:30) date math', () => {
  it('converts SLT wall-clock to canonical UTC, including the early-morning crossover', () => {
    expect(sriLankaDateTimeToUtcIso('2026-12-26', '00:30')).toBe('2026-12-25T19:00:00.000Z');
    expect(sriLankaDateTimeToUtcIso('2026-12-26', '05:29')).toBe('2026-12-25T23:59:00.000Z');
    expect(sriLankaDateTimeToUtcIso('2026-12-26', '05:30')).toBe('2026-12-26T00:00:00.000Z');
    expect(sriLankaDateTimeToUtcIso('2026-12-26', '09:00')).toBe('2026-12-26T03:30:00.000Z');
    expect(sriLankaDateTimeToUtcIso('2026-12-26', '24:00')).toBe('2026-12-26T18:30:00.000Z');
  });

  it('derives SLT dates, weekdays, day arithmetic and full-day UTC bounds', () => {
    expect(toSriLankaDateString(new Date('2026-12-25T18:29:59.999Z'))).toBe('2026-12-25');
    expect(toSriLankaDateString(new Date('2026-12-25T18:30:00.000Z'))).toBe('2026-12-26');
    expect(addDaysToDateString('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateString('2028-02-28', 1)).toBe('2028-02-29');
    expect(getDayOfWeekForDate(MON)).toBe('MON');
    expect(getDayOfWeekForDate('2027-01-03')).toBe('SUN');
    expect(sriLankaDateBoundsUtc('2026-12-26', '2026-12-27')).toEqual({
      fromIso: '2026-12-25T18:30:00.000Z',
      toIso: '2026-12-27T18:29:59.999Z',
    });
    expect(isCalendarDate('2028-02-29')).toBe(true);
    for (const bad of ['2026-02-30', '2026-13-01', '2026-1-01', '2026-12-26T00:00']) {
      expect(isCalendarDate(bad)).toBe(false);
    }
  });
});

describe('Phase 6: generateDesiredSlots', () => {
  it('slices contiguous slots, drops the trailing remainder, and sets keys + 7-day TTL', () => {
    const slots = generate({ rules: [rule('MON', [{ startTime: '09:00', endTime: '10:15' }])] });

    expect(slots.map((s) => [s.startAt, s.endAt])).toEqual([
      ['2026-12-28T03:30:00.000Z', '2026-12-28T04:00:00.000Z'],
      ['2026-12-28T04:00:00.000Z', '2026-12-28T04:30:00.000Z'],
    ]);
    expect(slots[0]).toEqual({
      pk: 'PROV#PROV_A',
      sk: 'SLOT#2026-12-28T03:30:00.000Z',
      providerId: 'PROV_A',
      tenantId: 'TEN_A',
      startAt: '2026-12-28T03:30:00.000Z',
      endAt: '2026-12-28T04:00:00.000Z',
      status: 'OPEN',
      ttl: Date.parse('2026-12-28T04:00:00.000Z') / 1000 + 7 * 86_400,
    });
  });

  it('applies exception precedence: BLOCKED empties the day, CUSTOM_HOURS replaces the rule', () => {
    const slots = generate({
      rules: [
        rule('MON', [{ startTime: '09:00', endTime: '10:00' }]),
        rule('TUE', [{ startTime: '09:00', endTime: '10:00' }]),
      ],
      exceptions: [
        exception(MON, 'BLOCKED'),
        exception(TUE, 'CUSTOM_HOURS', [{ startTime: '14:00', endTime: '15:00' }]),
      ],
      toDate: TUE,
    });

    expect(slots.map((s) => s.startAt)).toEqual([
      '2026-12-29T08:30:00.000Z',
      '2026-12-29T09:00:00.000Z',
    ]);
  });

  it('skips slots starting at or before now, inactive days, and supports 24:00 / 1440-min slots', () => {
    const monRule = rule('MON', [{ startTime: '09:00', endTime: '10:00' }]);
    expect(
      generate({ rules: [monRule], now: new Date('2026-12-28T03:30:00.000Z') }).map((s) => s.startAt),
    ).toEqual(['2026-12-28T04:00:00.000Z']);

    expect(generate({ rules: [{ ...monRule, isActive: false }] })).toEqual([]);

    const fullDay = generate({
      slotDurationMinutes: 1440,
      rules: [rule('MON', [{ startTime: '00:00', endTime: '24:00' }])],
    });
    expect(fullDay.map((s) => [s.startAt, s.endAt])).toEqual([
      ['2026-12-27T18:30:00.000Z', '2026-12-28T18:30:00.000Z'],
    ]);
  });
});

describe('Phase 6: diffSlots', () => {
  it('creates missing, deletes stale OPEN, and never touches HELD or BOOKED slots', () => {
    const a = '2026-12-28T03:30:00.000Z';
    const b = '2026-12-28T04:00:00.000Z';
    const c = '2026-12-28T04:30:00.000Z';
    const d = '2026-12-28T05:00:00.000Z';
    const e = '2026-12-28T05:30:00.000Z';

    const diff = diffSlots(
      [slot(a), slot(b), slot(e)],
      [slot(a), slot(b, 'HELD'), slot(c), slot(d, 'BOOKED')],
    );

    expect(diff.toCreate.map((s) => s.startAt)).toEqual([e]);
    expect(diff.toDelete.map((s) => s.startAt)).toEqual([c]);
    expect(diff.preserved.map((s) => [s.startAt, s.status])).toEqual([
      [b, 'HELD'],
      [d, 'BOOKED'],
    ]);
  });
});

describe('Phase 6: diffSlots grid change (30 -> 60 min)', () => {
  const at = (iso: string, minutes: number, status: SlotStatus = 'OPEN') => ({
    ...slot(iso, status),
    endAt: new Date(Date.parse(iso) + minutes * 60_000).toISOString(),
  });
  // 60-min grid over MON 09:00–11:00 SLT: 03:30–04:30Z and 04:30–05:30Z.
  const desired60 = () =>
    generate({
      slotDurationMinutes: 60,
      rules: [rule('MON', [{ startTime: '09:00', endTime: '11:00' }])],
    });

  it('replaces OPEN slots whose end changed and deletes OPEN slots off the new grid', () => {
    const diff = diffSlots(desired60(), [
      at('2026-12-28T03:30:00.000Z', 30),
      at('2026-12-28T04:00:00.000Z', 30),
      at('2026-12-28T04:30:00.000Z', 30),
      at('2026-12-28T05:00:00.000Z', 30),
    ]);

    expect(diff.toCreate).toEqual([]);
    expect(diff.toReplace.map((s) => [s.startAt, s.endAt])).toEqual([
      ['2026-12-28T03:30:00.000Z', '2026-12-28T04:30:00.000Z'],
      ['2026-12-28T04:30:00.000Z', '2026-12-28T05:30:00.000Z'],
    ]);
    expect(diff.toDelete.map((s) => s.startAt)).toEqual([
      '2026-12-28T04:00:00.000Z',
      '2026-12-28T05:00:00.000Z',
    ]);
  });

  it('never replaces a BOOKED slot at the same sk, and drops new slots that would overlap it', () => {
    const booked = at('2026-12-28T03:30:00.000Z', 30, 'BOOKED');
    const diff = diffSlots(desired60(), [
      booked,
      at('2026-12-28T04:00:00.000Z', 30),
      at('2026-12-28T04:30:00.000Z', 30),
    ]);

    expect(diff.preserved).toEqual([booked]);
    expect(diff.toReplace.map((s) => s.startAt)).toEqual(['2026-12-28T04:30:00.000Z']);
    expect(diff.toCreate).toEqual([]);
    // 09:30 is off the 60-min grid; 09:00–10:00 is not offered because it overlaps the booking.
    expect(diff.toDelete.map((s) => s.startAt)).toEqual(['2026-12-28T04:00:00.000Z']);
  });
});

describe('Phase 6: availability schemas', () => {
  const nineToTen = { startTime: '09:00', endTime: '10:00' };

  it('validates dates and time windows strictly', () => {
    for (const date of ['2026-02-30', '2026-13-01', '26-12-01', '2026-12-1']) {
      expect(DateParamSchema.safeParse({ date }).success).toBe(false);
    }
    expect(DateParamSchema.safeParse({ date: '2028-02-29' }).success).toBe(true);

    expect(TimeWindowSchema.safeParse({ startTime: '10:00', endTime: '09:00' }).success).toBe(false);
    expect(TimeWindowSchema.safeParse({ startTime: '09:00', endTime: '09:00' }).success).toBe(false);
    expect(TimeWindowSchema.safeParse({ startTime: '24:00', endTime: '24:00' }).success).toBe(false);
    expect(TimeWindowSchema.safeParse({ startTime: '09:00', endTime: '23:60' }).success).toBe(false);
    expect(TimeWindowSchema.safeParse({ startTime: '9:00', endTime: '10:00' }).success).toBe(false);
    expect(TimeWindowSchema.safeParse({ startTime: '00:00', endTime: '24:00' }).success).toBe(true);
  });

  it('rejects overlapping windows, duplicate days, and active/inactive window mismatches', () => {
    const day = (windows: TimeWindow[], isActive = true, dayOfWeek = 'MON') => ({
      rules: [{ dayOfWeek, isActive, windows }],
    });

    expect(
      PutRulesSchema.safeParse(
        day([nineToTen, { startTime: '09:30', endTime: '11:00' }]),
      ).success,
    ).toBe(false);
    expect(PutRulesSchema.safeParse(day([nineToTen, nineToTen])).success).toBe(false);
    expect(
      PutRulesSchema.safeParse(
        day([nineToTen, { startTime: '10:00', endTime: '11:00' }]),
      ).success,
    ).toBe(true); // touching windows are fine
    expect(PutRulesSchema.safeParse(day([])).success).toBe(false);
    expect(PutRulesSchema.safeParse(day([nineToTen], false)).success).toBe(false);
    expect(PutRulesSchema.safeParse(day([], false)).success).toBe(true);
    expect(
      PutRulesSchema.safeParse(
        day(Array.from({ length: 7 }, (_, i) => ({ startTime: `0${i}:00`, endTime: `0${i}:30` }))),
      ).success,
    ).toBe(false); // > 6 windows
    expect(
      PutRulesSchema.safeParse({
        rules: [
          { dayOfWeek: 'MON', isActive: true, windows: [nineToTen] },
          { dayOfWeek: 'MON', isActive: false },
        ],
      }).success,
    ).toBe(false);
  });

  it('requires windows for CUSTOM_HOURS, forbids them for BLOCKED, and bounds reason', () => {
    const date = '2026-12-28';
    expect(PutExceptionSchema.safeParse({ date, type: 'CUSTOM_HOURS' }).success).toBe(false);
    expect(
      PutExceptionSchema.safeParse({ date, type: 'BLOCKED', windows: [nineToTen] }).success,
    ).toBe(false);
    expect(PutExceptionSchema.safeParse({ date: '2026-02-30', type: 'BLOCKED' }).success).toBe(false);
    expect(
      PutExceptionSchema.safeParse({ date, type: 'BLOCKED', reason: 'x'.repeat(201) }).success,
    ).toBe(false);

    const ok = PutExceptionSchema.parse({ date, type: 'BLOCKED', reason: '  Poya holiday  ' });
    expect(ok).toEqual({ date, type: 'BLOCKED', windows: [], reason: 'Poya holiday' });
  });

  it('normalizes slot query bounds and rejects reversed, oversized, or zone-less ranges', () => {
    expect(PublicSlotsQuerySchema.parse({ from: '2026-12-26', to: '2026-12-27' })).toEqual({
      fromIso: '2026-12-25T18:30:00.000Z',
      toIso: '2026-12-27T18:29:59.999Z',
    });
    expect(
      ProviderSlotsQuerySchema.parse({
        from: '2026-12-26T09:00:00+05:30',
        to: '2026-12-26T12:00:00Z',
      }),
    ).toEqual({ fromIso: '2026-12-26T03:30:00.000Z', toIso: '2026-12-26T12:00:00.000Z' });

    for (const bad of [
      { from: '2026-12-27', to: '2026-12-26' },
      { from: '2026-12-01', to: '2027-02-02' }, // > 62 days
      { from: '2026-12-26T09:00:00', to: '2026-12-27' }, // no offset
      { from: 'tomorrow', to: '2026-12-27' },
      { from: '2026-02-30', to: '2026-03-01' },
    ]) {
      expect(PublicSlotsQuerySchema.safeParse(bad).success).toBe(false);
    }
    expect(PublicSlotsQuerySchema.safeParse({ from: '2026-12-01', to: '2027-01-31' }).success).toBe(true);
  });
});

describe('Audit fixes: H1 in-progress bookings, L2 invalid duration, M2 year bounds', () => {
  it('H1: a BOOKED 09:00–10:00 slot in progress at 09:15 blocks 09:30 but not 10:00', () => {
    const now = new Date('2026-12-28T03:45:00.000Z'); // 09:15 SLT
    const desired = generate({
      now,
      rules: [rule('MON', [{ startTime: '09:00', endTime: '11:00' }])],
    });
    const inProgress = {
      ...slot('2026-12-28T03:30:00.000Z', 'BOOKED'),
      endAt: '2026-12-28T04:30:00.000Z',
    };

    const diff = diffSlots(desired, [], [inProgress]);

    expect(diff.toCreate.map((s) => s.startAt)).toEqual([
      '2026-12-28T04:30:00.000Z', // 10:00 SLT, adjacent to the booking's end
      '2026-12-28T05:00:00.000Z',
    ]);
    expect(diff.preserved).toEqual([]); // in-progress slots only block, they are not counted
  });

  it('L2: throws instead of returning [] for a missing or invalid slotDurationMinutes', () => {
    const rules = [rule('MON', [{ startTime: '09:00', endTime: '10:00' }])];
    for (const bad of [0, -30, 22.5, Number.NaN, undefined as unknown as number]) {
      expect(() => generate({ rules, slotDurationMinutes: bad })).toThrow(/Invalid slotDurationMinutes/);
    }
  });

  it('M2: rejects years outside 2000–2100 with a validation issue instead of throwing', () => {
    for (const date of ['9999-12-31', '1999-12-31', '2101-01-01']) {
      expect(DateParamSchema.safeParse({ date }).success).toBe(false);
      expect(PutExceptionSchema.safeParse({ date, type: 'BLOCKED' }).success).toBe(false);
    }
    for (const date of ['2000-01-01', '2100-12-31']) {
      expect(DateParamSchema.safeParse({ date }).success).toBe(true);
    }

    for (const query of [
      { from: '9999-12-31', to: '9999-12-31' },
      { from: '9999-12-30T00:00:00Z', to: '9999-12-31T00:00:00Z' },
      { from: '1999-12-31', to: '2000-01-01' },
    ]) {
      expect(() => PublicSlotsQuerySchema.safeParse(query)).not.toThrow();
      expect(PublicSlotsQuerySchema.safeParse(query).success).toBe(false);
    }
    expect(PublicSlotsQuerySchema.safeParse({ from: '2100-12-01', to: '2100-12-31' }).success).toBe(true);
  });
});
