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

export const TENANT_STATUSES = [
  'PENDING_APPROVAL',
  'ACTIVE',
  'SUSPENDED',
] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const ALLOWED_SLOT_DURATIONS = [15, 30, 45, 60, 120, 1440] as const;
export type SlotDurationMinutes = (typeof ALLOWED_SLOT_DURATIONS)[number];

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

export interface ProviderService {
  serviceId: string;
  name: string;
  description?: string;
  durationMin: number;
  price: number;
  depositAmount: number;
  autoConfirm: boolean;
  isActive: boolean;
}

export interface BookingPolicy {
  cancelCutoffHours: number;
  bookingWindowDays: number;
  slotCapacity: number;
}

export const DEFAULT_BOOKING_POLICY: BookingPolicy = {
  cancelCutoffHours: 24,
  bookingWindowDays: 30,
  slotCapacity: 1,
};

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
  status: TenantStatus;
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
  bio?: string;
  phone?: string;
  address?: string;
  services?: ProviderService[];
  bookingPolicy?: BookingPolicy;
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
  | 'bio'
  | 'phone'
  | 'address'
  | 'services'
  | 'bookingPolicy'
  | 'createdAt'
  | 'updatedAt'
>;

/** Sri Lanka wall-clock (UTC+05:30) window; endTime may be '24:00' (end of day). */
export interface TimeWindow {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
}

export const AVAILABILITY_EXCEPTION_TYPES = ['BLOCKED', 'CUSTOM_HOURS'] as const;
export type AvailabilityExceptionType = (typeof AVAILABILITY_EXCEPTION_TYPES)[number];

export interface AvailabilityRuleRecord {
  pk: string; // PROV#<providerId>
  sk: string; // RULE#<MON..SUN>
  providerId: string;
  tenantId: string;
  dayOfWeek: DayOfWeek;
  isActive: boolean;
  windows: TimeWindow[]; // empty when !isActive
  updatedAt: string;
}

export interface AvailabilityExceptionRecord {
  pk: string; // PROV#<providerId>
  sk: string; // EXC#<YYYY-MM-DD>
  providerId: string;
  tenantId: string;
  date: string; // YYYY-MM-DD (Sri Lanka date)
  type: AvailabilityExceptionType;
  windows: TimeWindow[]; // non-empty for CUSTOM_HOURS, empty for BLOCKED
  reason?: string;
  updatedAt: string;
}

export interface MaterializationResult {
  created: number;
  replaced: number;
  deleted: number;
  preserved: number;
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

/** Fields safe to return to unauthenticated callers (explicit allow-list). */
export interface PublicSlotRecord {
  providerId: string;
  startAt: string;
  endAt: string;
  status: SlotStatus;
  durationMinutes: number;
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