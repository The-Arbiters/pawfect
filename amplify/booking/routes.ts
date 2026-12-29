import {
  HttpMethod,
  HttpNoneAuthorizer,
  type HttpApi,
} from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import type { ITable } from 'aws-cdk-lib/aws-dynamodb';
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

export function attachProviderRoutes(httpApi: HttpApi, fn: IFunction): void {
  // Imported by ARN so the function stack never depends back on the API stack.
  const ref = LambdaFunction.fromFunctionAttributes(httpApi, 'ProvidersFnRef', {
    functionArn: fn.functionArn,
    sameEnvironment: true,
  });
  const integration = new HttpLambdaIntegration('ProvidersIntegration', ref);
  const publicAuthorizer = new HttpNoneAuthorizer();

  for (const path of ['/v1/providers', '/v1/providers/{providerId}']) {
    httpApi.addRoutes({
      path,
      methods: [HttpMethod.GET],
      integration,
      authorizer: publicAuthorizer,
    });
  }

  // Omitting `authorizer` inherits the HttpApi's default Cognito JWT authorizer.
  const protectedRoutes: [HttpMethod, string][] = [
    [HttpMethod.POST, '/v1/provider/onboarding'],
    [HttpMethod.GET, '/v1/provider/me'],
    [HttpMethod.PUT, '/v1/provider/me/profile'],
    [HttpMethod.PUT, '/v1/provider/me/services'],
    [HttpMethod.PUT, '/v1/provider/me/policy'],
  ];

  for (const [method, path] of protectedRoutes) {
    httpApi.addRoutes({ path, methods: [method], integration });
  }
}