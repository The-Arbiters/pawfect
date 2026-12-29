import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { HttpApi } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { UserPool, UserPoolClient } from 'aws-cdk-lib/aws-cognito';
import {
  CfnFunction,
  Code,
  Function as LambdaFunction,
  Runtime,
} from 'aws-cdk-lib/aws-lambda';
import { describe, expect, it } from 'vitest';
import {
  attachAvailabilityRoutes,
  attachSlotGeneratorSchedule,
  grantAvailabilityApi,
  grantSlotGenerator,
} from '../../routes';
import { createBookingTables } from '../../tables';

type Statement = { Action: string | string[]; Resource: unknown };
type PolicyResource = { Properties: { PolicyDocument: { Statement: Statement[] } } };

/** Mirrors the real layout: tables, functions (+ schedule) and the API in separate stacks. */
function synth() {
  const app = new App();
  const bookingStack = new Stack(app, 'BookingStack');
  const fnStack = new Stack(app, 'FunctionStack');
  const apiStack = new Stack(app, 'ApiStack');

  const tables = createBookingTables(bookingStack);
  const stubFn = (id: string) =>
    new LambdaFunction(fnStack, id, {
      runtime: Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: Code.fromInline('exports.handler = async () => ({ statusCode: 200 });'),
    });
  const availabilityFn = stubFn('AvailabilityFn');
  const slotGeneratorFn = stubFn('SlotGeneratorFn');

  const userPool = new UserPool(apiStack, 'TestPool');
  const userPoolClient = new UserPoolClient(apiStack, 'TestClient', { userPool });
  const httpApi = new HttpApi(apiStack, 'TestHttpApi', {
    defaultAuthorizer: new HttpUserPoolAuthorizer('TestJwtAuth', userPool, {
      userPoolClients: [userPoolClient],
    }),
  });

  grantAvailabilityApi(tables, availabilityFn);
  attachAvailabilityRoutes(httpApi, availabilityFn);
  grantSlotGenerator(tables, slotGeneratorFn);
  attachSlotGeneratorSchedule(slotGeneratorFn);

  return {
    bookingStack,
    fnStack,
    slotGeneratorLogicalId: fnStack.getLogicalId(slotGeneratorFn.node.defaultChild as CfnFunction),
    fnTemplate: Template.fromStack(fnStack),
    apiTemplate: Template.fromStack(apiStack),
  };
}

/** Actions granted to one function, grouped by the table its statement targets. */
function actionsByTable(template: Template, fnLogicalIdPrefix: string) {
  const policies = Object.entries(template.findResources('AWS::IAM::Policy'))
    .filter(([logicalId]) => logicalId.startsWith(fnLogicalIdPrefix))
    .map(([, resource]) => resource as PolicyResource);
  const statements = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);

  const byTable: Record<string, string[]> = {};
  for (const statement of statements) {
    const resources = JSON.stringify(statement.Resource);
    const table = resources.includes('ProvidersTable')
      ? 'providers'
      : resources.includes('AvailabilitySlotsTable')
        ? 'slots'
        : `other:${resources}`;
    const actions = Array.isArray(statement.Action) ? statement.Action : [statement.Action];
    byTable[table] = [...(byTable[table] ?? []), ...actions].sort();
  }
  return { byTable, serialized: JSON.stringify(statements) };
}

describe('Phase 6 CDK: availability routes, IAM and daily schedule', () => {
  const built = synth();

  it('mounts exactly 1 public (NONE) route and 5 protected (JWT) routes', () => {
    const routes = Object.values(built.apiTemplate.findResources('AWS::ApiGatewayV2::Route')) as Array<{
      Properties: { RouteKey: string; AuthorizationType: string };
    }>;
    const keysFor = (auth: string) =>
      routes.filter((r) => r.Properties.AuthorizationType === auth).map((r) => r.Properties.RouteKey).sort();

    expect(routes).toHaveLength(6);
    expect(keysFor('NONE')).toEqual(['GET /v1/providers/{providerId}/slots']);
    expect(keysFor('JWT')).toEqual([
      'DELETE /v1/provider/me/availability/exceptions/{date}',
      'GET /v1/provider/me/availability',
      'GET /v1/provider/me/slots',
      'PUT /v1/provider/me/availability/exceptions',
      'PUT /v1/provider/me/availability/rules',
    ]);
  });

  it('grants availability-api exactly its least-privilege actions', () => {
    const { byTable, serialized } = actionsByTable(built.fnTemplate, 'AvailabilityFn');

    expect(byTable).toEqual({
      providers: ['dynamodb:GetItem', 'dynamodb:Query'],
      slots: [
        'dynamodb:DeleteItem',
        'dynamodb:GetItem',
        'dynamodb:PutItem',
        'dynamodb:Query',
        'dynamodb:UpdateItem',
      ],
    });
    expect(serialized).toContain('/index/*');
    expect(serialized).not.toMatch(/dynamodb:Scan|TenantsTable|AppointmentsTable/);
  });

  it('grants slot-generator only Providers Query (GSI-ByStatus) and slot Query/Put/Delete', () => {
    const { byTable, serialized } = actionsByTable(built.fnTemplate, 'SlotGeneratorFn');

    expect(byTable).toEqual({
      providers: ['dynamodb:Query'],
      slots: ['dynamodb:DeleteItem', 'dynamodb:PutItem', 'dynamodb:Query'],
    });
    expect(serialized).toContain('/index/*');
    expect(serialized).not.toMatch(/dynamodb:Scan|TenantsTable|AppointmentsTable/);
  });

  it('schedules slot-generator daily at 18:35 UTC (00:05 SLT) from its own stack', () => {
    built.fnTemplate.hasResourceProperties('AWS::Events::Rule', {
      ScheduleExpression: 'cron(35 18 * * ? *)',
      Targets: [{ Arn: { 'Fn::GetAtt': [built.slotGeneratorLogicalId, 'Arn'] } }],
    });
    expect(Object.keys(built.fnTemplate.findResources('AWS::Events::Rule'))).toHaveLength(1);
  });

  it('keeps stack dependencies one-way: functions -> BookingStack, never back', () => {
    expect(built.fnStack.dependencies.map((s) => s.stackName)).toContain('BookingStack');
    expect(built.bookingStack.dependencies).toEqual([]);
  });
});
