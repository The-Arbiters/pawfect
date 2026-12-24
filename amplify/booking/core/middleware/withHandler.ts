import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { getAuthContext } from '../../../shared/auth';
import { ValidationError } from '../../../shared/errors';
import { errorResponse, json } from '../../../shared/http';
import {
  evaluateProviderPolicy,
  evaluateRolePolicy,
  shouldResolveProvider,
  type RoutePolicy,
} from '../auth/policies';
import { GSI, TABLE_ENV } from '../constants';
import { resolveRepoDeps, type RepoDeps } from '../db';
import type { ProviderRecord, RequestContext } from '../types';

/**
 * Minimal structural contract matching any Zod schema (compatible with both Zod v3 and v4).
 */
export interface SafeParseSchema<TOutput> {
  safeParse(
    input: unknown,
  ):
    | { success: true; data: TOutput }
    | {
        success: false;
        error: {
          issues: ReadonlyArray<{
            path: ReadonlyArray<PropertyKey>;
            message: string;
          }>;
        };
      };
}

export type ResolvedProviderSummary = Pick<
  ProviderRecord,
  'providerId' | 'tenantId' | 'providerType' | 'status'
>;

export type ProviderResolver = (
  userId: string,
) => Promise<ResolvedProviderSummary | null>;

export interface HandlerSchemas<TBody, TQuery, TParams> {
  body?: SafeParseSchema<TBody>;
  query?: SafeParseSchema<TQuery>;
  params?: SafeParseSchema<TParams>;
}

export interface WithHandlerOptions<TBody, TQuery, TParams> {
  policy: RoutePolicy;
  schemas?: HandlerSchemas<TBody, TQuery, TParams>;
  /** Injectable override for unit tests; defaults to server-side Providers GSI-ByUser lookup. */
  resolveProviderByUser?: ProviderResolver;
  /** Optional DynamoDB overrides when using the default provider resolver. */
  providerRepoDeps?: RepoDeps;
}

export interface HandlerInput<TBody, TQuery, TParams> {
  ctx: RequestContext;
  body: TBody;
  query: TQuery;
  params: TParams;
  event: APIGatewayProxyEventV2;
}

export interface HandlerResult {
  statusCode?: number;
  data: unknown;
  headers?: Record<string, string>;
}

/**
 * Default server-side provider lookup via Providers GSI-ByUser (zero table scans).
 */
async function defaultResolveProviderByUser(
  userId: string,
  deps?: RepoDeps,
): Promise<ResolvedProviderSummary | null> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const response = await docClient.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: GSI.PROVIDERS_BY_USER,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: {
        ':userId': userId,
      },
      Limit: 1,
    }),
  );

  const item = response.Items?.[0] as ProviderRecord | undefined;
  if (!item) {
    return null;
  }

  return {
    providerId: item.providerId,
    tenantId: item.tenantId,
    providerType: item.providerType,
    status: item.status,
  };
}

function parseJsonBody(event: APIGatewayProxyEventV2): unknown {
  if (event.body === undefined || event.body === null) {
    return undefined;
  }

  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;

  if (raw.trim().length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }
}

function validateInput<T>(
  schema: SafeParseSchema<T> | undefined,
  input: unknown,
  source: 'body' | 'query' | 'params',
): T {
  if (!schema) {
    return input as T;
  }

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    }));
    throw new ValidationError(`Invalid request ${source}`, { source, issues });
  }

  return parsed.data;
}

/**
 * Layer 2 Middleware: wraps every Lambda route with fail-closed auth, server-side
 * tenant/provider resolution, Zod input validation, and standardized HTTP responses.
 */
export function withHandler<
  TBody = unknown,
  TQuery = Record<string, string | undefined>,
  TParams = Record<string, string | undefined>,
>(
  options: WithHandlerOptions<TBody, TQuery, TParams>,
  handler: (
    input: HandlerInput<TBody, TQuery, TParams>,
  ) => Promise<HandlerResult> | HandlerResult,
): (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2> {
  return async (
    event: APIGatewayProxyEventV2,
  ): Promise<APIGatewayProxyStructuredResultV2> => {
    const requestId = event.requestContext?.requestId ?? 'unknown-request-id';

    try {
      // Checkpoint 1: Identity (skipped for explicitly public routes)
      let ctx: RequestContext;

      if (options.policy.public) {
        ctx = {
          requestId,
          userId: '',
          groups: [],
          isAdmin: false,
        };
      } else {
        const auth = getAuthContext(
          event as APIGatewayProxyEventV2WithJWTAuthorizer,
        );
        ctx = {
          requestId,
          userId: auth.userId,
          email: auth.email,
          groups: auth.groups,
          isAdmin: auth.groups.includes('ADMIN'),
        };

        // Checkpoint 2: Stage 1 role check (free, before hitting DynamoDB)
        evaluateRolePolicy(ctx, options.policy);

        // Checkpoint 3: Server-side provider/tenant lookup (never trusts client params)
        if (shouldResolveProvider(options.policy)) {
          const resolveProvider =
            options.resolveProviderByUser ??
            ((uid: string) =>
              defaultResolveProviderByUser(uid, options.providerRepoDeps));

          const provider = await resolveProvider(ctx.userId);
          if (provider) {
            ctx.providerId = provider.providerId;
            ctx.tenantId = provider.tenantId;
            ctx.providerType = provider.providerType;
            ctx.providerStatus = provider.status;
          }
        }

        // Stage 2 provider profile & APPROVED status check
        evaluateProviderPolicy(ctx, options.policy);
      }

      // Checkpoint 4: Parse & validate body, query, and path params
      const rawBody = options.schemas?.body ? parseJsonBody(event) : undefined;
      const body = validateInput(options.schemas?.body, rawBody, 'body');
      const query = validateInput(
        options.schemas?.query,
        event.queryStringParameters ?? {},
        'query',
      );
      const params = validateInput(
        options.schemas?.params,
        event.pathParameters ?? {},
        'params',
      );

      // Checkpoint 5: Run business handler & return standardized response
      const result = await handler({ ctx, body, query, params, event });
      const response = json(result.statusCode ?? 200, result.data);

      if (result.headers) {
        return {
          ...response,
          headers: {
            ...response.headers,
            ...result.headers,
          },
        };
      }

      return response;
    } catch (err) {
      return errorResponse(err, requestId);
    }
  };
}