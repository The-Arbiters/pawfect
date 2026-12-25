/**
 * Integration test: Education Hub attached to the team's REAL shared API
 * construct (amplify/api/stack.ts), wired the same way as amplify/backend.ts.
 *
 * The shared construct is only imported, never changed. Stacks are
 * synthesized in memory without bundling; nothing is deployed.
 */
import { describe, expect, it } from 'vitest';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { UserPool } from 'aws-cdk-lib/aws-cognito';
import { Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import { ApiStack } from '../../../../../api/stack';
import {
  AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY,
  TEMPORARY_ADMIN_ROLE_CLAIM,
  registerEducationBackend,
} from '../../educationBackend';
import { ADMIN_ROUTES, EDUCATION_ADMIN_ROLE_CLAIM_ENV, PUBLIC_ROUTES } from '../../lib/educationHandlers';

const SHARED_ROUTES = ['GET /v1/health', 'GET /v1/me/ping'];

function buildBackend(deploymentType: string) {
  const app = new App({
    context: { 'aws:cdk:bundling-stacks': [], [AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY]: deploymentType },
  });
  const authStack = new Stack(app, 'AuthStack');
  const userPool = new UserPool(authStack, 'UserPool');
  const userPoolClient = userPool.addClient('AppClient');

  const functionStack = new Stack(app, 'FunctionStack');
  const stubFunction = (id: string) =>
    new LambdaFunction(functionStack, id, {
      runtime: Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: Code.fromInline('exports.handler = async () => ({ statusCode: 200 });'),
    });

  const apiStack = new Stack(app, 'api');
  const { httpApi } = new ApiStack(apiStack, 'ApiStack', {
    healthFn: stubFunction('HealthFn'),
    meFn: stubFunction('MeFn'),
    userPool,
    userPoolClient,
  });

  const outputs: unknown[] = [];
  const education = registerEducationBackend(
    {
      createStack: (name: string) => new Stack(app, name),
      addOutput: (part: unknown) => void outputs.push(part),
      auth: { resources: { userPool, userPoolClient } },
    },
    {
      sharedApi: { httpApi, authorizer: httpApi.defaultAuthorizer },
      adminRoleClaim: TEMPORARY_ADMIN_ROLE_CLAIM,
      includeProposedRoutes: true,
    },
  );

  app.synth(); // throws if the stacks formed a circular dependency
  return {
    apiStack,
    education,
    outputs,
    apiTemplate: Template.fromStack(apiStack),
    educationTemplate: Template.fromStack(education.stack),
  };
}

/** Route key → route properties. */
function routesOf(template: Template): Map<string, any> {
  const routes = Object.values(template.findResources('AWS::ApiGatewayV2::Route')) as any[];
  return new Map(routes.map((route) => [route.Properties.RouteKey, route.Properties]));
}

describe.each(['sandbox', 'branch'])('Education on the real shared API (%s)', (deploymentType) => {
  const built = buildBackend(deploymentType);
  const educationRoutes = routesOf(built.educationTemplate);

  it('uses pawfect-api and creates no API, authorizer or output of its own', () => {
    expect(built.education.mode).toBe('shared');
    built.apiTemplate.resourceCountIs('AWS::ApiGatewayV2::Api', 1);
    built.apiTemplate.hasResourceProperties('AWS::ApiGatewayV2::Api', { Name: 'pawfect-api' });
    built.apiTemplate.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 1);
    built.educationTemplate.resourceCountIs('AWS::ApiGatewayV2::Api', 0);
    built.educationTemplate.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 0);
    expect(built.outputs).toEqual([]);
  });

  it('attaches exactly the seven /v1 Education routes', () => {
    expect([...educationRoutes.keys()].sort()).toEqual(
      [
        'GET /v1/education',
        'GET /v1/education/{contentId}',
        'POST /v1/education',
        'PUT /v1/education/{contentId}',
        'GET /v1/admin/education',
        'POST /v1/education/{contentId}/archive',
        'POST /v1/education/{contentId}/republish',
      ].sort(),
    );
  });

  it('keeps the shared routes and does not clash with them', () => {
    const sharedRoutes = [...routesOf(built.apiTemplate).keys()].sort();
    expect(sharedRoutes).toEqual(SHARED_ROUTES);
    expect(sharedRoutes.filter((key) => educationRoutes.has(key))).toEqual([]);
  });

  it.each(PUBLIC_ROUTES)('%s is public despite the default authorizer', (key) => {
    expect(educationRoutes.get(key).AuthorizationType).toBe('NONE');
    expect(educationRoutes.get(key).AuthorizerId).toBeUndefined();
  });

  it.each(ADMIN_ROUTES)('%s requires the shared JWT authorizer', (key) => {
    expect(educationRoutes.get(key).AuthorizationType).toBe('JWT');
    expect(JSON.stringify(educationRoutes.get(key).AuthorizerId)).toContain('CognitoAuthorizer');
  });

  it('passes the temporary role claim to the admin Lambda', () => {
    built.educationTemplate.hasResourceProperties('AWS::Lambda::Function', {
      Environment: { Variables: { [EDUCATION_ADMIN_ROLE_CLAIM_ENV]: 'cognito:groups' } },
    });
  });

  it('depends on the API stack only, and the API never depends on Education', () => {
    expect(built.education.stack.dependencies.map((stack) => stack.node.id)).toEqual(['api']);
    expect(built.apiStack.dependencies.map((stack) => stack.node.id)).not.toContain('EducationStack');
  });
});
