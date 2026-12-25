/**
 * Education Hub Lambda functions (CDK definition only).
 *
 * Creates the two Lambdas that run the Task 2C entry files:
 * - the PUBLIC function (publicHandler.ts): read-only table access;
 * - the ADMIN function (adminHandler.ts): read and write table access.
 *
 * They are CDK NodejsFunction constructs (the same construct Amplify's
 * defineFunction uses internally), created inside the Education stack so the
 * table, functions and routes live together and stack dependencies only
 * point one way.
 *
 * Bundling uses the esbuild that is already installed. The repository has no
 * root lock file, so the lock file and the project root are given explicitly:
 * - depsLockFilePath: frontend/package-lock.json (tells CDK the project uses npm);
 * - projectRoot: the repository root (entry files must be inside it).
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import type { ITable } from 'aws-cdk-lib/aws-dynamodb';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';
import {
  EDUCATION_ADMIN_ROLE_CLAIM_ENV,
  EDUCATION_TABLE_NAME_ENV,
} from './lib/educationHandlers';

// ─── Paths ────────────────────────────────────────────────────────────────────
// The amplify folder is an ES module, so __dirname does not exist: paths are
// resolved from this file's URL instead.

/** Repository root (four folders up from this file). */
export const REPOSITORY_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

/** The only npm lock file in the repository. */
export const DEPS_LOCK_FILE_PATH = join(REPOSITORY_ROOT, 'frontend', 'package-lock.json');

export const PUBLIC_HANDLER_ENTRY = fileURLToPath(new URL('./publicHandler.ts', import.meta.url));
export const ADMIN_HANDLER_ENTRY = fileURLToPath(new URL('./adminHandler.ts', import.meta.url));

// ─── Settings ─────────────────────────────────────────────────────────────────

export const EDUCATION_PUBLIC_FUNCTION_ID = 'EducationPublicFunction';
export const EDUCATION_ADMIN_FUNCTION_ID = 'EducationAdminFunction';

export const EDUCATION_LAMBDA_RUNTIME = Runtime.NODEJS_22_X;
export const EDUCATION_LAMBDA_ARCHITECTURE = Architecture.ARM_64;
export const EDUCATION_LAMBDA_MEMORY_MB = 256;
export const EDUCATION_LAMBDA_TIMEOUT_SECONDS = 10;
export const EDUCATION_LOG_RETENTION = RetentionDays.ONE_MONTH;

/**
 * Least privilege: exactly the DynamoDB actions the repository code sends.
 * The public function only reads; the admin function also writes whole items.
 * No Scan, Delete, Update or batch actions are ever granted.
 */
export const PUBLIC_TABLE_ACTIONS: readonly string[] = ['dynamodb:GetItem', 'dynamodb:Query'];
export const ADMIN_TABLE_ACTIONS: readonly string[] = [
  'dynamodb:GetItem',
  'dynamodb:PutItem',
  'dynamodb:Query',
];

// ─── Types ────────────────────────────────────────────────────────────────────

export interface EducationFunctionsOptions {
  table: ITable;
  /** true only for `ampx sandbox`: log groups are then deleted with the stack. */
  isSandbox: boolean;
  /**
   * Name of the JWT claim holding the user's role, passed to the admin
   * function as EDUCATION_ADMIN_ROLE_CLAIM. Omit it when no final value is
   * known: the variable is then not set and the admin function refuses to
   * start (fails closed).
   */
  adminRoleClaim?: string;
}

export interface EducationFunctions {
  publicFunction: NodejsFunction;
  adminFunction: NodejsFunction;
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export function createEducationFunctions(
  scope: Construct,
  options: EducationFunctionsOptions,
): EducationFunctions {
  const { table, isSandbox, adminRoleClaim } = options;

  if (adminRoleClaim !== undefined && adminRoleClaim.trim().length === 0) {
    throw new Error('adminRoleClaim must not be blank');
  }

  const publicFunction = createFunction(scope, EDUCATION_PUBLIC_FUNCTION_ID, {
    entry: PUBLIC_HANDLER_ENTRY,
    isSandbox,
    environment: { [EDUCATION_TABLE_NAME_ENV]: table.tableName },
  });
  grantTableActions(publicFunction, table, PUBLIC_TABLE_ACTIONS);

  const adminEnvironment: Record<string, string> = { [EDUCATION_TABLE_NAME_ENV]: table.tableName };
  if (adminRoleClaim !== undefined) {
    adminEnvironment[EDUCATION_ADMIN_ROLE_CLAIM_ENV] = adminRoleClaim.trim();
  }
  const adminFunction = createFunction(scope, EDUCATION_ADMIN_FUNCTION_ID, {
    entry: ADMIN_HANDLER_ENTRY,
    isSandbox,
    environment: adminEnvironment,
  });
  grantTableActions(adminFunction, table, ADMIN_TABLE_ACTIONS);

  return { publicFunction, adminFunction };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function createFunction(
  scope: Construct,
  id: string,
  options: { entry: string; isSandbox: boolean; environment: Record<string, string> },
): NodejsFunction {
  const logGroup = new LogGroup(scope, `${id}Logs`, {
    retention: EDUCATION_LOG_RETENTION,
    removalPolicy: options.isSandbox ? RemovalPolicy.DESTROY : RemovalPolicy.RETAIN,
  });

  return new NodejsFunction(scope, id, {
    entry: options.entry,
    handler: 'handler',
    projectRoot: REPOSITORY_ROOT,
    depsLockFilePath: DEPS_LOCK_FILE_PATH,
    runtime: EDUCATION_LAMBDA_RUNTIME,
    architecture: EDUCATION_LAMBDA_ARCHITECTURE,
    memorySize: EDUCATION_LAMBDA_MEMORY_MB,
    timeout: Duration.seconds(EDUCATION_LAMBDA_TIMEOUT_SECONDS),
    logGroup,
    environment: {
      ...options.environment,
      // Stack traces point at the TypeScript source thanks to the source map.
      NODE_OPTIONS: '--enable-source-maps',
    },
    bundling: {
      format: OutputFormat.CJS,
      minify: true,
      sourceMap: true,
      // Ship the SDK version the unit tests ran against, not the runtime's copy.
      bundleAwsSDK: true,
    },
  });
}

/** Allows exactly `actions` on the table and its indexes, nothing else. */
function grantTableActions(fn: NodejsFunction, table: ITable, actions: readonly string[]): void {
  fn.addToRolePolicy(
    new PolicyStatement({
      effect: Effect.ALLOW,
      actions: [...actions],
      resources: [table.tableArn, `${table.tableArn}/index/*`],
    }),
  );
}
