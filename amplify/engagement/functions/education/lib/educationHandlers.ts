/**
 * Education Hub: Lambda handler logic and dependency wiring (Member 4).
 *
 * Two handlers share this module:
 * - the PUBLIC handler serves read-only routes and needs no sign-in;
 * - the ADMIN handler serves management routes and requires the ADMIN role.
 * Keeping them as separate Lambdas lets the public one have read-only table
 * access.
 *
 * Handlers translate HTTP into calls on the existing EducationService and
 * translate its results back into HTTP. They add no business rules, and
 * sorting, filtering and validation all stay in the service.
 *
 * Everything is injected (service, logger, environment, document client), so
 * the logic is unit-tested without AWS. The Lambda entry files
 * (publicHandler.ts, adminHandler.ts) only create the real dependencies.
 */
import { randomUUID } from 'node:crypto';
import { getAdminIdentity } from './educationAdminIdentity';
import {
  errorResponse,
  jsonResponse,
  mapServiceError,
  parseJsonBody,
  type HttpApiEvent,
  type HttpApiResponse,
} from './educationHttp';
import {
  DynamoEducationRepository,
  MalformedEducationRecordError,
  type EducationDocumentClient,
} from './dynamoEducationRepository';
import {
  createEducationService,
  type EducationService,
  type ServiceResult,
} from './educationService';

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * Route keys exactly as API Gateway reports them in event.routeKey.
 * educationApi.ts registers the same strings, so keep this the single source.
 * All paths use the shared API's /v1 prefix.
 */
export const EDUCATION_ROUTES = {
  // Official Blueprint v2 operations.
  LIST_PUBLISHED: 'GET /v1/education',
  GET_PUBLISHED: 'GET /v1/education/{contentId}',
  CREATE: 'POST /v1/education',
  UPDATE: 'PUT /v1/education/{contentId}',
  // PROPOSED EXTENSIONS: not in Blueprint v2. Attached to the shared HTTP
  // API, but team approval is still pending.
  LIST_ALL: 'GET /v1/admin/education',
  ARCHIVE: 'POST /v1/education/{contentId}/archive',
  REPUBLISH: 'POST /v1/education/{contentId}/republish',
} as const;

export type EducationRouteKey = (typeof EDUCATION_ROUTES)[keyof typeof EDUCATION_ROUTES];

/** The three routes that still need team approval (see EDUCATION_ROUTES). */
export const PROPOSED_EXTENSION_ROUTES: readonly EducationRouteKey[] = [
  EDUCATION_ROUTES.LIST_ALL,
  EDUCATION_ROUTES.ARCHIVE,
  EDUCATION_ROUTES.REPUBLISH,
];

export const PUBLIC_ROUTES: readonly EducationRouteKey[] = [
  EDUCATION_ROUTES.LIST_PUBLISHED,
  EDUCATION_ROUTES.GET_PUBLISHED,
];

export const ADMIN_ROUTES: readonly EducationRouteKey[] = [
  EDUCATION_ROUTES.CREATE,
  EDUCATION_ROUTES.UPDATE,
  EDUCATION_ROUTES.LIST_ALL,
  EDUCATION_ROUTES.ARCHIVE,
  EDUCATION_ROUTES.REPUBLISH,
];

// ─── Configuration ────────────────────────────────────────────────────────────

/** Table name, set by educationFunctions.ts from the CDK table. Required by both Lambdas. */
export const EDUCATION_TABLE_NAME_ENV = 'EDUCATION_TABLE_NAME';

/**
 * Name of the JWT claim that carries the user's role (for example
 * `cognito:groups` or `custom:role`). Admin Lambda only. Currently set to
 * TEMPORARY_ADMIN_ROLE_CLAIM (educationBackend.ts) until the team approves the
 * final role and claim.
 */
export const EDUCATION_ADMIN_ROLE_CLAIM_ENV = 'EDUCATION_ADMIN_ROLE_CLAIM';

/** Longer IDs are treated as not found, so they never reach DynamoDB. */
export const MAX_CONTENT_ID_LENGTH = 256;

// ─── Types ────────────────────────────────────────────────────────────────────

export type Logger = Pick<Console, 'error'>;

export type HttpApiHandler = (event: HttpApiEvent) => Promise<HttpApiResponse>;

export interface PublicHandlerDependencies {
  service: EducationService;
  logger?: Logger;
}

export interface AdminHandlerDependencies {
  service: EducationService;
  /** Name of the JWT claim holding the role; see EDUCATION_ADMIN_ROLE_CLAIM_ENV. */
  roleClaimName: string;
  logger?: Logger;
}

export interface ServiceOverrides {
  generateId?: () => string;
  now?: () => string;
}

// ─── Public handler ───────────────────────────────────────────────────────────

/** GET /v1/education and GET /v1/education/{contentId}. No authentication. */
export function createPublicHandler(deps: PublicHandlerDependencies): HttpApiHandler {
  const { service, logger = console } = deps;

  return (event) =>
    handleSafely(event, logger, async () => {
      switch (event.routeKey) {
        case EDUCATION_ROUTES.LIST_PUBLISHED: {
          const query = event.queryStringParameters ?? {};
          // The service validates the category and applies the search.
          const result = await service.listPublished({ category: query.category, q: query.q });
          return toResponse(result, 200, (list) => list);
        }

        case EDUCATION_ROUTES.GET_PUBLISHED: {
          const contentId = readContentId(event);
          if (contentId === undefined) return errorResponse(404, 'NOT_FOUND');
          const result = await service.getPublished(contentId);
          return toResponse(result, 200, (article) => ({ article }));
        }

        default:
          return errorResponse(404, 'ROUTE_NOT_FOUND');
      }
    });
}

