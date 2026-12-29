import type { z } from 'zod';
import type {
  ProviderRecord,
  PublicProviderRecord,
  TenantRecord,
} from './types';
import type {
  DiscoveryQuerySchema,
  OnboardingSchema,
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