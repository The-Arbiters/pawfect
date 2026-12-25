/**
 * Unit tests for the Education Hub HTTP API wiring: authorizer settings,
 * routes, authorization types and CORS. Stack dependency direction is tested
 * in educationBackend.test.ts.
 *
 * Lambda functions here are tiny inline stand-ins (no bundling); the real
 * functions are tested in educationFunctions.test.ts. Nothing is deployed.
 */
import { describe, expect, it } from 'vitest';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { UserPool } from 'aws-cdk-lib/aws-cognito';
import { Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import {
  EDUCATION_SANDBOX_API_NAME,
  EDUCATION_SANDBOX_CORS_ORIGINS,
  addEducationRoutes,
  createEducationSandboxApi,
  parseRouteKey,
} from '../../educationApi';
import {
  ADMIN_ROUTES,
  EDUCATION_ROUTES,
  PROPOSED_EXTENSION_ROUTES,
  PUBLIC_ROUTES,
} from '../../lib/educationHandlers';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const OFFICIAL_ROUTES = Object.values(EDUCATION_ROUTES).filter(
  (route) => !PROPOSED_EXTENSION_ROUTES.includes(route),
);

function stubFunction(stack: Stack, id: string) {
  return new LambdaFunction(stack, id, {
    runtime: Runtime.NODEJS_22_X,
    handler: 'index.handler',
    code: Code.fromInline('exports.handler = async () => ({ statusCode: 200 });'),
  });
}

/** Sandbox API + routes in one stack, the way sandbox mode builds them. */
function buildSandbox(includeProposedRoutes = true) {
  const app = new App();
  const stack = new Stack(app, 'EducationStack');
  const userPool = new UserPool(stack, 'UserPool');
  const userPoolClient = userPool.addClient('ExistingAppClient');
  const publicFunction = stubFunction(stack, 'PublicFn');
  const adminFunction = stubFunction(stack, 'AdminFn');

  const { httpApi, authorizer } = createEducationSandboxApi(stack, { userPool, userPoolClient });
  const routes = addEducationRoutes(stack, httpApi, {
    publicFunction,
    adminFunction,
    authorizer,
    includeProposedRoutes,
  });

  return {
    stack,
    routes,
    template: Template.fromStack(stack),
    ids: {
      userPool: stack.getLogicalId(userPool.node.defaultChild as any),
      client: stack.getLogicalId(userPoolClient.node.defaultChild as any),
      publicFn: stack.getLogicalId(publicFunction.node.defaultChild as any),
      adminFn: stack.getLogicalId(adminFunction.node.defaultChild as any),
    },
  };
}

function routesByKey(template: Template): Record<string, any> {
  const byKey: Record<string, any> = {};
  for (const route of Object.values(template.findResources('AWS::ApiGatewayV2::Route')) as any[]) {
    byKey[route.Properties.RouteKey] = route;
  }
  return byKey;
}

/** Logical ID of the integration a route targets ("integrations/<id>"). */
function integrationIdOf(route: any): string {
  const join = route.Properties.Target['Fn::Join'];
  return join[1][1].Ref;
}

// ─── Sandbox API ──────────────────────────────────────────────────────────────

describe('createEducationSandboxApi: HTTP API and CORS', () => {
  it('creates exactly one HTTP API with the sandbox name', () => {
    const { template } = buildSandbox();
    template.resourceCountIs('AWS::ApiGatewayV2::Api', 1);
    template.hasResourceProperties('AWS::ApiGatewayV2::Api', {
      ProtocolType: 'HTTP',
      Name: EDUCATION_SANDBOX_API_NAME,
    });
  });

  it('allows only the local dev origin, the used methods and headers, cached for one hour', () => {
    const { template } = buildSandbox();
    expect(EDUCATION_SANDBOX_CORS_ORIGINS).toEqual(['http://localhost:3000']);
    template.hasResourceProperties('AWS::ApiGatewayV2::Api', {
      CorsConfiguration: {
        AllowOrigins: ['http://localhost:3000'],
        AllowMethods: ['GET', 'POST', 'PUT', 'OPTIONS'],
        AllowHeaders: ['authorization', 'content-type'],
        MaxAge: 3600,
      },
    });
  });

  it('uses the auto-deployed $default stage', () => {
    const { template } = buildSandbox();
    template.hasResourceProperties('AWS::ApiGatewayV2::Stage', { StageName: '$default', AutoDeploy: true });
  });
});

describe('createEducationSandboxApi: Cognito JWT authorizer', () => {
  it('creates exactly one JWT authorizer reading the Authorization header', () => {
    const { template } = buildSandbox();
    template.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 1);
    template.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', {
      AuthorizerType: 'JWT',
      IdentitySource: ['$request.header.Authorization'],
    });
  });

  it('uses the user pool as issuer and the EXISTING app client as audience', () => {
    const { template, ids } = buildSandbox();
    const authorizer = Object.values(template.findResources('AWS::ApiGatewayV2::Authorizer'))[0] as any;
    expect(authorizer.Properties.JwtConfiguration).toEqual({
      Audience: [{ Ref: ids.client }],
      Issuer: {
        'Fn::Join': [
          '',
          ['https://cognito-idp.', { Ref: 'AWS::Region' }, '.amazonaws.com/', { Ref: ids.userPool }],
        ],
      },
    });
  });

  it('does not create another app client', () => {
    const { template } = buildSandbox();
    template.resourceCountIs('AWS::Cognito::UserPoolClient', 1);
  });
});

// ─── Routes ───────────────────────────────────────────────────────────────────

