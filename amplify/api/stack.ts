import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import type { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito';
import { Function as LambdaFunction, type IFunction } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';

export interface ApiStackProps {
  healthFn: IFunction;
  meFn: IFunction;
  userPool: IUserPool;
  userPoolClient: IUserPoolClient;
}

/**
 * Shared HTTP API (API Gateway v2) for the backend.
 *
 * Dependencies are strictly one-way: this construct reads the Lambda's ARN
 * and Cognito User Pool, while those stacks never reference the API.
 */
export class ApiStack extends Construct {
  readonly httpApi: HttpApi;
  readonly jwtAuthorizer: HttpUserPoolAuthorizer;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id);

    this.httpApi = new HttpApi(this, 'HttpApi', {
      apiName: 'pawfect-api',
      corsPreflight: {
        allowOrigins: ['http://localhost:3000'],
        allowMethods: [
          CorsHttpMethod.GET,
          CorsHttpMethod.POST,
          CorsHttpMethod.PUT,
          CorsHttpMethod.PATCH,
          CorsHttpMethod.DELETE,
          CorsHttpMethod.OPTIONS,
        ],
        allowHeaders: ['content-type', 'authorization'],
      },
    });

    this.jwtAuthorizer = new HttpUserPoolAuthorizer('CognitoAuthorizer', props.userPool, {
      userPoolClients: [props.userPoolClient],
    });

    const healthFn = LambdaFunction.fromFunctionAttributes(this, 'HealthFnRef', {
      functionArn: props.healthFn.functionArn,
      sameEnvironment: true,
    });

    const meFn = LambdaFunction.fromFunctionAttributes(this, 'MeFnRef', {
      functionArn: props.meFn.functionArn,
      sameEnvironment: true,
    });

    // Public route
    this.httpApi.addRoutes({
      path: '/v1/health',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('HealthIntegration', healthFn),
    });

    // Protected verification route (requires valid Cognito JWT)
    this.httpApi.addRoutes({
      path: '/v1/me/ping',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('MePingIntegration', meFn),
      authorizer: this.jwtAuthorizer,
    });
  }
}