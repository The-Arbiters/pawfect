import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { UserPool } from 'aws-cdk-lib/aws-cognito';
import { describe, expect, it } from 'vitest';
import {
  isSandboxDeployment,
  parseRouteKey,
  registerGovernanceBackend,
} from '../../governanceBackend';

describe('governanceBackend helpers', () => {
  it('parses valid route keys into HttpMethod and path', () => {
    expect(parseRouteKey('GET /v1/news')).toEqual({
      method: HttpMethod.GET,
      path: '/v1/news',
    });
    expect(parseRouteKey('POST /v1/admin/approvals/{userId}/{role}/approve')).toEqual({
      method: HttpMethod.POST,
      path: '/v1/admin/approvals/{userId}/{role}/approve',
    });
  });

  it('rejects malformed route keys', () => {
    expect(() => parseRouteKey('INVALID /v1/news')).toThrow(/Invalid route key/);
    expect(() => parseRouteKey('GET v1/news')).toThrow(/Invalid route key/);
    expect(() => parseRouteKey('GET /v1/news extra')).toThrow(/Invalid route key/);
  });

  it('detects sandbox vs branch deployment context safely (defaults to non-sandbox)', () => {
    const sandboxApp = new App({ context: { 'amplify-backend-type': 'sandbox' } });
    const sandboxStack = new Stack(sandboxApp, 'SandboxTest');
    expect(isSandboxDeployment(sandboxStack)).toBe(true);

    const branchApp = new App({ context: { 'amplify-backend-type': 'branch' } });
    const branchStack = new Stack(branchApp, 'BranchTest');
    expect(isSandboxDeployment(branchStack)).toBe(false);

    const defaultApp = new App();
    const defaultStack = new Stack(defaultApp, 'DefaultTest');
    expect(isSandboxDeployment(defaultStack)).toBe(false);
  });
});

describe('registerGovernanceBackend CDK stack', () => {
  function synthGovernance(deploymentType: 'sandbox' | 'branch') {
    const app = new App({ context: { 'amplify-backend-type': deploymentType } });
    const sharedStack = new Stack(app, 'SharedStack');
    const userPool = new UserPool(sharedStack, 'SharedUserPool');
    const userPoolClient = userPool.addClient('SharedClient');
    const httpApi = new HttpApi(sharedStack, 'SharedHttpApi', {
      defaultAuthorizer: new HttpUserPoolAuthorizer('JwtAuthorizer', userPool, {
        userPoolClients: [userPoolClient],
      }),
    });

    let govStack: Stack | undefined;
    registerGovernanceBackend(
      {
        createStack: (name: string) => {
          govStack = new Stack(app, name);
          return govStack;
        },
        auth: { resources: { userPool } },
      },
      httpApi,
    );

    return Template.fromStack(govStack!);
  }

  it('provisions AdminApprovals, LostAndFound, and NewsAndEvents tables with GSIs', () => {
    const template = synthGovernance('sandbox');
    template.resourceCountIs('AWS::DynamoDB::Table', 3);

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'requestedRole', KeyType: 'RANGE' },
      ],
      GlobalSecondaryIndexes: Match.arrayWith([
        Match.objectLike({ IndexName: 'ByStatus' }),
      ]),
    });

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [{ AttributeName: 'reportId', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: Match.arrayWith([
        Match.objectLike({ IndexName: 'ByStatus' }),
        Match.objectLike({ IndexName: 'ByReporter' }),
      ]),
    });

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [{ AttributeName: 'newsId', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: Match.arrayWith([
        Match.objectLike({ IndexName: 'ByType' }),
      ]),
    });
  });

  it('isolates Cognito role-grant IAM permissions to ApprovalsFunction only', () => {
    const template = synthGovernance('sandbox');
    const policies = Object.values(template.findResources('AWS::IAM::Policy'));

    const cognitoGrantPolicies = policies.filter((policy) => {
      const statements = policy.Properties?.PolicyDocument?.Statement ?? [];
      return statements.some(
        (s: { Action?: string | string[] }) =>
          s.Action === 'cognito-idp:AdminAddUserToGroup' ||
          (Array.isArray(s.Action) && s.Action.includes('cognito-idp:AdminAddUserToGroup')),
      );
    });

    // Exactly one Lambda (ApprovalsFunction) gets AdminAddUserToGroup; CommunityFunction never does.
    expect(cognitoGrantPolicies).toHaveLength(1);
  });

  it('protects admin routes while leaving public news and lost-found GET routes open', () => {
    const template = synthGovernance('sandbox');

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /v1/news',
      AuthorizationType: 'NONE',
    });
    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /v1/lost-found',
      AuthorizationType: 'NONE',
    });
    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'POST /v1/admin/approvals/{userId}/{role}/approve',
      AuthorizationType: 'JWT',
    });
  });

  it('enables PITR and deletion protection for non-sandbox branch deployments', () => {
    const template = synthGovernance('branch');
    const tables = Object.values(template.findResources('AWS::DynamoDB::Table'));

    expect(tables).toHaveLength(3);
    for (const table of tables) {
      expect(table.DeletionPolicy).toBe('Retain');
      expect(table.Properties?.DeletionProtectionEnabled).toBe(true);
      expect(table.Properties?.PointInTimeRecoverySpecification).toEqual({
        PointInTimeRecoveryEnabled: true,
      });
    }
  });
});
