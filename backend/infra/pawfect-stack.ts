import * as path from 'path';
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy, Duration } from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

const ROLES = [
  'PetParent',
  'Vet',
  'Groomer',
  'Sitter',
  'Trainer',
  'Merchant',
  'Admin',
] as const;

export class PawfectStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. Amazon DynamoDB (Single-Table Design)
    const table = new dynamodb.Table(this, 'PawfectMainTable', {
      tableName: 'pawfect-main',
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    table.addGlobalSecondaryIndex({
      indexName: 'GSI1',
      partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
    });

    // 2. Amazon Cognito (Auth + RBAC Groups)
    const userPool = new cognito.UserPool(this, 'PawfectUserPool', {
      userPoolName: 'pawfect-users',
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
      },
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const userPoolClient = userPool.addClient('PawfectWebClient', {
      authFlows: {
        userPassword: true,
        userSrp: true,
      },
    });

    for (const role of ROLES) {
      new cognito.CfnUserPoolGroup(this, `RoleGroup${role}`, {
        userPoolId: userPool.userPoolId,
        groupName: role,
        description: `RBAC group for ${role} users`,
      });
    }

    // 3. Amazon S3 (Pet photos, medical records, product media)
    const mediaBucket = new s3.Bucket(this, 'PawfectMediaBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      cors: [
        {
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.PUT,
            s3.HttpMethods.POST,
          ],
          allowedOrigins: [
            'http://localhost:3000',
            'https://dev.dqxweaxq8krgu.amplifyapp.com',
          ],
          allowedHeaders: ['*'],
        },
      ],
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // 4. AWS Lambda Functions
    const healthFn = new NodejsFunction(this, 'HealthHandler', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/handlers/health.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
    });

    const aiSymptomFn = new NodejsFunction(this, 'AiSymptomCheckerHandler', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/handlers/ai-symptom-checker.ts'),
      handler: 'handler',
      timeout: Duration.seconds(30),
      environment: {
        DYNAMODB_TABLE_NAME: table.tableName,
        BEDROCK_MODEL_ID: 'anthropic.claude-3-haiku-20240307-v1:0',
      },
    });

    table.grantReadWriteData(aiSymptomFn);
    aiSymptomFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: ['*'],
      })
    );
    aiSymptomFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendEmail', 'ses:SendRawEmail'],
        resources: ['*'],
      })
    );

    // 5. Amazon API Gateway + Cognito Authorizer
    const api = new apigateway.RestApi(this, 'PawfectApi', {
      restApiName: 'Pawfect REST API',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
      },
    });

    const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
      this,
      'PawfectCognitoAuthorizer',
      {
        cognitoUserPools: [userPool],
      }
    );

    const healthResource = api.root.addResource('health');
    healthResource.addMethod('GET', new apigateway.LambdaIntegration(healthFn));

    const aiResource = api.root.addResource('ai');
    const symptomResource = aiResource.addResource('symptom-checker');
    symptomResource.addMethod(
      'POST',
      new apigateway.LambdaIntegration(aiSymptomFn),
      {
        authorizer,
        authorizationType: apigateway.AuthorizationType.COGNITO,
      }
    );

    // 6. Stack Outputs (for Amplify Environment Variables)
    new cdk.CfnOutput(this, 'ApiUrl', { value: api.url });
    new cdk.CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: userPoolClient.userPoolClientId,
    });
    new cdk.CfnOutput(this, 'MediaBucketName', {
      value: mediaBucket.bucketName,
    });
    new cdk.CfnOutput(this, 'DynamoDbTableName', {
      value: table.tableName,
    });
  }
}
