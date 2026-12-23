/**
 * Unit tests for the Education Hub administrator identity check.
 * Events are plain objects shaped like API Gateway HTTP API events after the
 * JWT authorizer ran. No AWS, no tokens are verified here.
 */
import { describe, expect, it } from 'vitest';
import type { HttpApiEvent } from '../../lib/educationHttp';
import {
  SYSTEM_ADMIN_ROLE,
  getAdminIdentity,
  readRoleTokens,
} from '../../lib/educationAdminIdentity';

const GROUP_CLAIM = 'cognito:groups';
const ATTRIBUTE_CLAIM = 'custom:role';

function eventWithClaims(claims: Record<string, unknown> | undefined): Pick<HttpApiEvent, 'requestContext'> {
  return { requestContext: { authorizer: { jwt: { claims } } } };
}

function expectStatus(result: ReturnType<typeof getAdminIdentity>, status: number, code: string) {
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.response.statusCode).toBe(status);
    expect(JSON.parse(result.response.body).error.code).toBe(code);
  }
}

describe('SYSTEM_ADMIN_ROLE', () => {
  it('is "SYSTEM_ADMIN"', () => {
    expect(SYSTEM_ADMIN_ROLE).toBe('SYSTEM_ADMIN');
  });
});

describe('getAdminIdentity: configuration', () => {
  it.each(['', '   '])('throws when the role claim name is blank (%j)', (name) => {
    expect(() => getAdminIdentity(eventWithClaims({ sub: 'u1' }), name)).toThrow('roleClaimName is required');
  });
});

describe('getAdminIdentity: 401 UNAUTHORIZED', () => {
  it('when there is no requestContext', () => {
    expectStatus(getAdminIdentity({}, GROUP_CLAIM), 401, 'UNAUTHORIZED');
  });

  it('when there is no authorizer', () => {
    expectStatus(getAdminIdentity({ requestContext: {} }, GROUP_CLAIM), 401, 'UNAUTHORIZED');
  });

  it('when there are no JWT claims', () => {
    expectStatus(getAdminIdentity({ requestContext: { authorizer: {} } }, GROUP_CLAIM), 401, 'UNAUTHORIZED');
    expectStatus(getAdminIdentity(eventWithClaims(undefined), GROUP_CLAIM), 401, 'UNAUTHORIZED');
  });

  it.each([
    ['missing', { [GROUP_CLAIM]: ['SYSTEM_ADMIN'] }],
    ['blank', { sub: '  ', [GROUP_CLAIM]: ['SYSTEM_ADMIN'] }],
    ['not a string', { sub: 123, [GROUP_CLAIM]: ['SYSTEM_ADMIN'] }],
  ])('when sub is %s, even with the admin role', (_label, claims) => {
    expectStatus(getAdminIdentity(eventWithClaims(claims), GROUP_CLAIM), 401, 'UNAUTHORIZED');
  });
});

describe('getAdminIdentity: 403 FORBIDDEN', () => {
  it('when the role claim is missing', () => {
    expectStatus(getAdminIdentity(eventWithClaims({ sub: 'u1' }), GROUP_CLAIM), 403, 'FORBIDDEN');
  });

  it('when the user has another role', () => {
    const claims = { sub: 'u1', [GROUP_CLAIM]: ['PET_OWNER'] };
    expectStatus(getAdminIdentity(eventWithClaims(claims), GROUP_CLAIM), 403, 'FORBIDDEN');
  });

  it.each(['SYSTEM_ADMINISTRATOR', 'system_admin', 'ADMIN', 'XSYSTEM_ADMIN', '[SYSTEM_ADMINS]'])(
    'for the look-alike value %j (exact match only)',
    (value) => {
      const claims = { sub: 'u1', [ATTRIBUTE_CLAIM]: value };
      expectStatus(getAdminIdentity(eventWithClaims(claims), ATTRIBUTE_CLAIM), 403, 'FORBIDDEN');
    },
  );

  it('when SYSTEM_ADMIN is in a different claim than the configured one', () => {
    const claims = { sub: 'u1', [ATTRIBUTE_CLAIM]: 'SYSTEM_ADMIN' };
    expectStatus(getAdminIdentity(eventWithClaims(claims), GROUP_CLAIM), 403, 'FORBIDDEN');
  });

  it('when the role claim is a number, boolean or object', () => {
    for (const value of [1, true, { role: 'SYSTEM_ADMIN' }]) {
      const claims = { sub: 'u1', [GROUP_CLAIM]: value };
      expectStatus(getAdminIdentity(eventWithClaims(claims), GROUP_CLAIM), 403, 'FORBIDDEN');
    }
  });
});

describe('getAdminIdentity: allowed', () => {
  it.each([
    ['an array', ['PET_OWNER', 'SYSTEM_ADMIN']],
    ['a JSON-array string', '["PET_OWNER","SYSTEM_ADMIN"]'],
    ['the HTTP API flattened form', '[SYSTEM_ADMIN PET_OWNER]'],
    ['comma-separated text', 'PET_OWNER,SYSTEM_ADMIN'],
    ['a single value', 'SYSTEM_ADMIN'],
  ])('accepts SYSTEM_ADMIN given as %s, for both claim names', (_label, value) => {
    for (const claimName of [GROUP_CLAIM, ATTRIBUTE_CLAIM]) {
      const result = getAdminIdentity(eventWithClaims({ sub: 'admin-1', [claimName]: value }), claimName);
      expect(result).toEqual({ ok: true, adminId: 'admin-1' });
    }
  });

  it('returns the trimmed sub as the admin ID', () => {
    const result = getAdminIdentity(
      eventWithClaims({ sub: '  admin-2  ', [GROUP_CLAIM]: ['SYSTEM_ADMIN'] }),
      GROUP_CLAIM,
    );
    expect(result).toEqual({ ok: true, adminId: 'admin-2' });
  });

  it('trims the configured claim name', () => {
    const result = getAdminIdentity(
      eventWithClaims({ sub: 'admin-3', [GROUP_CLAIM]: ['SYSTEM_ADMIN'] }),
      `  ${GROUP_CLAIM}  `,
    );
    expect(result).toEqual({ ok: true, adminId: 'admin-3' });
  });
});

describe('readRoleTokens', () => {
  it('reads arrays, ignoring non-strings and blanks', () => {
    expect(readRoleTokens([' A ', 7, '', 'B'])).toEqual(['A', 'B']);
  });

  it('reads JSON-array strings, flattened and separated text', () => {
    expect(readRoleTokens('["A","B"]')).toEqual(['A', 'B']);
    expect(readRoleTokens('[A B]')).toEqual(['A', 'B']);
    expect(readRoleTokens('A, B  C')).toEqual(['A', 'B', 'C']);
    expect(readRoleTokens('A')).toEqual(['A']);
  });

  it('returns an empty list for empty or unsupported values', () => {
    expect(readRoleTokens(undefined)).toEqual([]);
    expect(readRoleTokens('')).toEqual([]);
    expect(readRoleTokens('[]')).toEqual([]);
    expect(readRoleTokens(42)).toEqual([]);
    expect(readRoleTokens({})).toEqual([]);
  });
});
