/**
 * Unit tests for the Education Hub Lambda functions (CDK definition).
 *
 * Most tests skip esbuild with the CDK context `aws:cdk:bundling-stacks: []`
 * so they stay fast; entry-file and lock-file checks still run. One test
 * really bundles both entry files with the installed esbuild, writing only
 * to a temporary folder outside the repository. Nothing is deployed.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { createEducationTable } from '../../educationTable';
import {
  ADMIN_HANDLER_ENTRY,
  ADMIN_TABLE_ACTIONS,
  DEPS_LOCK_FILE_PATH,
  EDUCATION_ADMIN_FUNCTION_ID,
  EDUCATION_PUBLIC_FUNCTION_ID,
  PUBLIC_HANDLER_ENTRY,
  PUBLIC_TABLE_ACTIONS,
  REPOSITORY_ROOT,
  createEducationFunctions,
} from '../../educationFunctions';
import {
  EDUCATION_ADMIN_ROLE_CLAIM_ENV,
  EDUCATION_TABLE_NAME_ENV,
} from '../../lib/educationHandlers';

// ─── Helpers ──────────────────────────────────────────────────────────────────

interface Built {
  template: Template;
  tableLogicalId: string;
  publicFn: any;
  adminFn: any;
  publicLogicalId: string;
  adminLogicalId: string;
}

/** Builds table + functions in one stack with bundling skipped. */
function build(options: { isSandbox?: boolean; adminRoleClaim?: string } = {}): Built {
  const app = new App({ context: { 'aws:cdk:bundling-stacks': [] } });
  const stack = new Stack(app, 'EducationStack');
  const isSandbox = options.isSandbox ?? false;
  const table = createEducationTable(stack, { isSandbox });
  const fns = createEducationFunctions(stack, { table, isSandbox, adminRoleClaim: options.adminRoleClaim });

  const template = Template.fromStack(stack);
  const tableLogicalId = stack.getLogicalId(table.node.defaultChild as any);
  const publicLogicalId = stack.getLogicalId(fns.publicFunction.node.defaultChild as any);
  const adminLogicalId = stack.getLogicalId(fns.adminFunction.node.defaultChild as any);
  const functions = template.findResources('AWS::Lambda::Function');
  return {
    template,
    tableLogicalId,
    publicFn: functions[publicLogicalId],
    adminFn: functions[adminLogicalId],
    publicLogicalId,
    adminLogicalId,
  };
}

/** All IAM statements attached to the role of the given function. */
function statementsFor(built: Built, functionResource: any): any[] {
  const roleLogicalId = functionResource.Properties.Role['Fn::GetAtt'][0];
  const policies = Object.values(built.template.findResources('AWS::IAM::Policy')) as any[];
  return policies
    .filter((policy) => policy.Properties.Roles.some((role: any) => role.Ref === roleLogicalId))
    .flatMap((policy) => policy.Properties.PolicyDocument.Statement);
}

function asArray<T>(value: T | T[]): T[] {
  return Array.isArray(value) ? value : [value];
}

// ─── Paths ────────────────────────────────────────────────────────────────────

describe('paths', () => {
  it('point at the repository root, the frontend lock file and both entry files', () => {
    expect(existsSync(join(REPOSITORY_ROOT, 'amplify', 'backend.ts'))).toBe(true);
    expect(DEPS_LOCK_FILE_PATH).toBe(join(REPOSITORY_ROOT, 'frontend', 'package-lock.json'));
    expect(existsSync(DEPS_LOCK_FILE_PATH)).toBe(true);
    expect(existsSync(PUBLIC_HANDLER_ENTRY)).toBe(true);
    expect(existsSync(ADMIN_HANDLER_ENTRY)).toBe(true);
    expect(PUBLIC_HANDLER_ENTRY.endsWith('publicHandler.ts')).toBe(true);
    expect(ADMIN_HANDLER_ENTRY.endsWith('adminHandler.ts')).toBe(true);
  });
});

