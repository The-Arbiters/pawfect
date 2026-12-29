// Pure, deterministic availability math. No AWS SDK, no host-timezone reads:
// Sri Lanka is fixed UTC+05:30 (no DST), so every conversion is plain UTC arithmetic.
import { KEY_PREFIX } from '../constants';
import {
  DAYS_OF_WEEK,
  type AvailabilityExceptionRecord,
  type AvailabilityRuleRecord,
  type AvailabilitySlotRecord,
  type DayOfWeek,
  type TimeWindow,
} from '../types';

export const SLT_OFFSET_MINUTES = 330;
const SLT_OFFSET_MS = SLT_OFFSET_MINUTES * 60_000;
export const DAY_MS = 86_400_000;
export const SLOT_TTL_GRACE_SECONDS = 7 * 86_400;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function buildProviderPk(providerId: string): string {
  return `${KEY_PREFIX.PROVIDER_PK}${providerId}`;
}

export function buildSlotSk(startAtIso: string): string {
  return `${KEY_PREFIX.SLOT_SK}${startAtIso}`;
}

function parseDate(dateStr: string): [number, number, number] {
  const m = DATE_RE.exec(dateStr);
  if (!m) throw new Error(`Invalid date string: ${dateStr}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** True only for real calendar dates in strict YYYY-MM-DD form (rejects 2026-02-30). */
export function isCalendarDate(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = parseDate(dateStr);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === dateStr;
}

export function toSriLankaDateString(utcDate: Date): string {
  return new Date(utcDate.getTime() + SLT_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = parseDate(dateStr);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function getDayOfWeekForDate(dateStr: string): DayOfWeek {
  const [y, m, d] = parseDate(dateStr);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return DAYS_OF_WEEK[(utcDay + 6) % 7];
}

function sriLankaDateTimeToUtcMs(dateStr: string, hhmm: string): number {
  const [y, m, d] = parseDate(dateStr);
  const [h, min] = hhmm.split(':').map(Number);
  // Date.UTC rolls 24:00 into the next day.
  return Date.UTC(y, m - 1, d, h, min) - SLT_OFFSET_MS;
}

/** SLT wall-clock -> canonical UTC ISO. 00:00–05:29 SLT lands on the previous UTC date. */
export function sriLankaDateTimeToUtcIso(dateStr: string, hhmm: string): string {
  return new Date(sriLankaDateTimeToUtcMs(dateStr, hhmm)).toISOString();
}

/** Inclusive UTC bounds covering [from 00:00:00.000, to 23:59:59.999] Sri Lanka time. */
export function sriLankaDateBoundsUtc(
  fromDateStr: string,
  toDateStr: string,
): { fromIso: string; toIso: string } {
  return {
    fromIso: sriLankaDateTimeToUtcIso(fromDateStr, '00:00'),
    toIso: new Date(
      sriLankaDateTimeToUtcMs(addDaysToDateString(toDateStr, 1), '00:00') - 1,
    ).toISOString(),
  };
}

export interface GenerateSlotsParams {
  providerId: string;
  tenantId: string;
  slotDurationMinutes: number;
  rules: AvailabilityRuleRecord[];
  exceptions: AvailabilityExceptionRecord[];
  fromDate: string; // YYYY-MM-DD (SLT)
  toDate: string;   // YYYY-MM-DD (SLT), inclusive
  now: Date;
}

function windowsForDate(
  date: string,
  rulesByDay: Map<DayOfWeek, AvailabilityRuleRecord>,
  exceptionsByDate: Map<string, AvailabilityExceptionRecord>,
): TimeWindow[] {
  const exception = exceptionsByDate.get(date);
  if (exception) {
    return exception.type === 'BLOCKED' ? [] : exception.windows;
  }
  const rule = rulesByDay.get(getDayOfWeekForDate(date));
  return rule?.isActive ? rule.windows : [];
}

/** Desired OPEN slots for [fromDate, toDate]; exceptions override the weekly rule. */
export function generateDesiredSlots(params: GenerateSlotsParams): AvailabilitySlotRecord[] {
  // Fail closed: an empty desired set would make diffSlots delete every future OPEN slot.
  if (!Number.isInteger(params.slotDurationMinutes) || params.slotDurationMinutes <= 0) {
    throw new Error(`Invalid slotDurationMinutes: ${String(params.slotDurationMinutes)}`);
  }
  const durationMs = params.slotDurationMinutes * 60_000;

  const rulesByDay = new Map(params.rules.map((r) => [r.dayOfWeek, r]));
  const exceptionsByDate = new Map(params.exceptions.map((e) => [e.date, e]));
  const nowMs = params.now.getTime();
  const pk = buildProviderPk(params.providerId);
  const slots: AvailabilitySlotRecord[] = [];

  for (let date = params.fromDate; date <= params.toDate; date = addDaysToDateString(date, 1)) {
    for (const window of windowsForDate(date, rulesByDay, exceptionsByDate)) {
      const windowEnd = sriLankaDateTimeToUtcMs(date, window.endTime);
      for (
        let start = sriLankaDateTimeToUtcMs(date, window.startTime);
        start + durationMs <= windowEnd;
        start += durationMs
      ) {
        if (start <= nowMs) continue;
        const end = start + durationMs;
        const startAt = new Date(start).toISOString();
        slots.push({
          pk,
          sk: buildSlotSk(startAt),
          providerId: params.providerId,
          tenantId: params.tenantId,
          startAt,
          endAt: new Date(end).toISOString(),
          status: 'OPEN',
          ttl: Math.floor(end / 1000) + SLOT_TTL_GRACE_SECONDS,
        });
      }
    }
  }
  return slots;
}

export interface SlotDiff {
  toCreate: AvailabilitySlotRecord[];
  /** Existing OPEN slots at a desired sk whose end changed (slot grid changed). */
  toReplace: AvailabilitySlotRecord[];
  toDelete: AvailabilitySlotRecord[];
  preserved: AvailabilitySlotRecord[];
}

/**
 * Non-OPEN slots (HELD/BOOKED/BLOCKED) are never deleted or overwritten, and desired
 * slots overlapping one are dropped so a grid change can't publish an OPEN slot over a booking.
 * `occupied` adds non-OPEN slots already in progress (started before now), which are not
 * in `existing` but must still block overlapping new slots.
 */
export function diffSlots(
  desired: AvailabilitySlotRecord[],
  existing: AvailabilitySlotRecord[],
  occupied: AvailabilitySlotRecord[] = [],
): SlotDiff {
  const preserved = existing.filter((s) => s.status !== 'OPEN');
  const blockers = [...preserved, ...occupied];
  const bookable = desired.filter(
    (d) => !blockers.some((p) => d.startAt < p.endAt && p.startAt < d.endAt),
  );
  const bookableBySk = new Map(bookable.map((s) => [s.sk, s]));
  const existingBySk = new Map(existing.map((s) => [s.sk, s]));
  return {
    toCreate: bookable.filter((s) => !existingBySk.has(s.sk)),
    toReplace: bookable.filter((s) => {
      const current = existingBySk.get(s.sk);
      return current?.status === 'OPEN' && current.endAt !== s.endAt;
    }),
    toDelete: existing.filter((s) => s.status === 'OPEN' && !bookableBySk.has(s.sk)),
    preserved,
  };
}
