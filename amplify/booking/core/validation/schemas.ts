import { z } from 'zod';
import { ValidationError } from '../../../shared/errors';
import {
  DAY_MS,
  isCalendarDate,
  sriLankaDateBoundsUtc,
} from '../availability/slotMath';
import { toCanonicalIso } from '../time';
import {
  ALLOWED_SLOT_DURATIONS,
  AVAILABILITY_EXCEPTION_TYPES,
  DAYS_OF_WEEK,
  PROVIDER_TYPES,
  type SlotDurationMinutes,
} from '../types';

const name = z.string().trim().min(2).max(100);
const place = z.string().trim().min(2).max(60).regex(/^[^#]+$/, 'must not contain #');
const townQuery = z.string().trim().min(1).max(60).regex(/^[^#]+$/, 'must not contain #');

const slotDuration = z
  .number()
  .int()
  .refine(
    (v): v is SlotDurationMinutes =>
      (ALLOWED_SLOT_DURATIONS as readonly number[]).includes(v),
    'unsupported slot duration',
  );

const details = {
  bio: z.string().trim().max(1000).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(200).optional(),
};

export const ProviderIdParamSchema = z.object({
  providerId: z.string().startsWith('PROV_').min(6).max(40),
});

export const DiscoveryQuerySchema = z.object({
  type: z.enum(PROVIDER_TYPES),
  district: place,
  town: townQuery.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(1024).optional(),
});

export const OnboardingSchema = z.object({
  businessName: name,
  displayName: name,
  providerType: z.enum(PROVIDER_TYPES),
  district: place,
  town: place,
  slotDurationMinutes: slotDuration.default(30),
  ...details,
});

export const UpdateProfileSchema = z
  .object({
    displayName: name.optional(),
    district: place.optional(),
    town: place.optional(),
    slotDurationMinutes: slotDuration.optional(),
    ...details,
  })
  .refine(
    (v) => Object.values(v).some((val) => val !== undefined),
    'at least one field is required',
  );

export const ServiceItemSchema = z
  .object({
    serviceId: z.string().startsWith('SVC_').max(40).optional(),
    name,
    description: z.string().trim().max(500).optional(),
    durationMin: z.number().int().positive().max(1440).multipleOf(15),
    price: z.number().min(0).max(10_000_000),
    depositAmount: z.number().min(0),
    autoConfirm: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .refine((s) => s.depositAmount <= s.price, {
    path: ['depositAmount'],
    message: 'must not exceed price',
  });

export const UpdateServicesSchema = z.object({
  services: z
    .array(ServiceItemSchema)
    .min(1)
    .max(50)
    .refine((list) => {
      const ids = list.flatMap((s) => (s.serviceId ? [s.serviceId] : []));
      return new Set(ids).size === ids.length;
    }, 'duplicate serviceId'),
});

export const UpdatePolicySchema = z.object({
  cancelCutoffHours: z.number().int().min(0).max(168),
  bookingWindowDays: z.number().int().min(1).max(180),
  slotCapacity: z.number().int().min(1).max(20),
});

export function assertServicesAlignWithSlotDuration(
  services: ReadonlyArray<{ durationMin: number }>,
  slotDurationMinutes: number,
): void {
  if (services.some((s) => s.durationMin % slotDurationMinutes !== 0)) {
    throw new ValidationError(
      `Every service duration must be a multiple of ${slotDurationMinutes} minutes`,
    );
  }
}

// --- Phase 6: Availability ---

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// '24:00' is allowed as an end time only, so full-day windows and 1440-min slots are expressible.
const HHMM_END = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;
export const MAX_WINDOWS_PER_DAY = 6;
export const MAX_SLOT_QUERY_DAYS = 62;

export const TimeWindowSchema = z
  .object({
    startTime: z.string().regex(HHMM, 'must be HH:mm (00:00–23:59)'),
    endTime: z.string().regex(HHMM_END, 'must be HH:mm (00:00–24:00)'),
  })
  .refine((w) => w.startTime < w.endTime, {
    path: ['endTime'],
    message: 'must be after startTime',
  });

/** Windows within a day may touch (09:00–12:00, 12:00–13:00) but never overlap. */
const windowsSchema = z
  .array(TimeWindowSchema)
  .max(MAX_WINDOWS_PER_DAY)
  .refine((list) => {
    const sorted = [...list].sort((a, b) => a.startTime.localeCompare(b.startTime));
    return sorted.every((w, i) => i === 0 || w.startTime >= sorted[i - 1].endTime);
  }, 'windows must not overlap');

// Years outside this range are never valid bookings and overflow the date helpers.
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;
const inYearRange = (isoOrDate: string) => {
  const year = Number(isoOrDate.slice(0, 4));
  return year >= MIN_YEAR && year <= MAX_YEAR;
};

const calendarDate = z
  .string()
  .refine(
    (v) => isCalendarDate(v) && inYearRange(v),
    `must be a real calendar date (YYYY-MM-DD) between ${MIN_YEAR} and ${MAX_YEAR}`,
  );

const DayRuleSchema = z
  .object({
    dayOfWeek: z.enum(DAYS_OF_WEEK),
    isActive: z.boolean(),
    windows: windowsSchema.default([]),
  })
  .superRefine((rule, ctx) => {
    if (rule.isActive && rule.windows.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['windows'], message: 'active days need at least one window' });
    }
    if (!rule.isActive && rule.windows.length > 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['windows'], message: 'inactive days must not have windows' });
    }
  });

/** Replaces the full weekly template: days omitted from `rules` are stored as inactive. */
export const PutRulesSchema = z.object({
  rules: z
    .array(DayRuleSchema)
    .max(7)
    .refine(
      (list) => new Set(list.map((r) => r.dayOfWeek)).size === list.length,
      'duplicate dayOfWeek',
    ),
});

export const DateParamSchema = z.object({ date: calendarDate });

export const PutExceptionSchema = z
  .object({
    date: calendarDate,
    type: z.enum(AVAILABILITY_EXCEPTION_TYPES),
    windows: windowsSchema.default([]),
    reason: z.string().trim().max(200).optional(),
  })
  .superRefine((exc, ctx) => {
    if (exc.type === 'CUSTOM_HOURS' && exc.windows.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['windows'], message: 'CUSTOM_HOURS requires at least one window' });
    }
    if (exc.type === 'BLOCKED' && exc.windows.length > 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['windows'], message: 'BLOCKED must not have windows' });
    }
  });

