/**
 * Unit tests for the Education Hub Amplify registration.
 *
 * The real defineBackend needs Amplify's deployment context, so these tests
 * pass a small fake backend: an in-memory CDK App whose context holds the
 * deployment type the way the Amplify deployer sets it, a test AuthStack with
 * a real user pool and ONE app client (standing in for Amplify auth), a
 * recording addOutput, and createStack. Bundling is skipped
 * (`aws:cdk:bundling-stacks: []`); real bundling is tested in
 * educationFunctions.test.ts. Nothing is deployed.
 *
 * Stack dependencies are only recorded when CDK resolves references during
 * synthesis, so every dependency test calls app.synth() first. Direct
 * dependencies come from `stack.dependencies`; transitive ones are found by
 * walking that graph.
 */
import { describe, expect, it } from 'vitest';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { HttpApi, HttpMethod, HttpRoute, HttpRouteKey } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { UserPool, type IUserPool, type IUserPoolClient } from 'aws-cdk-lib/aws-cognito';
import { Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import type { Backend } from '@aws-amplify/backend';
import type { auth } from '../../../../../auth/resource';
import type { data } from '../../../../../data/resource';
import {
  AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY,
  EDUCATION_OUTPUT_KEY,
  EDUCATION_STACK_NAME,
  SANDBOX_TEST_ADMIN_ROLE_CLAIM,
  isSandboxDeployment,
  registerEducationBackend,
  type EducationBackendHost,
  type EducationBackendOptions,
} from '../../educationBackend';
import { EDUCATION_ADMIN_ROLE_CLAIM_ENV, EDUCATION_ROUTES } from '../../lib/educationHandlers';

// Compile-time check only: the real result of defineBackend({ auth, data })
// must fit the parameter of registerEducationBackend. Nothing runs.
const realBackendFits: (
  backend: Backend<{ auth: typeof auth; data: typeof data }>,
) => EducationBackendHost = (backend) => backend;
void realBackendFits;

// ─── Test doubles ─────────────────────────────────────────────────────────────

/** In-memory stand-in for the Amplify backend. */
class FakeBackend implements EducationBackendHost {
  readonly createdStackNames: string[] = [];
  readonly outputs: unknown[] = [];
  readonly app: App;
  readonly authStack: Stack;
  readonly auth: { resources: { userPool: IUserPool; userPoolClient: IUserPoolClient } };

  constructor(deploymentType?: string) {
    const context: Record<string, unknown> = { 'aws:cdk:bundling-stacks': [] };
    if (deploymentType !== undefined) {
      context[AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY] = deploymentType;
    }
    this.app = new App({ context });
    this.authStack = new Stack(this.app, 'AuthStack');
    const userPool = new UserPool(this.authStack, 'UserPool');
    const userPoolClient = userPool.addClient('AppClient');
    this.auth = { resources: { userPool, userPoolClient } };
  }

  createStack = (name: string): Stack => {
    this.createdStackNames.push(name);
    return new Stack(this.app, name);
  };

  addOutput = (part: unknown): void => {
    this.outputs.push(part);
  };
}

/**
 * A stand-in for the team's future shared API, built only for these tests:
 * its own stack, HttpApi and a Cognito authorizer on the existing client.
 * With `attachAuthorizer`, a dummy route of its own uses the authorizer first
 * (as a real shared API would), so the authorizer is already bound.
 */
function buildSharedApi(backend: FakeBackend, attachAuthorizer: boolean) {
  const apiStack = new Stack(backend.app, 'SharedApiStack');
  const httpApi = new HttpApi(apiStack, 'SharedHttpApi');
  const authorizer = new HttpUserPoolAuthorizer('SharedAuthorizer', backend.auth.resources.userPool, {
    userPoolClients: [backend.auth.resources.userPoolClient],
  });
  if (attachAuthorizer) {
    const dummyFn = new LambdaFunction(apiStack, 'DummyFn', {
      runtime: Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: Code.fromInline('exports.handler = async () => ({ statusCode: 200 });'),
    });
    new HttpRoute(apiStack, 'DummyRoute', {
      httpApi,
      routeKey: HttpRouteKey.with('/dummy', HttpMethod.GET),
      integration: new HttpLambdaIntegration('DummyIntegration', dummyFn),
      authorizer,
    });
  }
  return { apiStack, httpApi, authorizer };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ids = (stacks: Stack[]) => stacks.map((s) => s.node.id).sort();

/** Direct dependencies: exactly what CDK recorded from real references. */
const direct = (stack: Stack) => ids(stack.dependencies);

/** Transitive dependencies: walk the dependency graph until nothing new appears. */
function transitive(stack: Stack): string[] {
  const seen = new Set<Stack>();
  const visit = (s: Stack) => {
    for (const d of s.dependencies) {
      if (!seen.has(d)) {
        seen.add(d);
        visit(d);
      }
    }
  };
  visit(stack);
  return ids([...seen]);
}

function register(deploymentType?: string, options?: EducationBackendOptions) {
  const backend = new FakeBackend(deploymentType);
  const resources = registerEducationBackend(backend, options);
  return { backend, resources };
}

/** Registers with a fake backend and returns the synthesized table resource. */
function registerAndSynthesize(deploymentType?: string) {
  const { backend, resources } = register(deploymentType);
  const template = Template.fromStack(resources.stack);
  const tables = template.findResources('AWS::DynamoDB::Table');
  expect(Object.keys(tables)).toHaveLength(1);
  const resource: any = Object.values(tables)[0];
  return { backend, resources, resource, template };
}

function adminEnvironment(template: Template): Record<string, unknown> {
  const functions = template.findResources('AWS::Lambda::Function') as Record<string, any>;
  const admin = Object.entries(functions).find(([id]) => id.startsWith('EducationAdminFunction'));
  expect(admin).toBeDefined();
  return admin![1].Properties.Environment.Variables;
}

function routeKeys(template: Template): string[] {
  return (Object.values(template.findResources('AWS::ApiGatewayV2::Route')) as any[])
    .map((route) => route.Properties.RouteKey)
    .sort();
}

function expectSandboxSettings(resource: { [key: string]: any }) {
  expect(resource.DeletionPolicy).toBe('Delete');
  expect(resource.UpdateReplacePolicy).toBe('Delete');
  expect(resource.Properties.PointInTimeRecoverySpecification).toEqual({
    PointInTimeRecoveryEnabled: false,
  });
  expect(resource.Properties.DeletionProtectionEnabled).toBe(false);
}

function expectProtectedSettings(resource: { [key: string]: any }) {
  expect(resource.DeletionPolicy).toBe('Retain');
  expect(resource.UpdateReplacePolicy).toBe('Retain');
  expect(resource.Properties.PointInTimeRecoverySpecification).toEqual({
    PointInTimeRecoveryEnabled: true,
  });
  expect(resource.Properties.DeletionProtectionEnabled).toBe(true);
}

const ALL_ROUTES = [...Object.values(EDUCATION_ROUTES)].sort();
const OFFICIAL_ROUTES = [
  EDUCATION_ROUTES.LIST_PUBLISHED,
  EDUCATION_ROUTES.GET_PUBLISHED,
  EDUCATION_ROUTES.CREATE,
  EDUCATION_ROUTES.UPDATE,
].sort();

// ─── Constants ────────────────────────────────────────────────────────────────

describe('educationBackend constants', () => {
  it('uses the context key the Amplify deployer sets', () => {
    expect(AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY).toBe('amplify-backend-type');
  });

  it('names the Education stack "EducationStack"', () => {
    expect(EDUCATION_STACK_NAME).toBe('EducationStack');
  });

  it('marks cognito:groups as the provisional sandbox-only role claim', () => {
    expect(SANDBOX_TEST_ADMIN_ROLE_CLAIM).toBe('cognito:groups');
  });
});

// ─── isSandboxDeployment ──────────────────────────────────────────────────────

describe('isSandboxDeployment', () => {
  function scopeWith(context: Record<string, unknown>) {
    return new Stack(new App({ context }), 'Scope');
  }

  it('is true for "sandbox"', () => {
    expect(isSandboxDeployment(scopeWith({ [AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY]: 'sandbox' }))).toBe(true);
  });

  it('is false for "branch"', () => {
    expect(isSandboxDeployment(scopeWith({ [AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY]: 'branch' }))).toBe(false);
  });

  it('is false for "standalone"', () => {
    expect(isSandboxDeployment(scopeWith({ [AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY]: 'standalone' }))).toBe(false);
  });

  it('is false when the context value is missing', () => {
    expect(isSandboxDeployment(scopeWith({}))).toBe(false);
  });

  it('is false for an unexpected value (safe default)', () => {
    expect(isSandboxDeployment(scopeWith({ [AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY]: 'SANDBOX' }))).toBe(false);
  });
});

// ─── Table (kept from Task 2B) ────────────────────────────────────────────────

describe('registerEducationBackend: stack and table', () => {
  it('calls createStack exactly once, with "EducationStack"', () => {
    const { backend } = registerAndSynthesize('sandbox');
    expect(backend.createdStackNames).toEqual([EDUCATION_STACK_NAME]);
  });

  it('creates the table inside the returned stack and returns it', () => {
    const { resources } = registerAndSynthesize('sandbox');
    expect(resources.stack).toBeInstanceOf(Stack);
    expect(Stack.of(resources.table)).toBe(resources.stack);
  });

  it('uses sandbox settings for a sandbox deployment', () => {
    expectSandboxSettings(registerAndSynthesize('sandbox').resource);
  });

  it('uses protected settings for a branch deployment', () => {
    expectProtectedSettings(registerAndSynthesize('branch').resource);
  });

  it('uses protected settings for a standalone deployment', () => {
    expectProtectedSettings(registerAndSynthesize('standalone').resource);
  });

  it('uses protected settings when the deployment type is missing', () => {
    expectProtectedSettings(registerAndSynthesize(undefined).resource);
  });

  it('synthesizes the whole app without errors', () => {
    const { backend } = registerAndSynthesize('branch');
    expect(() => backend.app.synth()).not.toThrow();
  });

  it('always creates both Lambda functions in the Education stack', () => {
    for (const type of ['sandbox', 'branch', 'standalone', undefined]) {
      const { resources, template } = registerAndSynthesize(type);
      template.resourceCountIs('AWS::Lambda::Function', 2);
      expect(Stack.of(resources.publicFunction)).toBe(resources.stack);
      expect(Stack.of(resources.adminFunction)).toBe(resources.stack);
    }
  });
});

// ─── Sandbox mode ─────────────────────────────────────────────────────────────

describe('registerEducationBackend: sandbox mode', () => {
  it('reports mode "sandbox" and attaches all seven routes (proposed routes included for testing)', () => {
    const { resources } = register('sandbox');
    expect(resources.mode).toBe('sandbox');
    expect(routeKeys(Template.fromStack(resources.stack))).toEqual(ALL_ROUTES);
  });

  it('can leave the proposed routes out when asked', () => {
    const { resources } = register('sandbox', { includeProposedRoutes: false });
    expect(routeKeys(Template.fromStack(resources.stack))).toEqual(OFFICIAL_ROUTES);
  });

  it('creates exactly one Education-only HTTP API and one authorizer in the Education stack', () => {
    const { resources } = register('sandbox');
    const template = Template.fromStack(resources.stack);
    template.resourceCountIs('AWS::ApiGatewayV2::Api', 1);
    template.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 1);
  });

  it('does not create another app client in the auth stack', () => {
    const { backend } = register('sandbox');
    Template.fromStack(backend.authStack).resourceCountIs('AWS::Cognito::UserPoolClient', 1);
  });

  it('uses the provisional cognito:groups claim for sandbox testing', () => {
    const { resources } = register('sandbox');
    expect(adminEnvironment(Template.fromStack(resources.stack))[EDUCATION_ADMIN_ROLE_CLAIM_ENV]).toBe(
      'cognito:groups',
    );
  });

  it('writes the sandbox API URL under custom.education in amplify_outputs', () => {
    const { backend, resources } = register('sandbox');
    expect(backend.outputs).toHaveLength(1);
    const part = backend.outputs[0] as any;
    expect(Object.keys(part.custom)).toEqual([EDUCATION_OUTPUT_KEY]);
    expect(part.custom.education.apiMode).toBe('sandbox');
    expect(part.custom.education.apiUrl).toBe(resources.httpApi!.apiEndpoint);
  });
});

// ─── No-API mode (branch / standalone without a shared API) ──────────────────

describe.each(['branch', 'standalone', undefined])('registerEducationBackend: no shared API (%s)', (type) => {
  it('reports mode "none" and creates no API, authorizer, routes or outputs', () => {
    const { backend, resources } = register(type);
    const template = Template.fromStack(resources.stack);
    expect(resources.mode).toBe('none');
    expect(resources.routes).toEqual([]);
    expect(resources.httpApi).toBeUndefined();
    template.resourceCountIs('AWS::ApiGatewayV2::Api', 0);
    template.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 0);
    template.resourceCountIs('AWS::ApiGatewayV2::Route', 0);
    expect(backend.outputs).toEqual([]);
  });

  it('does not assume an admin role claim', () => {
    const { resources } = register(type);
    expect(adminEnvironment(Template.fromStack(resources.stack))).not.toHaveProperty(
      EDUCATION_ADMIN_ROLE_CLAIM_ENV,
    );
  });
});

