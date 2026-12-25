import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { ForbiddenError, UnauthorizedError } from './errors';

export const ALL_ROLES = [
  'PET_OWNER',
  'VET',
  'GROOMER',
  'SITTER',
  'TRAINER',
  'MERCHANT',
  'ADMIN',
] as const;

export type Role = (typeof ALL_ROLES)[number];

const VALID_ROLES = new Set<string>(ALL_ROLES);

export interface AuthContext {
  userId: string;
  email?: string;
  groups: Role[];
}

export function parseGroups(raw: unknown): Role[] {
  let tokens: string[] = [];

  if (Array.isArray(raw)) {
    tokens = raw.map((item) => String(item).trim());
  } else if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/^\[/, '').replace(/\]$/, '').trim();
    if (cleaned.length > 0) {
      tokens = cleaned.split(/[\s,]+/).map((item) => item.trim());
    }
  }

  return tokens.filter((token): token is Role => VALID_ROLES.has(token));
}

export function getAuthContext(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): AuthContext {
  const claims = event.requestContext?.authorizer?.jwt?.claims;
  const sub = claims?.sub;

  if (typeof sub !== 'string' || sub.trim().length === 0) {
    throw new UnauthorizedError('Missing authenticated user subject');
  }

  const email = typeof claims?.email === 'string' ? claims.email : undefined;
  const groups = parseGroups(claims?.['cognito:groups']);

  return {
    userId: sub,
    email,
    groups,
  };
}

export function requireGroups(
  auth: AuthContext,
  allowedRoles: readonly Role[],
): void {
  const hasPermission = auth.groups.some((group) => allowedRoles.includes(group));
  if (!hasPermission) {
    throw new ForbiddenError('You do not have the required role for this action');
  }
}