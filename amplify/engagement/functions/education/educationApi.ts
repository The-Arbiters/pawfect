/**
 * Education Hub HTTP API wiring (CDK definition only).
 *
 * Two pieces:
 * - createEducationSandboxApi: a TEMPORARY, Education-only HTTP API with a
 *   Cognito JWT authorizer, used only in `ampx sandbox` so Member 4 can test
 *   end to end. It is never created in branch or standalone deployments, so
 *   it never competes with the team's shared API.
 * - addEducationRoutes: attaches the Education routes to ANY HTTP API (the
 *   sandbox API now, the team's shared API later). Routes, integrations and
 *   Lambda permissions are created under the scope it is given (the
 *   Education stack), so Education depends on the API and never the reverse.
 */
import { Duration } from 'aws-cdk-lib';
import {
  CorsHttpMethod,
  HttpApi,
  HttpMethod,
  HttpNoneAuthorizer,
  HttpRoute,
  HttpRouteKey,
  type IHttpApi,
  type IHttpRouteAuthorizer,
} from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import type { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito';
import type { IFunction } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';
import {
  EDUCATION_ROUTES,
  PROPOSED_EXTENSION_ROUTES,
  PUBLIC_ROUTES,
  type EducationRouteKey,
} from './lib/educationHandlers';

// ─── Constants ────────────────────────────────────────────────────────────────

export const EDUCATION_SANDBOX_API_ID = 'EducationSandboxApi';
export const EDUCATION_SANDBOX_API_NAME = 'pawfect-education-sandbox';
export const EDUCATION_SANDBOX_AUTHORIZER_ID = 'EducationSandboxAuthorizer';

/** Local Next.js dev server. Production origins belong to the shared API. */
export const EDUCATION_SANDBOX_CORS_ORIGINS: readonly string[] = ['http://localhost:3000'];

// ─── Types ────────────────────────────────────────────────────────────────────

export interface EducationSandboxApiOptions {
  userPool: IUserPool;
  /** The EXISTING app client. Always passed so no new client is created. */
  userPoolClient: IUserPoolClient;
  corsAllowOrigins?: readonly string[];
}

export interface EducationSandboxApi {
  httpApi: HttpApi;
  authorizer: HttpUserPoolAuthorizer;
}

export interface EducationRoutesOptions {
  publicFunction: IFunction;
  adminFunction: IFunction;
  /** JWT authorizer for the admin routes (the SYSTEM_ADMIN check is in the Lambda). */
  authorizer: IHttpRouteAuthorizer;
  /**
   * Register the three proposed extension routes (GET /admin/education,
   * archive, republish). They need team approval before shared integration,
   * so the default is false.
   */
  includeProposedRoutes?: boolean;
}

// ─── Sandbox API ──────────────────────────────────────────────────────────────

export function createEducationSandboxApi(
  scope: Construct,
  options: EducationSandboxApiOptions,
): EducationSandboxApi {
  const httpApi = new HttpApi(scope, EDUCATION_SANDBOX_API_ID, {
    apiName: EDUCATION_SANDBOX_API_NAME,
    description: 'Temporary Education Hub API for sandbox testing only. Replaced by the shared API at integration.',
    corsPreflight: {
      allowOrigins: [...(options.corsAllowOrigins ?? EDUCATION_SANDBOX_CORS_ORIGINS)],
      allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.PUT, CorsHttpMethod.OPTIONS],
      allowHeaders: ['authorization', 'content-type'],
      maxAge: Duration.hours(1),
    },
  });

  // userPoolClients is ALWAYS given: without it the construct would create a
  // new app client inside the user pool. Issuer, audience and token source
  // (the Authorization header) are derived from the pool and client.
  const authorizer = new HttpUserPoolAuthorizer(EDUCATION_SANDBOX_AUTHORIZER_ID, options.userPool, {
    userPoolClients: [options.userPoolClient],
  });

  return { httpApi, authorizer };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * Creates one HttpRoute per Education operation under `scope`, pointing at
 * `httpApi`. Public routes are explicitly unauthenticated (even if the API
 * has a default authorizer); admin routes use `authorizer`.
 */
export function addEducationRoutes(
  scope: Construct,
  httpApi: IHttpApi,
  options: EducationRoutesOptions,
): HttpRoute[] {
  const container = new Construct(scope, 'EducationRoutes');
  // An integration object can only be used with one API, so they are created here, per API.
  const publicIntegration = new HttpLambdaIntegration('EducationPublicIntegration', options.publicFunction);
  const adminIntegration = new HttpLambdaIntegration('EducationAdminIntegration', options.adminFunction);
  const includeProposed = options.includeProposedRoutes ?? false;

  const routes: HttpRoute[] = [];
  for (const [name, routeKey] of Object.entries(EDUCATION_ROUTES) as Array<[string, EducationRouteKey]>) {
    if (!includeProposed && PROPOSED_EXTENSION_ROUTES.includes(routeKey)) continue;

    const isPublic = PUBLIC_ROUTES.includes(routeKey);
    const { method, path } = parseRouteKey(routeKey);
    routes.push(
      new HttpRoute(container, name, {
        httpApi,
        routeKey: HttpRouteKey.with(path, method),
        integration: isPublic ? publicIntegration : adminIntegration,
        authorizer: isPublic ? new HttpNoneAuthorizer() : options.authorizer,
      }),
    );
  }
  return routes;
}

/** Splits "PUT /education/{contentId}" into HttpMethod.PUT and the path. */
export function parseRouteKey(routeKey: string): { method: HttpMethod; path: string } {
  const [methodText, path, ...rest] = routeKey.split(' ');
  const method = (HttpMethod as Record<string, string>)[methodText];
  if (method === undefined || path === undefined || !path.startsWith('/') || rest.length > 0) {
    throw new Error(`Invalid route key: ${routeKey}`);
  }
  return { method: method as HttpMethod, path };
}