// ─── Shared mode ──────────────────────────────────────────────────────────────

describe('registerEducationBackend: shared API mode', () => {
  function registerShared(options: Omit<EducationBackendOptions, 'sharedApi'>, attachAuthorizer = true) {
    const backend = new FakeBackend('branch');
    const shared = buildSharedApi(backend, attachAuthorizer);
    const resources = registerEducationBackend(backend, {
      ...options,
      sharedApi: { httpApi: shared.httpApi, authorizer: shared.authorizer },
    });
    return { backend, shared, resources };
  }

  it.each([undefined, '', '   '])('requires an explicit adminRoleClaim (got %j)', (claim) => {
    const backend = new FakeBackend('branch');
    const shared = buildSharedApi(backend, true);
    expect(() =>
      registerEducationBackend(backend, { sharedApi: shared, adminRoleClaim: claim }),
    ).toThrow('adminRoleClaim is required when sharedApi is provided');
    expect(backend.createdStackNames).toEqual([]);
  });

  it('refuses to register without an authorizer, so admin routes are never public', () => {
    const backend = new FakeBackend('branch');
    const shared = buildSharedApi(backend, true);
    expect(() =>
      registerEducationBackend(backend, {
        sharedApi: { httpApi: shared.httpApi, authorizer: undefined },
        adminRoleClaim: 'cognito:groups',
      }),
    ).toThrow('sharedApi.authorizer is required');
    expect(backend.createdStackNames).toEqual([]);
  });

  it('uses the supplied role claim, not the sandbox default', () => {
    const { resources } = registerShared({ adminRoleClaim: 'custom:role' });
    expect(adminEnvironment(Template.fromStack(resources.stack))[EDUCATION_ADMIN_ROLE_CLAIM_ENV]).toBe(
      'custom:role',
    );
  });

  it('takes precedence over sandbox mode when both apply', () => {
    const backend = new FakeBackend('sandbox');
    const shared = buildSharedApi(backend, true);
    const resources = registerEducationBackend(backend, { sharedApi: shared, adminRoleClaim: 'custom:role' });
    expect(resources.mode).toBe('shared');
    Template.fromStack(resources.stack).resourceCountIs('AWS::ApiGatewayV2::Api', 0);
  });

  it('attaches only the four official routes by default', () => {
    const { resources } = registerShared({ adminRoleClaim: 'custom:role' });
    expect(resources.mode).toBe('shared');
    expect(routeKeys(Template.fromStack(resources.stack))).toEqual(OFFICIAL_ROUTES);
  });

  it('attaches the proposed routes only when explicitly enabled', () => {
    const { resources } = registerShared({ adminRoleClaim: 'custom:role', includeProposedRoutes: true });
    expect(routeKeys(Template.fromStack(resources.stack))).toEqual(ALL_ROUTES);
  });

  it('creates no API, authorizer or output of its own', () => {
    const { backend, resources } = registerShared({ adminRoleClaim: 'custom:role' });
    const template = Template.fromStack(resources.stack);
    template.resourceCountIs('AWS::ApiGatewayV2::Api', 0);
    template.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 0);
    expect(backend.outputs).toEqual([]);
  });
});

