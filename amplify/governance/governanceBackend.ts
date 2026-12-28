/**
 * Admin Governance: its own stack, tables and Lambdas. Routes attach to the
 * team's shared HTTP API, so amplify/backend.ts only needs one call.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BackendBase } from '@aws-amplify/backend';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import {
  HttpMethod,
  HttpNoneAuthorizer,
  HttpRoute,
  HttpRouteKey,
  type HttpApi,
} from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import type { IUserPool } from 'aws-cdk-lib/aws-cognito';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';
import { APPROVALS_BY_STATUS_INDEX, APPROVAL_ROUTES } from './functions/approvals/types';
import {
  COMMUNITY_PROTECTED_ROUTES,
  COMMUNITY_PUBLIC_ROUTES,
  NEWS_BY_TYPE_INDEX,
  REPORTS_BY_REPORTER_INDEX,
  REPORTS_BY_STATUS_INDEX,
} from './functions/community/types';

/** Repository root (two folders up from amplify/governance/governanceBackend.ts). */
const REPOSITORY_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DEPS_LOCK_FILE_PATH = join(REPOSITORY_ROOT, 'frontend', 'package-lock.json');
const AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY = 'amplify-backend-type';

export function isSandboxDeployment(scope: Construct): boolean {
  return scope.node.tryGetContext(AMPLIFY_DEPLOYMENT_TYPE_CONTEXT_KEY) === 'sandbox';
}

export function parseRouteKey(routeKey: string): { method: HttpMethod; path: string } {
  const [methodText, path, ...rest] = routeKey.split(' ');
  const method = (HttpMethod as Record<string, string>)[methodText];
  if (method === undefined || path === undefined || !path.startsWith('/') || rest.length > 0) {
    throw new Error(`Invalid route key: ${routeKey}`);
  }
  return { method: method as HttpMethod, path };
}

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
  addRoutes(stack, httpApi, 'Approvals', approvalsFn, APPROVAL_ROUTES);

  const reportsTable = new Table(stack, 'LostAndFound', {
    partitionKey: { name: 'reportId', type: AttributeType.STRING },
    ...tableDefaults(isSandbox),
  });
  reportsTable.addGlobalSecondaryIndex({
    indexName: REPORTS_BY_STATUS_INDEX,
    partitionKey: { name: 'status', type: AttributeType.STRING },
    sortKey: { name: 'createdAt', type: AttributeType.STRING },
  });
  reportsTable.addGlobalSecondaryIndex({
    indexName: REPORTS_BY_REPORTER_INDEX,
    partitionKey: { name: 'reporterId', type: AttributeType.STRING },
    sortKey: { name: 'createdAt', type: AttributeType.STRING },
  });

  const newsTable = new Table(stack, 'NewsAndEvents', {
    partitionKey: { name: 'newsId', type: AttributeType.STRING },
    ...tableDefaults(isSandbox),
  });
  newsTable.addGlobalSecondaryIndex({
    indexName: NEWS_BY_TYPE_INDEX,
    partitionKey: { name: 'type', type: AttributeType.STRING },
    sortKey: { name: 'createdAt', type: AttributeType.STRING },
  });

  // Separate from the approvals Lambda: public code must not be able to grant roles.
  const communityFn = createFunction(stack, 'CommunityFunction', isSandbox, {
    entry: fileURLToPath(new URL('./functions/community/handler.ts', import.meta.url)),
    environment: {
      LOST_FOUND_TABLE: reportsTable.tableName,
      NEWS_TABLE: newsTable.tableName,
    },
  });
  reportsTable.grant(communityFn, 'dynamodb:Query', 'dynamodb:PutItem', 'dynamodb:UpdateItem');
  newsTable.grant(
    communityFn,
    'dynamodb:Query',
    'dynamodb:PutItem',
    'dynamodb:UpdateItem',
    'dynamodb:DeleteItem',
  );
  addRoutes(stack, httpApi, 'Community', communityFn, COMMUNITY_PROTECTED_ROUTES);
  addRoutes(
    stack,
    httpApi,
    'CommunityPublic',
    communityFn,
    COMMUNITY_PUBLIC_ROUTES,
    new HttpNoneAuthorizer(),
  );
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

/** Without an authorizer argument, routes get the shared API's default JWT authorizer. */
function addRoutes(
  scope: Construct,
  httpApi: HttpApi,
  name: string,
  fn: NodejsFunction,
  routeKeys: readonly string[],
  authorizer?: HttpNoneAuthorizer,
): void {
  const integration = new HttpLambdaIntegration(`${name}Integration`, fn);
  for (const routeKey of routeKeys) {
    const { method, path } = parseRouteKey(routeKey);
    new HttpRoute(scope, routeKey.replace(/[^A-Za-z0-9]+/g, '-'), {
      httpApi,
      routeKey: HttpRouteKey.with(path, method),
      integration,
      authorizer,
    });
  }
}
