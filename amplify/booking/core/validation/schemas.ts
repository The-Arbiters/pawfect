import { z } from 'zod';
import { ValidationError } from '../../../shared/errors';
import {
  ALLOWED_SLOT_DURATIONS,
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