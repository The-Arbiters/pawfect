import type { Role } from '../../../shared/auth';
import { AppError, ForbiddenError } from '../../../shared/errors';
import type { RequestContext } from '../types';

export const PROVIDER_ROLES: readonly Role[] = [
  'VET',
  'GROOMER',
  'SITTER',
  'TRAINER',
] as const;

export interface RoutePolicy {
  /** If true, skips JWT, role, and provider checks (e.g., public discovery). */
  public?: boolean;
  /** Caller must hold at least one of these Cognito groups. */
  allowedRoles?: readonly Role[];
  /** Look up the caller's ProviderRecord server-side via GSI-ByUser. */
  resolveProvider?: boolean;
  /** Require that the server-side lookup found a ProviderRecord for this user. */
  requireProviderProfile?: boolean;
  /** Require that the resolved ProviderRecord has status === 'APPROVED'. */
  requireApprovedProvider?: boolean;
}

/**
 * Standard reusable route policies for Phases 5–9.
 * Routes that operate strictly on a provider's own workspace (e.g., /v1/provider/me/*)
 * use APPROVED_PROVIDER so even an Admin without a providerId cannot pass undefined keys.
 */
export const POLICIES = {
  PUBLIC: {
    public: true,
  },
  ANY_AUTHENTICATED: {},
  PET_OWNER: {
    allowedRoles: ['PET_OWNER', 'ADMIN'],
  },
  /** Allows newly signed-up providers (who only hold PET_OWNER until approved) to check /v1/provider/me. */
  PROVIDER_SELF_OR_PENDING: {
    allowedRoles: ['PET_OWNER', ...PROVIDER_ROLES, 'ADMIN'],
    resolveProvider: true,
  },
  /** Requires an APPROVED provider profile resolved server-side via GSI-ByUser. */
  APPROVED_PROVIDER: {
    allowedRoles: [...PROVIDER_ROLES],
    resolveProvider: true,
    requireProviderProfile: true,
    requireApprovedProvider: true,
  },
  /** For routes where an owner, a provider (for their tenant), or an admin may access scoped records. */
  AUTHENTICATED_WITH_OPTIONAL_PROVIDER: {
    allowedRoles: ['PET_OWNER', ...PROVIDER_ROLES, 'ADMIN'],
    resolveProvider: true,
  },
  ADMIN_ONLY: {
    allowedRoles: ['ADMIN'],
  },
} as const satisfies Record<string, RoutePolicy>;

export function shouldResolveProvider(policy: RoutePolicy): boolean {
  return Boolean(
    !policy.public &&
      (policy.resolveProvider ||
        policy.requireProviderProfile ||
        policy.requireApprovedProvider),
  );
}

/**
 * Stage 1 (pre-DB): Validates Cognito group presence and allowedRoles before hitting DynamoDB.
 */
export function evaluateRolePolicy(
  ctx: Pick<RequestContext, 'groups'>,
  policy: RoutePolicy,
): void {
  if (policy.public) {
    return;
  }

  // Guardrail for confirmed users whose post-confirmation trigger failed to assign a group
  if (ctx.groups.length === 0) {
    throw new AppError(
      403,
      'ROLE_NOT_ASSIGNED',
      'Your account does not have an assigned role. Please contact support.',
    );
  }

  if (policy.allowedRoles && policy.allowedRoles.length > 0) {
    const hasAllowedRole = ctx.groups.some((group) =>
      policy.allowedRoles!.includes(group),
    );
    if (!hasAllowedRole) {
      throw new ForbiddenError('You do not have the required role for this action');
    }
  }
}

/**
 * Stage 2 (post-DB): Validates server-resolved provider profile & approval status.
 */
export function evaluateProviderPolicy(
  ctx: Pick<
    RequestContext,
    'groups' | 'providerId' | 'providerStatus' | 'providerType'
  >,
  policy: RoutePolicy,
): void {
  if (policy.public) {
    return;
  }

  if (
    (policy.requireProviderProfile || policy.requireApprovedProvider) &&
    !ctx.providerId
  ) {
    throw new AppError(
      403,
      'PROVIDER_PROFILE_REQUIRED',
      'A service provider profile is required to perform this action',
    );
  }

  if (policy.requireApprovedProvider && ctx.providerStatus !== 'APPROVED') {
    throw new AppError(
      403,
      'PROVIDER_NOT_APPROVED',
      'Your service provider account must be approved to perform this action',
      { status: ctx.providerStatus ?? null },
    );
  }

  if (
    policy.requireApprovedProvider &&
    ctx.providerType &&
    !ctx.groups.includes(ctx.providerType)
  ) {
    throw new ForbiddenError('Provider role does not match profile type');
  }
}

/**
 * Runs both Stage 1 (roles) and Stage 2 (provider status) in sequence.
 */
export function evaluatePolicy(ctx: RequestContext, policy: RoutePolicy): void {
  evaluateRolePolicy(ctx, policy);
  evaluateProviderPolicy(ctx, policy);
}

/**
 * Record-level tenant authorization check:
 * Grants access to a tenant's resources ONLY if the caller has a server-resolved
 * tenantId matching the target AND their provider profile is APPROVED.
 */
export function hasApprovedTenantAccess(
  ctx: RequestContext,
  tenantId: string,
): boolean {
  return (
    ctx.providerStatus === 'APPROVED' &&
    Boolean(ctx.tenantId) &&
    ctx.tenantId === tenantId
  );
}