/** Accepts an ISO timestamp with offset/Z, or a Sri Lanka date (YYYY-MM-DD). */
function slotBound(edge: 'from' | 'to') {
  return z.string().max(40).transform((value, ctx) => {
    let iso: string | undefined;
    if (isCalendarDate(value)) {
      if (inYearRange(value)) {
        const bounds = sriLankaDateBoundsUtc(value, value);
        iso = edge === 'from' ? bounds.fromIso : bounds.toIso;
      }
    } else {
      try {
        iso = toCanonicalIso(value, edge);
      } catch {
        iso = undefined;
      }
    }
    if (iso === undefined || !inYearRange(iso)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `must be YYYY-MM-DD or ISO-8601 with offset, between ${MIN_YEAR} and ${MAX_YEAR}`,
      });
      return z.NEVER;
    }
    return iso;
  });
}

export const PublicSlotsQuerySchema = z
  .object({ from: slotBound('from'), to: slotBound('to') })
  .refine((q) => q.from <= q.to, { path: ['to'], message: 'from must not be after to' })
  .refine((q) => Date.parse(q.to) - Date.parse(q.from) <= MAX_SLOT_QUERY_DAYS * DAY_MS, {
    path: ['to'],
    message: `range must not exceed ${MAX_SLOT_QUERY_DAYS} days`,
  })
  .transform((q) => ({ fromIso: q.from, toIso: q.to }));

// Same rules for the provider's own calendar view.
export const ProviderSlotsQuerySchema = PublicSlotsQuerySchema;