// ─── Admin handler ────────────────────────────────────────────────────────────

/**
 * Article management. Every route requires a verified identity with the
 * ADMIN role (temporary, see EDUCATION_ADMIN_ROLE). Order: route match → identity (401/403) → path → body →
 * service, so an unauthorized caller never reaches parsing or the database.
 * The admin ID always comes from the verified `sub` claim, never from input.
 */
export function createAdminHandler(deps: AdminHandlerDependencies): HttpApiHandler {
  const { service, roleClaimName, logger = console } = deps;
  if (typeof roleClaimName !== 'string' || roleClaimName.trim().length === 0) {
    throw new Error('roleClaimName is required');
  }

  return (event) =>
    handleSafely(event, logger, async () => {
      if (!(ADMIN_ROUTES as readonly string[]).includes(event.routeKey)) {
        return errorResponse(404, 'ROUTE_NOT_FOUND');
      }

      const identity = getAdminIdentity(event, roleClaimName);
      if (!identity.ok) return identity.response;
      const { adminId } = identity;

      switch (event.routeKey) {
        case EDUCATION_ROUTES.CREATE: {
          const body = parseJsonBody(event);
          if (!body.ok) return body.response;
          const result = await service.create(body.value, adminId);
          return toResponse(result, 201, (article) => ({ article }));
        }

        case EDUCATION_ROUTES.UPDATE: {
          const contentId = readContentId(event);
          if (contentId === undefined) return errorResponse(404, 'NOT_FOUND');
          const body = parseJsonBody(event);
          if (!body.ok) return body.response;
          const result = await service.update(contentId, body.value, adminId);
          return toResponse(result, 200, (article) => ({ article }));
        }

        // Proposed extension: team approval pending.
        case EDUCATION_ROUTES.LIST_ALL: {
          // The service already returns the articles newest first.
          const result = await service.listAll();
          return toResponse(result, 200, (articles) => ({ articles }));
        }

        // Proposed extension: team approval pending. Body ignored.
        case EDUCATION_ROUTES.ARCHIVE: {
          const contentId = readContentId(event);
          if (contentId === undefined) return errorResponse(404, 'NOT_FOUND');
          const result = await service.archive(contentId, adminId);
          return toResponse(result, 200, (article) => ({ article }));
        }

        // Proposed extension: team approval pending. Body ignored.
        case EDUCATION_ROUTES.REPUBLISH: {
          const contentId = readContentId(event);
          if (contentId === undefined) return errorResponse(404, 'NOT_FOUND');
          const result = await service.republish(contentId, adminId);
          return toResponse(result, 200, (article) => ({ article }));
        }

        default:
          return errorResponse(404, 'ROUTE_NOT_FOUND');
      }
    });
}

// ─── Dependency wiring ────────────────────────────────────────────────────────

/**
 * Builds the real service: DynamoDB repository on the configured table,
 * random UUIDs and the current time. Throws if the table name is missing.
 */
export function createEducationServiceFromEnvironment(
  env: Record<string, string | undefined>,
  client: EducationDocumentClient,
  overrides: ServiceOverrides = {},
): EducationService {
  const tableName = readRequiredEnv(env, EDUCATION_TABLE_NAME_ENV);
  const repository = new DynamoEducationRepository({ client, tableName });
  return createEducationService({
    repository,
    generateId: overrides.generateId ?? (() => randomUUID()),
    now: overrides.now ?? (() => new Date().toISOString()),
  });
}

/** A trimmed, non-blank environment value, or a clear error naming the variable. */
export function readRequiredEnv(env: Record<string, string | undefined>, name: string): string {
  const value = env[name];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Environment variable ${name} is required.`);
  }
  return value.trim();
}

// ─── Private helpers ──────────────────────────────────────────────────────────

/** Path contentId, or undefined if missing, blank or too long. */
function readContentId(event: HttpApiEvent): string | undefined {
  const value = event.pathParameters?.contentId;
  if (typeof value !== 'string') return undefined;
  if (value.trim().length === 0 || value.length > MAX_CONTENT_ID_LENGTH) return undefined;
  return value;
}

function toResponse<T>(
  result: ServiceResult<T>,
  successStatus: number,
  toBody: (value: T) => unknown,
): HttpApiResponse {
  return result.ok ? jsonResponse(successStatus, toBody(result.value)) : mapServiceError(result.error);
}

/**
 * Runs a route and turns any thrown error into a generic 500. The log holds
 * only safe identifiers (route, request ID, error name, contentId, field
 * name), never article text, request bodies, tokens or claims.
 */
async function handleSafely(
  event: HttpApiEvent,
  logger: Logger,
  run: () => Promise<HttpApiResponse>,
): Promise<HttpApiResponse> {
  try {
    return await run();
  } catch (error) {
    const details: Record<string, string | undefined> = {
      route: event.routeKey,
      requestId: event.requestContext?.requestId,
      errorName: error instanceof Error ? error.name : typeof error,
      contentId: readContentId(event),
    };
    if (error instanceof MalformedEducationRecordError) {
      details.contentId = error.contentId;
      details.field = error.field;
    }
    logger.error('Education request failed', details);
    return errorResponse(500, 'INTERNAL_ERROR');
  }
}
