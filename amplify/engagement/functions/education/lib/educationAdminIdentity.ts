/**
 * Education Hub: administrator identity check (Member 4).
 *
 * Reads ONLY the claims that the API Gateway JWT authorizer placed in
 * requestContext.authorizer.jwt.claims after verifying the token (signature,
 * expiry, issuer, audience — configured on the shared API). The request body,
 * headers, query and path are never consulted for identity.
 *
 * Which claim carries the role is NOT decided here: it may be a Cognito group
 * (`cognito:groups`) or a custom attribute (e.g. `custom:role`). The caller
 * passes the claim name, which the admin Lambda reads from configuration.
 * The required role value itself is fixed in code.
 */
import type { Role } from '../../../../shared/auth';
import { errorResponse, type HttpApiEvent, type HttpApiResponse } from './educationHttp';

/**
 * The only role allowed to manage Education Hub articles.
 *
 * TODO(team approval): 'ADMIN' is TEMPORARY. It matches the Cognito group the
 * shared backend defines today, but the Interim Report names the role
 * SYSTEM_ADMIN (8.1.1) and mentions a `custom:role` claim (6.2.1). The team
 * has not yet approved the final role name or claim.
 *
 * Typed with the shared Role (a type-only import, so nothing is added to the
 * Lambda): if the team renames the role there, this line stops compiling.
 */
export const EDUCATION_ADMIN_ROLE: Role = 'ADMIN';

export type AdminIdentityResult =
  | { ok: true; adminId: string }
  | { ok: false; response: HttpApiResponse };

/**
 * - 401 UNAUTHORIZED: no verified claims, or `sub` missing, blank or not a string.
 * - 403 FORBIDDEN: valid `sub`, but the role claim does not contain ADMIN.
 * - Otherwise: { ok: true, adminId } where adminId is the trimmed `sub`.
 *
 * Throws if roleClaimName is blank: that is a configuration error, and
 * failing loudly is safer than guessing.
 */
export function getAdminIdentity(
  event: Pick<HttpApiEvent, 'requestContext'>,
  roleClaimName: string,
): AdminIdentityResult {
  if (typeof roleClaimName !== 'string' || roleClaimName.trim().length === 0) {
    throw new Error('roleClaimName is required');
  }

  const claims = event.requestContext?.authorizer?.jwt?.claims;
  if (claims === undefined || claims === null || typeof claims !== 'object') {
    return { ok: false, response: errorResponse(401, 'UNAUTHORIZED') };
  }

  const sub = claims.sub;
  if (typeof sub !== 'string' || sub.trim().length === 0) {
    return { ok: false, response: errorResponse(401, 'UNAUTHORIZED') };
  }

  const roles = readRoleTokens(claims[roleClaimName.trim()]);
  if (!roles.includes(EDUCATION_ADMIN_ROLE)) {
    return { ok: false, response: errorResponse(403, 'FORBIDDEN') };
  }

  return { ok: true, adminId: sub.trim() };
}

/**
 * Turns a role claim value into a list of exact role names.
 *
 * Accepted shapes (the JWT authorizer may pass any of them):
 * - an array: ["ADMIN", "PET_OWNER"]
 * - a JSON-array string: '["ADMIN","PET_OWNER"]'
 * - HTTP API's flattened form: "[ADMIN PET_OWNER]"
 * - comma- or space-separated text: "PET_OWNER,ADMIN"
 * - a single value: "ADMIN"
 *
 * Anything else (number, boolean, object, missing) gives an empty list.
 * Comparison is later done with exact, case-sensitive matching.
 */
export function readRoleTokens(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }
  if (typeof value !== 'string') return [];

  const text = value.trim();
  if (text.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) return readRoleTokens(parsed);
    } catch {
      // Not JSON: fall through to the flattened "[A B]" form.
    }
  }

  const withoutBrackets = text.startsWith('[') && text.endsWith(']') ? text.slice(1, -1) : text;
  return withoutBrackets.split(/[\s,]+/).filter((token) => token.length > 0);
}