// ─── Function configuration ───────────────────────────────────────────────────

describe('createEducationFunctions: Lambda configuration', () => {
  it('creates exactly two Lambda functions', () => {
    build().template.resourceCountIs('AWS::Lambda::Function', 2);
  });

  it('uses the approved construct IDs', () => {
    const built = build();
    expect(built.publicLogicalId.startsWith(EDUCATION_PUBLIC_FUNCTION_ID)).toBe(true);
    expect(built.adminLogicalId.startsWith(EDUCATION_ADMIN_FUNCTION_ID)).toBe(true);
  });

  it.each(['publicFn', 'adminFn'] as const)('%s: Node.js 22, ARM64, 256 MB, 10 s, index.handler', (key) => {
    const fn = build()[key];
    expect(fn.Properties.Runtime).toBe('nodejs22.x');
    expect(fn.Properties.Architectures).toEqual(['arm64']);
    expect(fn.Properties.MemorySize).toBe(256);
    expect(fn.Properties.Timeout).toBe(10);
    expect(fn.Properties.Handler).toBe('index.handler');
  });

  it.each([true, false])('gives each function its own one-month log group (sandbox: %s)', (isSandbox) => {
    const built = build({ isSandbox });
    const logGroups = built.template.findResources('AWS::Logs::LogGroup');
    expect(Object.keys(logGroups)).toHaveLength(2);
    for (const logGroup of Object.values(logGroups) as any[]) {
      expect(logGroup.Properties.RetentionInDays).toBe(30);
      expect(logGroup.DeletionPolicy).toBe(isSandbox ? 'Delete' : 'Retain');
    }
    const used = [built.publicFn, built.adminFn].map((fn) => fn.Properties.LoggingConfig.LogGroup.Ref);
    expect(used.sort()).toEqual(Object.keys(logGroups).sort());
  });
});

// ─── Environment ──────────────────────────────────────────────────────────────

describe('createEducationFunctions: environment variables', () => {
  it('passes the table name (a reference, not a hard-coded name) to both functions', () => {
    const built = build();
    for (const fn of [built.publicFn, built.adminFn]) {
      expect(fn.Properties.Environment.Variables[EDUCATION_TABLE_NAME_ENV]).toEqual({ Ref: built.tableLogicalId });
      expect(fn.Properties.Environment.Variables.NODE_OPTIONS).toBe('--enable-source-maps');
    }
  });

  it('never gives the public function a role claim', () => {
    const built = build({ adminRoleClaim: 'cognito:groups' });
    expect(built.publicFn.Properties.Environment.Variables).toEqual({
      [EDUCATION_TABLE_NAME_ENV]: { Ref: built.tableLogicalId },
      NODE_OPTIONS: '--enable-source-maps',
    });
  });

  it('sets EDUCATION_ADMIN_ROLE_CLAIM on the admin function only when a claim is given', () => {
    const withClaim = build({ adminRoleClaim: '  custom:role  ' });
    expect(withClaim.adminFn.Properties.Environment.Variables[EDUCATION_ADMIN_ROLE_CLAIM_ENV]).toBe('custom:role');

    const withoutClaim = build();
    expect(withoutClaim.adminFn.Properties.Environment.Variables).toEqual({
      [EDUCATION_TABLE_NAME_ENV]: { Ref: withoutClaim.tableLogicalId },
      NODE_OPTIONS: '--enable-source-maps',
    });
  });

  it('rejects a blank admin role claim', () => {
    expect(() => build({ adminRoleClaim: '   ' })).toThrow('adminRoleClaim must not be blank');
  });
});

// ─── IAM ──────────────────────────────────────────────────────────────────────