describe('addEducationRoutes: route registration', () => {
  it('registers all seven route keys when proposed routes are included', () => {
    const { template } = buildSandbox(true);
    expect(Object.keys(routesByKey(template)).sort()).toEqual([...Object.values(EDUCATION_ROUTES)].sort());
  });

  it('registers only the four official routes by default', () => {
    const app = new App();
    const stack = new Stack(app, 'S');
    const httpApi = new HttpApi(stack, 'Api');
    const userPool = new UserPool(stack, 'UserPool');
    const authorizer = new HttpUserPoolAuthorizer('Auth', userPool, {
      userPoolClients: [userPool.addClient('Client')],
    });
    addEducationRoutes(stack, httpApi, {
      publicFunction: stubFunction(stack, 'P'),
      adminFunction: stubFunction(stack, 'A'),
      authorizer,
    });
    const keys = Object.keys(routesByKey(Template.fromStack(stack))).sort();
    expect(keys).toEqual([...OFFICIAL_ROUTES].sort());
    expect(keys).toHaveLength(4);
  });

  it('returns the created routes', () => {
    expect(buildSandbox(true).routes).toHaveLength(7);
    expect(buildSandbox(false).routes).toHaveLength(4);
  });

  it('creates routes under the given scope', () => {
    const { routes, stack } = buildSandbox();
    for (const route of routes) expect(Stack.of(route)).toBe(stack);
  });
});

describe('addEducationRoutes: authorization', () => {
  it.each(PUBLIC_ROUTES)('%s needs no sign-in (AuthorizationType NONE)', (key) => {
    const route = routesByKey(buildSandbox().template)[key];
    expect(route.Properties.AuthorizationType).toBe('NONE');
    expect(route.Properties.AuthorizerId).toBeUndefined();
  });

  it.each(ADMIN_ROUTES)('%s requires the JWT authorizer', (key) => {
    const { template } = buildSandbox();
    const authorizerId = Object.keys(template.findResources('AWS::ApiGatewayV2::Authorizer'))[0];
    const route = routesByKey(template)[key];
    expect(route.Properties.AuthorizationType).toBe('JWT');
    expect(route.Properties.AuthorizerId).toEqual({ Ref: authorizerId });
  });

  it('keeps public routes open even when the API requires sign-in by default', () => {
    const app = new App();
    const stack = new Stack(app, 'S');
    const userPool = new UserPool(stack, 'UserPool');
    const authorizer = new HttpUserPoolAuthorizer('Auth', userPool, {
      userPoolClients: [userPool.addClient('Client')],
    });
    const httpApi = new HttpApi(stack, 'Api', { defaultAuthorizer: authorizer });
    addEducationRoutes(stack, httpApi, {
      publicFunction: stubFunction(stack, 'P'),
      adminFunction: stubFunction(stack, 'A'),
      authorizer,
    });
    const byKey = routesByKey(Template.fromStack(stack));
    for (const key of PUBLIC_ROUTES) expect(byKey[key].Properties.AuthorizationType).toBe('NONE');
    expect(byKey[EDUCATION_ROUTES.CREATE].Properties.AuthorizationType).toBe('JWT');
  });
});

describe('addEducationRoutes: Lambda integrations and permissions', () => {
  it('uses two AWS_PROXY integrations with payload format 2.0', () => {
    const { template } = buildSandbox();
    template.resourceCountIs('AWS::ApiGatewayV2::Integration', 2);
    for (const integration of Object.values(template.findResources('AWS::ApiGatewayV2::Integration')) as any[]) {
      expect(integration.Properties.IntegrationType).toBe('AWS_PROXY');
      expect(integration.Properties.PayloadFormatVersion).toBe('2.0');
    }
  });

  it('sends public routes to the public function and admin routes to the admin function', () => {
    const { template, ids } = buildSandbox();
    const integrations = template.findResources('AWS::ApiGatewayV2::Integration') as Record<string, any>;
    const functionOf = (route: any) => integrations[integrationIdOf(route)].Properties.IntegrationUri['Fn::GetAtt'][0];
    const byKey = routesByKey(template);
    for (const key of PUBLIC_ROUTES) expect(functionOf(byKey[key])).toBe(ids.publicFn);
    for (const key of ADMIN_ROUTES) expect(functionOf(byKey[key])).toBe(ids.adminFn);
  });

  it('gives API Gateway one invoke permission per route', () => {
    const { template, ids } = buildSandbox();
    const permissions = Object.values(template.findResources('AWS::Lambda::Permission')) as any[];
    expect(permissions).toHaveLength(7);
    for (const permission of permissions) {
      expect(permission.Properties.Action).toBe('lambda:InvokeFunction');
      expect(permission.Properties.Principal).toBe('apigateway.amazonaws.com');
    }
    const targets = permissions.map((p) => p.Properties.FunctionName['Fn::GetAtt'][0]);
    expect(targets.filter((id) => id === ids.publicFn)).toHaveLength(2);
    expect(targets.filter((id) => id === ids.adminFn)).toHaveLength(5);
  });
});

describe('parseRouteKey', () => {
  it('splits a route key into method and path', () => {
    expect(parseRouteKey('PUT /education/{contentId}')).toEqual({
      method: HttpMethod.PUT,
      path: '/education/{contentId}',
    });
  });

  it.each(['FETCH /education', 'GET education', 'GET', 'GET /a /b'])('rejects %j', (key) => {
    expect(() => parseRouteKey(key)).toThrow('Invalid route key');
  });
});
