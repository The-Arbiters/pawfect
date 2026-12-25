import type { Role } from '../../shared/auth';

export const PROVIDER_TYPES = ['VET', 'GROOMER', 'SITTER', 'TRAINER'] as const;
export type ProviderType = (typeof PROVIDER_TYPES)[number];

export const PROVIDER_STATUSES = [
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const;
export type ProviderStatus = (typeof PROVIDER_STATUSES)[number];

export const SLOT_STATUSES = ['OPEN', 'HELD', 'BOOKED', 'BLOCKED'] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

export const APPOINTMENT_STATUSES = [
  'AWAITING_PAYMENT',
  'PENDING',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
  'EXPIRED',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const DAYS_OF_WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

/**
 * Trusted server-side context passed to every Lambda handler and repository.
 * tenantId & providerId are ALWAYS resolved server-side from JWT sub -> GSI-ByUser.
 */
export interface RequestContext {
  requestId: string;
  userId: string;
  email?: string;
  groups: Role[];
  isAdmin: boolean;
  tenantId?: string;
  providerId?: string;
  providerType?: ProviderType;
  providerStatus?: ProviderStatus;
}

export interface TenantRecord {
  tenantId: string; // PK: TEN_<ulid>
  name: string;
  ownerUserId: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  updatedAt: string;
}

export interface ProviderRecord {
  providerId: string; // PK: PROV_<ulid>
  tenantId: string;
  userId: string;
  providerType: ProviderType;
  status: ProviderStatus;
  displayName: string;
  district: string;
  town: string;
  slotDurationMinutes: number;
  // Sparse GSI-Discovery keys — present ONLY while status === 'APPROVED'
  gsiDiscPK?: string; // <PROVIDER_TYPE>#<UPPERCASE_DISTRICT>
  gsiDiscSK?: string; // <UPPERCASE_TOWN>#<providerId>
  createdAt: string;
  updatedAt: string;
}

/** Fields safe to return to unauthenticated callers. */
export type PublicProviderRecord = Pick<
  ProviderRecord,
  | 'providerId'
  | 'providerType'
  | 'status'
  | 'displayName'
  | 'district'
  | 'town'
  | 'slotDurationMinutes'
  | 'createdAt'
  | 'updatedAt'
>;

export interface AvailabilityRuleRecord {
  pk: string; // PROV#<providerId>
  sk: string; // RULE#<MON..SUN>
  providerId: string;
  tenantId: string;
  dayOfWeek: DayOfWeek;
  isOpen: boolean;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  slotDurationMinutes: number;
  updatedAt: string;
}

export interface AvailabilityExceptionRecord {
  pk: string; // PROV#<providerId>
  sk: string; // EXC#<YYYY-MM-DD>
  providerId: string;
  tenantId: string;
  date: string; // YYYY-MM-DD
  isClosed: boolean;
  startTime?: string;
  endTime?: string;
  reason?: string;
  updatedAt: string;
}

export interface AvailabilitySlotRecord {
  pk: string; // PROV#<providerId>
  sk: string; // SLOT#<canonical UTC ISO, e.g. 2026-12-25T03:30:00.000Z>
  providerId: string;
  tenantId: string;
  startAt: string;
  endAt: string;
  status: SlotStatus;
  appointmentId?: string;
  ttl: number; // Unix epoch seconds (auto-purged ~7 days after slot passes)
}

export interface AppointmentRecord {
  appointmentId: string; // PK: APT_<ulid>
  tenantId: string;
  providerId: string;
  ownerId: string;
  petId: string;
  serviceId: string;
  status: AppointmentStatus;
  startAt: string;
  endAt: string;
  slotKeys: string[];
  version: number; // Optimistic concurrency counter (Phase 8)
  idempotencyKey?: string;
  requestHash?: string;
  // Sparse GSI-HoldExpiry keys — present ONLY while status === 'AWAITING_PAYMENT'
  holdStatus?: 'AWAITING_PAYMENT';
  holdExpiresAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}