import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { HttpApi } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { UserPool, UserPoolClient } from 'aws-cdk-lib/aws-cognito';
import { Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import { describe, expect, it } from 'vitest';
import { attachProviderRoutes } from '../../routes';
import { createBookingTables } from '../../tables';

describe('Phase 5 CDK: attachProviderRoutes & Least-Privilege IAM', () => {
  it('mounts exactly 2 public (NONE) routes, 5 protected (JWT) routes, and least-privilege DynamoDB IAM without Scan/DeleteItem', () => {
    const app = new App();
    const stack = new Stack(app, 'ProviderRoutesTestStack');

    const userPool = new UserPool(stack, 'TestPool');
    const userPoolClient = new UserPoolClient(stack, 'TestClient', { userPool });
    const defaultAuthorizer = new HttpUserPoolAuthorizer('TestJwtAuth', userPool, {
      userPoolClients: [userPoolClient],
    });

    const httpApi = new HttpApi(stack, 'TestHttpApi', { defaultAuthorizer });
    const fn = new LambdaFunction(stack, 'StubProvidersFn', {
      runtime: Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: Code.fromInline('exports.handler = async () => ({ statusCode: 200 });'),
    });

    attachProviderRoutes(httpApi, fn);

    const tables = createBookingTables(stack);
    tables.tenantsTable.grant(fn, 'dynamodb:PutItem', 'dynamodb:UpdateItem');
    tables.providersTable.grant(
      fn,
      'dynamodb:GetItem',
      'dynamodb:Query',
      'dynamodb:PutItem',
      'dynamodb:UpdateItem',
    );

    const template = Template.fromStack(stack);
    const routes = Object.values(
      template.findResources('AWS::ApiGatewayV2::Route'),
    ) as Array<{ Properties: { RouteKey: string; AuthorizationType: string } }>;

    expect(routes).toHaveLength(7);

    const publicRoutes = routes
      .filter((r) => r.Properties.AuthorizationType === 'NONE')
      .map((r) => r.Properties.RouteKey)
      .sort();
    const protectedRoutes = routes
      .filter((r) => r.Properties.AuthorizationType === 'JWT')
      .map((r) => r.Properties.RouteKey)
      .sort();

    expect(publicRoutes).toEqual([
      'GET /v1/providers',
      'GET /v1/providers/{providerId}',
    ]);
    expect(protectedRoutes).toEqual([
      'GET /v1/provider/me',
      'POST /v1/provider/onboarding',
      'PUT /v1/provider/me/policy',
      'PUT /v1/provider/me/profile',
      'PUT /v1/provider/me/services',
    ]);

    // Verify IAM policy includes index/* for GSIs and NEVER grants Scan or DeleteItem
    const policies = Object.values(
      template.findResources('AWS::IAM::Policy'),
    ) as Array<{ Properties: { PolicyDocument: { Statement: Array<{ Action: string | string[]; Resource: unknown }> } } }>;

    const statements = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);
    const allActions = statements.flatMap((s) =>
      Array.isArray(s.Action) ? s.Action : [s.Action],
    );

    expect(allActions).toContain('dynamodb:GetItem');
    expect(allActions).toContain('dynamodb:Query');
    expect(allActions).toContain('dynamodb:PutItem');
    expect(allActions).toContain('dynamodb:UpdateItem');
    expect(allActions).not.toContain('dynamodb:Scan');
    expect(allActions).not.toContain('dynamodb:DeleteItem');

    const serializedResources = JSON.stringify(statements.map((s) => s.Resource));
    expect(serializedResources).toContain('/index/*');
  });
});