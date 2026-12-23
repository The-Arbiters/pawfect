/**
 * Education Hub registration with the shared Amplify backend.
 *
 * amplify/backend.ts calls registerEducationBackend(backend) once. Everything
 * Education-specific (its stack, table, Lambda functions and routes) is
 * created here, so the shared entry point stays a one-line change.
 *
 * Three modes:
 * - SANDBOX (`ampx sandbox`, no sharedApi): a temporary Education-only HTTP
 *   API with a Cognito JWT authorizer on the EXISTING user pool and app
 *   client, all seven routes, the provisional sandbox role claim, and the API
 *   URL in amplify_outputs.json. For Member 4's independent testing only.
 * - SHARED (sharedApi given): routes are attached to the team's shared HTTP
 *   API and its authorizer. No API or authorizer is created here, and the
 *   admin role claim must be supplied explicitly. Proposed routes are off
 *   unless explicitly enabled.
 * - NONE (branch/standalone, no sharedApi): only the table and the two
 *   functions. No API, no authorizer, no role claim, no references to other
 *   stacks: nothing competes with the shared API.
 *
 * No explicit stack dependencies are ever added: every dependency comes from
 * a real reference (sandbox: Education → Auth; shared: Education → shared API).
 */
import type { BackendBase } from '@aws-amplify/backend';
import type { Stack } from 'aws-cdk-lib';
import type { HttpRoute, IHttpApi, IHttpRouteAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2';
import type { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito';
import type { Table } from 'aws-cdk-lib/aws-dynamodb';
import type { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import type { Construct } from 'constructs';
import { addEducationRoutes, createEducationSandboxApi } from './educationApi';
import { createEducationFunctions } from './educationFunctions';
import { createEducationTable } from './educationTable';

/**
 * Name of the Education nested stack. createStack throws if a name is used
 * twice, and renaming it after deployment replaces the table: keep it fixed.
 */
export const EDUCATION_STACK_NAME = 'EducationStack';

/**
 * CDK context key in which the Amplify deployer stores the deployment type
 * ('sandbox' | 'branch' | 'standalone'). Verified as
 * CDKContextKey.DEPLOYMENT_TYPE in @aws-amplify/platform-core, which is not a
 * declared dependency of this project, so the value is written here.
 */
export const AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY = 'amplify-backend-type';

/**
 * PROVISIONAL, SANDBOX TESTING ONLY. Lets Member 4 test admin routes with a
 * SYSTEM_ADMIN Cognito group created by hand in their own sandbox user pool.
 * It is NOT the final design: whether SYSTEM_ADMIN is a group or the
 * `custom:role` claim is open (Blueprint v2 conflict C6, auth owner), so it is
 * never applied outside sandbox deployments.
 */
export const SANDBOX_TEST_ADMIN_ROLE_CLAIM = 'cognito:groups';

/** Key under `custom` in amplify_outputs.json; namespaced to avoid clashes. */
export const EDUCATION_OUTPUT_KEY = 'education';

// ─── Types ────────────────────────────────────────────────────────────────────

/** What Education needs from the Amplify backend. The real defineBackend result fits. */
export type EducationBackendHost = Pick<BackendBase, 'createStack' | 'addOutput'> & {
  auth: { resources: { userPool: IUserPool; userPoolClient: IUserPoolClient } };
};

/** The team's shared HTTP API and the authorizer its protected routes use. */
export interface SharedEducationApi {
  httpApi: IHttpApi;
  authorizer: IHttpRouteAuthorizer;
}

export interface EducationBackendOptions {
  /** Attach routes to this API instead of creating one (shared mode). */
  sharedApi?: SharedEducationApi;
  /**
   * Name of the JWT claim that carries the role. REQUIRED in shared mode.
   * In sandbox mode it defaults to SANDBOX_TEST_ADMIN_ROLE_CLAIM.
   * Otherwise unset unless given.
   */
  adminRoleClaim?: string;
  /**
   * Register the three proposed extension routes. Shared mode: default false
   * (team approval needed). Sandbox mode: default true (testing).
   */
  includeProposedRoutes?: boolean;
}

export type EducationApiMode = 'sandbox' | 'shared' | 'none';

export interface EducationBackendResources {
  stack: Stack;
  table: Table;
  publicFunction: NodejsFunction;
  adminFunction: NodejsFunction;
  mode: EducationApiMode;
  /** The API the routes were attached to; undefined in "none" mode. */
  httpApi?: IHttpApi;
  routes: HttpRoute[];
}

// ─── Functions ────────────────────────────────────────────────────────────────

/**
 * True only when Amplify reports a sandbox deployment. Branch, standalone,
 * a missing value or anything unexpected gives false, so the safer
 * (protected) settings are the default.
 */
export function isSandboxDeployment(scope: Construct): boolean {
  return scope.node.tryGetContext(AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY) === 'sandbox';
}

/** Creates the Education stack and all its resources inside the Amplify backend. */
export function registerEducationBackend(
  backend: EducationBackendHost,
  options: EducationBackendOptions = {},
): EducationBackendResources {
  const { sharedApi } = options;
  if (sharedApi !== undefined && !isNonBlank(options.adminRoleClaim)) {
    throw new Error('adminRoleClaim is required when sharedApi is provided');
  }

  const stack = backend.createStack(EDUCATION_STACK_NAME);
  const isSandbox = isSandboxDeployment(stack);
  const table = createEducationTable(stack, { isSandbox });

  // ── Shared mode: attach to the team's API; create no API or authorizer.
  if (sharedApi !== undefined) {
    const functions = createEducationFunctions(stack, { table, isSandbox, adminRoleClaim: options.adminRoleClaim });
    const routes = addEducationRoutes(stack, sharedApi.httpApi, {
      ...functions,
      authorizer: sharedApi.authorizer,
      includeProposedRoutes: options.includeProposedRoutes ?? false,
    });
    return { stack, table, ...functions, mode: 'shared', httpApi: sharedApi.httpApi, routes };
  }

  // ── Sandbox mode: temporary Education-only API for independent testing.
  if (isSandbox) {
    const functions = createEducationFunctions(stack, {
      table,
      isSandbox,
      adminRoleClaim: options.adminRoleClaim ?? SANDBOX_TEST_ADMIN_ROLE_CLAIM,
    });
    const { userPool, userPoolClient } = backend.auth.resources;
    const { httpApi, authorizer } = createEducationSandboxApi(stack, { userPool, userPoolClient });
    const routes = addEducationRoutes(stack, httpApi, {
      ...functions,
      authorizer,
      includeProposedRoutes: options.includeProposedRoutes ?? true,
    });
    backend.addOutput({
      custom: { [EDUCATION_OUTPUT_KEY]: { apiUrl: httpApi.apiEndpoint, apiMode: 'sandbox' } },
    });
    return { stack, table, ...functions, mode: 'sandbox', httpApi, routes };
  }

  // ── No API: functions only. No role claim is assumed.
  const functions = createEducationFunctions(stack, { table, isSandbox, adminRoleClaim: options.adminRoleClaim });
  return { stack, table, ...functions, mode: 'none', routes: [] };
}

function isNonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
