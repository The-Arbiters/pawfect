import { describe, expect, it } from 'vitest';
import { AppError, ForbiddenError } from '../../../shared/errors';
import {
  POLICIES,
  evaluatePolicy,
  evaluateProviderPolicy,
  evaluateRolePolicy,
  shouldResolveProvider,
} from '../../core/auth/policies';
import type { RequestContext } from '../../core/types';

function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    requestId: 'req-test-1',
    userId: 'user-1',
    groups: ['PET_OWNER'],
    isAdmin: false,
    ...overrides,
  };
}

describe('Layer 1: Route Policies (policies.ts)', () => {
  it('bypasses all role and provider checks for PUBLIC policy', () => {
    const anonCtx = makeCtx({ userId: '', groups: [] });

    expect(shouldResolveProvider(POLICIES.PUBLIC)).toBe(false);
    expect(() => evaluatePolicy(anonCtx, POLICIES.PUBLIC)).not.toThrow();
  });

  it('rejects authenticated users with zero Cognito groups as 403 ROLE_NOT_ASSIGNED', () => {
    const noRoleCtx = makeCtx({ groups: [] });

    try {
      evaluateRolePolicy(noRoleCtx, POLICIES.ANY_AUTHENTICATED);
      expect.fail('Expected ROLE_NOT_ASSIGNED error');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
      expect((err as AppError).code).toBe('ROLE_NOT_ASSIGNED');
    }
  });

  it('blocks PET_OWNER from ADMIN_ONLY and APPROVED_PROVIDER routes at Stage 1', () => {
    const ownerCtx = makeCtx({ groups: ['PET_OWNER'] });

    expect(() => evaluateRolePolicy(ownerCtx, POLICIES.ADMIN_ONLY)).toThrow(
      ForbiddenError,
    );
    expect(() =>
      evaluateRolePolicy(ownerCtx, POLICIES.APPROVED_PROVIDER),
    ).toThrow(ForbiddenError);
  });

  it('blocks ADMIN from APPROVED_PROVIDER workspace routes (no providerId)', () => {
    const adminCtx = makeCtx({ groups: ['ADMIN'], isAdmin: true });

    expect(() =>
      evaluateRolePolicy(adminCtx, POLICIES.APPROVED_PROVIDER),
    ).toThrow(ForbiddenError);
  });

  it('allows newly registered pending providers (holding only PET_OWNER) on PROVIDER_SELF_OR_PENDING', () => {
    const pendingCtx = makeCtx({
      groups: ['PET_OWNER'],
      providerId: 'PROV_PENDING',
      tenantId: 'TEN_1',
      providerStatus: 'PENDING_APPROVAL',
    });

    expect(shouldResolveProvider(POLICIES.PROVIDER_SELF_OR_PENDING)).toBe(true);
    expect(() =>
      evaluatePolicy(pendingCtx, POLICIES.PROVIDER_SELF_OR_PENDING),
    ).not.toThrow();
  });

  it('rejects provider without a profile record as 403 PROVIDER_PROFILE_REQUIRED', () => {
    const vetNoProfile = makeCtx({ groups: ['PET_OWNER', 'VET'] });

    try {
      evaluateProviderPolicy(vetNoProfile, POLICIES.APPROVED_PROVIDER);
      expect.fail('Expected PROVIDER_PROFILE_REQUIRED error');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
      expect((err as AppError).code).toBe('PROVIDER_PROFILE_REQUIRED');
    }
  });

  it('rejects SUSPENDED or PENDING_APPROVAL provider on APPROVED_PROVIDER as 403 PROVIDER_NOT_APPROVED', () => {
    const suspendedVet = makeCtx({
      groups: ['PET_OWNER', 'VET'],
      providerId: 'PROV_1',
      tenantId: 'TEN_1',
      providerStatus: 'SUSPENDED',
    });

    try {
      evaluatePolicy(suspendedVet, POLICIES.APPROVED_PROVIDER);
      expect.fail('Expected PROVIDER_NOT_APPROVED error');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
      expect((err as AppError).code).toBe('PROVIDER_NOT_APPROVED');
    }
  });

  it('rejects a GROOMER role paired with an approved VET profile', () => {
    const mismatched = makeCtx({
      groups: ['PET_OWNER', 'GROOMER'],
      providerId: 'PROV_1',
      tenantId: 'TEN_1',
      providerType: 'VET',
      providerStatus: 'APPROVED',
    });

    expect(() =>
      evaluatePolicy(mismatched, POLICIES.APPROVED_PROVIDER),
    ).toThrow('Provider role does not match profile type');
  });

  it('allows an APPROVED VET on APPROVED_PROVIDER routes', () => {
    const approvedVet = makeCtx({
      groups: ['PET_OWNER', 'VET'],
      providerId: 'PROV_1',
      tenantId: 'TEN_1',
      providerType: 'VET',
      providerStatus: 'APPROVED',
    });

    expect(shouldResolveProvider(POLICIES.APPROVED_PROVIDER)).toBe(true);
    expect(() =>
      evaluatePolicy(approvedVet, POLICIES.APPROVED_PROVIDER),
    ).not.toThrow();
  });
});