// ─── Stack dependencies (direct vs transitive) ────────────────────────────────

describe('stack dependencies: sandbox mode', () => {
  function sandbox() {
    const { backend, resources } = register('sandbox');
    backend.app.synth(); // dependencies are recorded while references are resolved
    return { backend, education: resources.stack };
  }

  it('D1: Education depends directly on Auth, and only on Auth', () => {
    const { education } = sandbox();
    expect(direct(education)).toEqual(['AuthStack']);
  });

  it('D2: Auth never depends on Education', () => {
    const { backend } = sandbox();
    expect(direct(backend.authStack)).toEqual([]);
  });

  it('D3: the API and authorizer live in the Education stack', () => {
    const { education } = sandbox();
    const template = Template.fromStack(education);
    template.resourceCountIs('AWS::ApiGatewayV2::Api', 1);
    template.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 1);
  });

  it('D4: the auth stack still has exactly one app client', () => {
    const { backend } = sandbox();
    Template.fromStack(backend.authStack).resourceCountIs('AWS::Cognito::UserPoolClient', 1);
  });
});

describe.each([
  ['with the authorizer already attached by the shared API', true],
  ['without the dummy route (authorizer first attached by Education)', false],
])('stack dependencies: shared API mode, %s', (_label, attachAuthorizer) => {
  function shared() {
    const backend = new FakeBackend('branch');
    const api = buildSharedApi(backend, attachAuthorizer);
    const resources = registerEducationBackend(backend, {
      sharedApi: { httpApi: api.httpApi, authorizer: api.authorizer },
      adminRoleClaim: 'custom:role',
    });
    backend.app.synth(); // D10: throws if a circular dependency existed
    return { backend, apiStack: api.apiStack, education: resources.stack };
  }

  it('D5: Education depends directly on the shared API only, not on Auth', () => {
    const { education } = shared();
    expect(direct(education)).toEqual(['SharedApiStack']);
    expect(direct(education)).not.toContain('AuthStack');
  });

  it('D6: Education reaches Auth transitively through the shared API', () => {
    const { education } = shared();
    expect(transitive(education)).toEqual(['AuthStack', 'SharedApiStack']);
  });

  it('D7: the shared API depends on Auth and never on Education', () => {
    const { apiStack } = shared();
    expect(direct(apiStack)).toEqual(['AuthStack']);
  });

  it('D8: Auth depends on nothing', () => {
    const { backend } = shared();
    expect(direct(backend.authStack)).toEqual([]);
  });

  it('D9: routes, integrations and permissions are in Education; the shared API holds none of them', () => {
    const { apiStack, education } = shared();
    const educationTemplate = Template.fromStack(education);
    const apiTemplate = Template.fromStack(apiStack);

    expect(routeKeys(educationTemplate)).toEqual(OFFICIAL_ROUTES);
    educationTemplate.resourceCountIs('AWS::ApiGatewayV2::Integration', 2);
    educationTemplate.resourceCountIs('AWS::Lambda::Permission', 4);
    educationTemplate.resourceCountIs('AWS::ApiGatewayV2::Api', 0);
    educationTemplate.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 0);

    const apiRouteKeys = routeKeys(apiTemplate);
    for (const key of Object.values(EDUCATION_ROUTES)) expect(apiRouteKeys).not.toContain(key);
  });

  it('D11: the single authorizer lives in the shared API stack', () => {
    const { apiStack, education } = shared();
    Template.fromStack(apiStack).resourceCountIs('AWS::ApiGatewayV2::Authorizer', 1);
    Template.fromStack(education).resourceCountIs('AWS::ApiGatewayV2::Authorizer', 0);
  });

  it('D10: no circular dependency (synthesis succeeds; no stack reaches itself)', () => {
    const { backend, apiStack, education } = shared();
    for (const stack of [backend.authStack, apiStack, education]) {
      expect(transitive(stack)).not.toContain(stack.node.id);
    }
  });
});

describe('stack dependencies: no shared API (branch)', () => {
  it('D12: Education has no external dependencies', () => {
    const { backend, resources } = register('branch');
    backend.app.synth();
    expect(direct(resources.stack)).toEqual([]);
    expect(transitive(resources.stack)).toEqual([]);
  });
});
