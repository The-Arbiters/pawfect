import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Function as LambdaFunction, type IFunction } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';

export interface ApiStackProps {
  healthFn: IFunction;
}

/**
 * Shared HTTP API (API Gateway v2) for the backend.
 *
 * Dependencies are strictly one-way: this construct reads the Lambda's ARN,
 * the Lambda's stack never references the API. Functions are re-imported here
 * so the lambda:InvokeFunction permission that HttpLambdaIntegration adds is
 * created in the API stack, not the function's stack (which would create a
 * circular cross-stack reference).
 */
export class ApiStack extends Construct {
  readonly httpApi: HttpApi;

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

    const healthFn = LambdaFunction.fromFunctionAttributes(this, 'HealthFnRef', {
      functionArn: props.healthFn.functionArn,
      sameEnvironment: true,
    });

    this.httpApi.addRoutes({
      path: '/v1/health',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('HealthIntegration', healthFn),
    });
  }
}
