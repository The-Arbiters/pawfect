import type { z } from 'zod';
import type {
  AvailabilityExceptionRecord,
  AvailabilityRuleRecord,
  AvailabilitySlotRecord,
  MaterializationResult,
  ProviderRecord,
  PublicProviderRecord,
  PublicSlotRecord,
  TenantRecord,
} from './types';
import type {
  DiscoveryQuerySchema,
  OnboardingSchema,
  PublicSlotsQuerySchema,
  PutExceptionSchema,
  PutRulesSchema,
  UpdatePolicySchema,
  UpdateProfileSchema,
  UpdateServicesSchema,
} from './validation/schemas';

// --- Request Types (derived from Zod schemas so runtime & compile-time never drift) ---

export type OnboardingRequest = z.input<typeof OnboardingSchema>;
export type DiscoveryQuery = z.input<typeof DiscoveryQuerySchema>;
export type UpdateProfileRequest = z.input<typeof UpdateProfileSchema>;
export type UpdateServicesRequest = z.input<typeof UpdateServicesSchema>;
export type UpdatePolicyRequest = z.input<typeof UpdatePolicySchema>;

// --- Response Types ---

export interface OnboardingResponse {
  tenant: TenantRecord;
  provider: ProviderRecord;
}

export interface DiscoveryResponse {
  items: PublicProviderRecord[];
  nextCursor: string | null;
}

export interface ProviderDetailResponse {
  provider: PublicProviderRecord;
}

export interface ProviderMeResponse {
  provider: ProviderRecord;
}

// --- Phase 6: Availability ---

export type PutRulesRequest = z.input<typeof PutRulesSchema>;
export type PutExceptionRequest = z.input<typeof PutExceptionSchema>;
export type SlotsQuery = z.input<typeof PublicSlotsQuerySchema>;

export interface RulesResponse {
  rules: AvailabilityRuleRecord[];
  materialization: MaterializationResult;
}

export interface ExceptionResponse {
  exception: AvailabilityExceptionRecord;
  materialization: MaterializationResult;
}

export interface DeleteExceptionResponse {
  deletedDate: string;
  materialization: MaterializationResult;
}

export interface PublicSlotsResponse {
  slots: PublicSlotRecord[];
}

export interface AvailabilityResponse {
  rules: AvailabilityRuleRecord[];
  exceptions: AvailabilityExceptionRecord[];
}

export interface ProviderSlotsResponse {
  slots: AvailabilitySlotRecord[];
}
