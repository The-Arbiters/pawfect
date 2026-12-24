// Runtime-safe constants shared by CDK infrastructure (tables.ts) and Lambda repositories.
// Keep this file free of aws-cdk-lib imports so Lambda bundles stay small and clean.

export const GSI = {
  PROVIDERS_DISCOVERY: 'GSI-Discovery',
  PROVIDERS_BY_USER: 'GSI-ByUser',
  PROVIDERS_BY_TENANT: 'GSI-ByTenant',
  PROVIDERS_BY_STATUS: 'GSI-ByStatus',
  APPOINTMENTS_BY_PROVIDER: 'GSI-ByProvider',
  APPOINTMENTS_BY_OWNER: 'GSI-ByOwner',
  APPOINTMENTS_BY_PET: 'GSI-ByPet',
  APPOINTMENTS_BY_TENANT: 'GSI-ByTenant',
  APPOINTMENTS_HOLD_EXPIRY: 'GSI-HoldExpiry',
} as const;

export const KEY_PREFIX = {
  TENANT_ID: 'TEN_',
  PROVIDER_ID: 'PROV_',
  APPOINTMENT_ID: 'APT_',
  PROVIDER_PK: 'PROV#',
  USER_GUARD: 'USER#',
  RULE_SK: 'RULE#',
  EXCEPTION_SK: 'EXC#',
  SLOT_SK: 'SLOT#',
} as const;

export const TABLE_ENV = {
  TENANTS: 'TENANTS_TABLE',
  PROVIDERS: 'PROVIDERS_TABLE',
  SLOTS: 'SLOTS_TABLE',
  APPOINTMENTS: 'APPOINTMENTS_TABLE',
} as const;

export type TableEnvKey = (typeof TABLE_ENV)[keyof typeof TABLE_ENV];
