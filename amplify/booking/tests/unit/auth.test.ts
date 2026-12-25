import { describe, expect, it } from 'vitest';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { getAuthContext, parseGroups, requireGroups } from '../../../shared/auth';
import { ForbiddenError, UnauthorizedError } from '../../../shared/errors';

function makeEvent(claims?: Record<string, unknown>): APIGatewayProxyEventV2WithJWTAuthorizer {
  return {
    requestContext: claims
      ? { authorizer: { jwt: { claims, scopes: [] } } }
      : {},
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
}

describe('shared/auth', () => {
  it('parses all 7 Cognito roles from arrays and HTTP API v2 bracketed strings', () => {
    expect(parseGroups(['PET_OWNER', 'VET'])).toEqual(['PET_OWNER', 'VET']);
    expect(parseGroups('[PET_OWNER SITTER TRAINER]')).toEqual(['PET_OWNER', 'SITTER', 'TRAINER']);
    expect(parseGroups('[MERCHANT, ADMIN]')).toEqual(['MERCHANT', 'ADMIN']);
    expect(parseGroups(undefined)).toEqual([]);
  });

  it('extracts userId, email, and groups from verified JWT claims', () => {
    const auth = getAuthContext(
      makeEvent({
        sub: 'user-123',
        email: 'vet@pawfect.lk',
        'cognito:groups': '[PET_OWNER VET]',
      }),
    );

    expect(auth).toEqual({
      userId: 'user-123',
      email: 'vet@pawfect.lk',
      groups: ['PET_OWNER', 'VET'],
    });
  });

  it('throws UnauthorizedError when sub claim is missing', () => {
    expect(() => getAuthContext(makeEvent({}))).toThrow(UnauthorizedError);
    expect(() => getAuthContext(makeEvent(undefined))).toThrow(UnauthorizedError);
  });

  it('enforces allowed roles with requireGroups', () => {
    const petOwner = { userId: 'u1', groups: ['PET_OWNER' as const] };
    const sitter = { userId: 'u2', groups: ['PET_OWNER' as const, 'SITTER' as const] };

    expect(() => requireGroups(sitter, ['VET', 'GROOMER', 'SITTER', 'TRAINER'])).not.toThrow();
    expect(() => requireGroups(petOwner, ['VET', 'GROOMER', 'SITTER', 'TRAINER'])).toThrow(ForbiddenError);
  });
});