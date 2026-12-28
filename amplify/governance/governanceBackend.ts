/**
 * Admin Governance: its own stack, tables and Lambdas. Routes attach to the
 * team's shared HTTP API, so amplify/backend.ts only needs one call.
 */
import { fileURLToPath } from 'node:url';
import type { BackendBase } from '@aws-amplify/backend';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { HttpRoute, HttpRouteKey, type HttpApi } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import type { IUserPool } from 'aws-cdk-lib/aws-cognito';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';
import { parseRouteKey } from '../engagement/functions/education/educationApi';
import { isSandboxDeployment } from '../engagement/functions/education/educationBackend';
import {
  DEPS_LOCK_FILE_PATH,
  REPOSITORY_ROOT,
} from '../engagement/functions/education/educationFunctions';
import { APPROVALS_BY_STATUS_INDEX, APPROVAL_ROUTES } from './functions/approvals/types';

export type GovernanceBackendHost = Pick<BackendBase, 'createStack'> & {
  auth: { resources: { userPool: IUserPool } };
};

export function registerGovernanceBackend(backend: GovernanceBackendHost, httpApi: HttpApi) {
  // Renaming the stack or a table after deployment replaces the data.
  const stack = backend.createStack('GovernanceStack');
  const isSandbox = isSandboxDeployment(stack);
  const { userPool } = backend.auth.resources;

  const approvalsTable = new Table(stack, 'AdminApprovals', {
    partitionKey: { name: 'userId', type: AttributeType.STRING },
    sortKey: { name: 'requestedRole', type: AttributeType.STRING },
    ...tableDefaults(isSandbox),
  });
  approvalsTable.addGlobalSecondaryIndex({
    indexName: APPROVALS_BY_STATUS_INDEX,
    partitionKey: { name: 'status', type: AttributeType.STRING },
    sortKey: { name: 'createdAt', type: AttributeType.STRING },
  });

  const approvalsFn = createFunction(stack, 'ApprovalsFunction', isSandbox, {
    entry: fileURLToPath(new URL('./functions/approvals/handler.ts', import.meta.url)),
    environment: {
      APPROVALS_TABLE: approvalsTable.tableName,
      USER_POOL_ID: userPool.userPoolId,
    },
  });
  approvalsTable.grant(approvalsFn, 'dynamodb:Query', 'dynamodb:PutItem', 'dynamodb:UpdateItem');
  userPool.grant(approvalsFn, 'cognito-idp:AdminAddUserToGroup');
  addProtectedRoutes(stack, httpApi, 'Approvals', approvalsFn, APPROVAL_ROUTES);
}

function tableDefaults(isSandbox: boolean) {
  return {
    billingMode: BillingMode.PAY_PER_REQUEST,
    removalPolicy: isSandbox ? RemovalPolicy.DESTROY : RemovalPolicy.RETAIN,
    pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: !isSandbox },
    deletionProtection: !isSandbox,
  };
}

function createFunction(
  scope: Construct,
  id: string,
  isSandbox: boolean,
  props: { entry: string; environment: Record<string, string> },
): NodejsFunction {
  return new NodejsFunction(scope, id, {
    entry: props.entry,
    environment: { ...props.environment, NODE_OPTIONS: '--enable-source-maps' },
    handler: 'handler',
    projectRoot: REPOSITORY_ROOT,
    depsLockFilePath: DEPS_LOCK_FILE_PATH,
    runtime: Runtime.NODEJS_22_X,
    architecture: Architecture.ARM_64,
    memorySize: 256,
    timeout: Duration.seconds(10),
    logGroup: new LogGroup(scope, `${id}Logs`, {
      retention: RetentionDays.ONE_MONTH,
      removalPolicy: isSandbox ? RemovalPolicy.DESTROY : RemovalPolicy.RETAIN,
    }),
    bundling: { minify: true, sourceMap: true, bundleAwsSDK: true },
  });
}

/** Every route gets the shared API's default JWT authorizer. */
function addProtectedRoutes(
  scope: Construct,
  httpApi: HttpApi,
  name: string,
  fn: NodejsFunction,
  routeKeys: readonly string[],
): void {
  const integration = new HttpLambdaIntegration(`${name}Integration`, fn);
  for (const routeKey of routeKeys) {
    const { method, path } = parseRouteKey(routeKey);
    new HttpRoute(scope, routeKey.replace(/[^A-Za-z0-9]+/g, '-'), {
      httpApi,
      routeKey: HttpRouteKey.with(path, method),
      integration,
    });
  }
}
