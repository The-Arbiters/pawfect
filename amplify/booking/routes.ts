import { Stack } from 'aws-cdk-lib';
import {
  HttpMethod,
  HttpNoneAuthorizer,
  type HttpApi,
} from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import type { ITable } from 'aws-cdk-lib/aws-dynamodb';
import { Rule, Schedule } from 'aws-cdk-lib/aws-events';
import { LambdaFunction as LambdaTarget } from 'aws-cdk-lib/aws-events-targets';
import {
  Function as LambdaFunction,
  type IFunction,
} from 'aws-cdk-lib/aws-lambda';

// Least privilege: no Scan, no DeleteItem. Table grants also cover /index/*.
export function grantProvidersApi(
  tables: { tenantsTable: ITable; providersTable: ITable },
  fn: IFunction,
): void {
  tables.tenantsTable.grant(fn, 'dynamodb:PutItem', 'dynamodb:UpdateItem');
  tables.providersTable.grant(
    fn,
    'dynamodb:GetItem',
    'dynamodb:Query',
    'dynamodb:PutItem',
    'dynamodb:UpdateItem',
  );
}

type RouteSpec = [HttpMethod, string];

/**
 * Mounts routes for a Lambda imported by ARN, so the function stack never depends
 * back on the API stack. Protected routes omit `authorizer` and inherit the
 * HttpApi's default Cognito JWT authorizer.
 */
function mountRoutes(
  httpApi: HttpApi,
  fn: IFunction,
  idPrefix: string,
  routes: { public: RouteSpec[]; protected: RouteSpec[] },
): void {
  const ref = LambdaFunction.fromFunctionAttributes(httpApi, `${idPrefix}FnRef`, {
    functionArn: fn.functionArn,
    sameEnvironment: true,
  });
  const integration = new HttpLambdaIntegration(`${idPrefix}Integration`, ref);
  const publicAuthorizer = new HttpNoneAuthorizer();

  for (const [method, path] of routes.public) {
    httpApi.addRoutes({ path, methods: [method], integration, authorizer: publicAuthorizer });
  }
  for (const [method, path] of routes.protected) {
    httpApi.addRoutes({ path, methods: [method], integration });
  }
}

export function attachProviderRoutes(httpApi: HttpApi, fn: IFunction): void {
  mountRoutes(httpApi, fn, 'Providers', {
    public: [
      [HttpMethod.GET, '/v1/providers'],
      [HttpMethod.GET, '/v1/providers/{providerId}'],
    ],
    protected: [
      [HttpMethod.POST, '/v1/provider/onboarding'],
      [HttpMethod.GET, '/v1/provider/me'],
      [HttpMethod.PUT, '/v1/provider/me/profile'],
      [HttpMethod.PUT, '/v1/provider/me/services'],
      [HttpMethod.PUT, '/v1/provider/me/policy'],
    ],
  });
}

// Phase 6: no Scan; no Tenants/Appointments access.
export function grantAvailabilityApi(
  tables: { providersTable: ITable; slotsTable: ITable },
  fn: IFunction,
): void {
  tables.providersTable.grant(fn, 'dynamodb:GetItem', 'dynamodb:Query');
  tables.slotsTable.grant(
    fn,
    'dynamodb:GetItem',
    'dynamodb:Query',
    'dynamodb:PutItem',
    'dynamodb:UpdateItem',
    'dynamodb:DeleteItem',
  );
}

export function attachAvailabilityRoutes(httpApi: HttpApi, fn: IFunction): void {
  mountRoutes(httpApi, fn, 'Availability', {
    public: [[HttpMethod.GET, '/v1/providers/{providerId}/slots']],
    protected: [
      [HttpMethod.GET, '/v1/provider/me/availability'],
      [HttpMethod.PUT, '/v1/provider/me/availability/rules'],
      [HttpMethod.PUT, '/v1/provider/me/availability/exceptions'],
      [HttpMethod.DELETE, '/v1/provider/me/availability/exceptions/{date}'],
      [HttpMethod.GET, '/v1/provider/me/slots'],
    ],
  });
}

// Reads APPROVED providers via GSI-ByStatus only; writes slots only.
export function grantSlotGenerator(
  tables: { providersTable: ITable; slotsTable: ITable },
  fn: IFunction,
): void {
  tables.providersTable.grant(fn, 'dynamodb:Query');
  tables.slotsTable.grant(
    fn,
    'dynamodb:Query',
    'dynamodb:PutItem',
    'dynamodb:DeleteItem',
  );
}

/**
 * Daily at 18:35 UTC = 00:05 Sri Lanka (+05:30). The Rule lives in the function's own
 * stack, so dependencies stay one-way (function stack -> BookingStack).
 */
export function attachSlotGeneratorSchedule(fn: IFunction): void {
  new Rule(Stack.of(fn), 'SlotGeneratorDailyRule', {
    schedule: Schedule.cron({ minute: '35', hour: '18' }),
    targets: [new LambdaTarget(fn)],
  });
}