describe('createEducationFunctions: least-privilege IAM', () => {
  function tableStatement(built: Built, fn: any) {
    const statements = statementsFor(built, fn).filter((s) =>
      asArray(s.Action).some((action: string) => action.startsWith('dynamodb:')),
    );
    expect(statements).toHaveLength(1);
    return statements[0];
  }

  function expectTableResources(built: Built, statement: any) {
    expect(statement.Resource).toEqual([
      { 'Fn::GetAtt': [built.tableLogicalId, 'Arn'] },
      { 'Fn::Join': ['', [{ 'Fn::GetAtt': [built.tableLogicalId, 'Arn'] }, '/index/*']] },
    ]);
  }

  it('public function: exactly GetItem and Query on the table and its indexes', () => {
    const built = build();
    const statement = tableStatement(built, built.publicFn);
    expect(statement.Effect).toBe('Allow');
    expect([...asArray(statement.Action)].sort()).toEqual([...PUBLIC_TABLE_ACTIONS].sort());
    expect([...asArray(statement.Action)].sort()).toEqual(['dynamodb:GetItem', 'dynamodb:Query']);
    expectTableResources(built, statement);
  });

  it('admin function: exactly GetItem, PutItem and Query on the table and its indexes', () => {
    const built = build();
    const statement = tableStatement(built, built.adminFn);
    expect(statement.Effect).toBe('Allow');
    expect([...asArray(statement.Action)].sort()).toEqual([...ADMIN_TABLE_ACTIONS].sort());
    expect([...asArray(statement.Action)].sort()).toEqual([
      'dynamodb:GetItem',
      'dynamodb:PutItem',
      'dynamodb:Query',
    ]);
    expectTableResources(built, statement);
  });

  it('grants no Scan, Delete, Update, batch, wildcard action or "*" resource to either function', () => {
    const built = build();
    for (const fn of [built.publicFn, built.adminFn]) {
      for (const statement of statementsFor(built, fn)) {
        for (const action of asArray(statement.Action) as string[]) {
          expect(action).not.toMatch(/Scan|Delete|Update|Batch|\*/);
        }
        expect(asArray(statement.Resource)).not.toContain('*');
      }
    }
  });

  it('gives the two functions separate roles', () => {
    const built = build();
    expect(built.publicFn.Properties.Role).not.toEqual(built.adminFn.Properties.Role);
  });
});

// ─── Real bundling (esbuild actually runs) ────────────────────────────────────

describe('createEducationFunctions: real bundling with the installed esbuild', () => {
  const outdir = mkdtempSync(join(tmpdir(), 'education-bundling-'));

  afterAll(() => {
    rmSync(outdir, { recursive: true, force: true });
  });

  it(
    'bundles both entry files into index.js with the AWS SDK included',
    () => {
      const app = new App({ outdir });
      const stack = new Stack(app, 'EducationBundlingStack');
      const table = createEducationTable(stack, { isSandbox: true });
      createEducationFunctions(stack, { table, isSandbox: true, adminRoleClaim: 'cognito:groups' });
      app.synth();

      const assetDirs = readdirSync(outdir).filter(
        (name) => name.startsWith('asset.') && existsSync(join(outdir, name, 'index.js')),
      );
      expect(assetDirs).toHaveLength(2);

      for (const dir of assetDirs) {
        const code = readFileSync(join(outdir, dir, 'index.js'), 'utf-8');
        // Our handler code is in the bundle (a string literal survives minification)...
        expect(code).toContain('Education request failed');
        // ...and so is the DynamoDB client (its service identifier), so nothing relies on the runtime SDK.
        expect(code).toContain('DynamoDB_20120810');
        expect(existsSync(join(outdir, dir, 'index.js.map'))).toBe(true);
      }

      const bundles = assetDirs.map((dir) => readFileSync(join(outdir, dir, 'index.js'), 'utf-8'));
      // One bundle is the admin entry (reads the role-claim variable), one is public.
      expect(bundles.filter((code) => code.includes(EDUCATION_ADMIN_ROLE_CLAIM_ENV))).toHaveLength(1);
    },
    180_000,
  );
});
