/**
 * Unit tests for the Education Hub DynamoDB table definition.
 *
 * Each test builds an in-memory CDK App and Stack and inspects the
 * synthesized CloudFormation template with aws-cdk-lib/assertions. Nothing is
 * deployed and no AWS credentials are used. Only `describe`, `it` and
 * `expect` are used from Vitest.
 */
import { describe, expect, it } from 'vitest';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { Table } from 'aws-cdk-lib/aws-dynamodb';
import type { QueryCommand } from '@aws-sdk/lib-dynamodb';
import {
  EDUCATION_TABLE_CONSTRUCT_ID,
  createEducationTable,
} from '../../educationTable';
import {
  CATEGORY_CREATED_AT_ATTRIBUTE,
  DynamoEducationRepository,
  EDUCATION_STATUS_CATEGORY_INDEX,
  type EducationDocumentClient,
} from '../../lib/dynamoEducationRepository';

// ─── Helpers ──────────────────────────────────────────────────────────────────

interface SynthesizedTable {
  logicalId: string;
  // CloudFormation resource as plain JSON: loosely typed on purpose.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resource: any;
  table: Table;
  template: Template;
}

/** Creates the table in a fresh stack and returns its single template resource. */
function synthesizeTable(isSandbox: boolean): SynthesizedTable {
  const app = new App();
  const stack = new Stack(app, 'TestStack');
  const table = createEducationTable(stack, { isSandbox });
  const template = Template.fromStack(stack);
  const tables = template.findResources('AWS::DynamoDB::Table');
  const logicalIds = Object.keys(tables);
  expect(logicalIds).toHaveLength(1);
  const logicalId = logicalIds[0];
  return { logicalId, resource: tables[logicalId], table, template };
}

// ─── Structure (same for every deployment type) ──────────────────────────────

describe('createEducationTable: structure', () => {
  it('creates exactly one DynamoDB table', () => {
    const { template } = synthesizeTable(false);
    template.resourceCountIs('AWS::DynamoDB::Table', 1);
  });

  it('uses the construct ID "EducationalContent"', () => {
    expect(EDUCATION_TABLE_CONSTRUCT_ID).toBe('EducationalContent');
    const { logicalId } = synthesizeTable(false);
    expect(logicalId.startsWith('EducationalContent')).toBe(true);
  });

  it('does not set a physical table name (CloudFormation generates it)', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.Properties.TableName).toBeUndefined();
  });

  it('uses contentId as the only primary key (no sort key)', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.Properties.KeySchema).toEqual([
      { AttributeName: 'contentId', KeyType: 'HASH' },
    ]);
  });

  it('defines exactly the three key attributes, all strings', () => {
    const { resource } = synthesizeTable(false);
    const definitions = resource.Properties.AttributeDefinitions as Array<{
      AttributeName: string;
      AttributeType: string;
    }>;
    const sorted = [...definitions].sort((a, b) => a.AttributeName.localeCompare(b.AttributeName));
    expect(sorted).toEqual([
      { AttributeName: CATEGORY_CREATED_AT_ATTRIBUTE, AttributeType: 'S' },
      { AttributeName: 'contentId', AttributeType: 'S' },
      { AttributeName: 'status', AttributeType: 'S' },
    ]);
  });

  it('creates the status/category GSI with status HASH, categoryCreatedAt RANGE and ALL projection', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.Properties.GlobalSecondaryIndexes).toEqual([
      {
        IndexName: EDUCATION_STATUS_CATEGORY_INDEX,
        KeySchema: [
          { AttributeName: 'status', KeyType: 'HASH' },
          { AttributeName: CATEGORY_CREATED_AT_ATTRIBUTE, KeyType: 'RANGE' },
        ],
        Projection: { ProjectionType: 'ALL' },
      },
    ]);
  });

  it('matches the index and attribute names the DynamoDB repository queries', async () => {
    expect(EDUCATION_STATUS_CATEGORY_INDEX).toBe('GSI-ByStatusCategory');
    expect(CATEGORY_CREATED_AT_ATTRIBUTE).toBe('categoryCreatedAt');

    // Record the query the repository really sends (no AWS: the client is a stub).
    const sent: QueryCommand[] = [];
    const repository = new DynamoEducationRepository({
      client: {
        send: async (command: unknown) => {
          sent.push(command as QueryCommand);
          return { Items: [] };
        },
      } as EducationDocumentClient,
      tableName: 'unused',
    });
    await repository.listByStatus('PUBLISHED', 'VACCINATION');
    expect(sent).toHaveLength(1);
    const query = sent[0].input;

    const { resource } = synthesizeTable(false);
    const index = resource.Properties.GlobalSecondaryIndexes[0];
    expect(query.IndexName).toBe(index.IndexName);
    expect(query.ExpressionAttributeNames).toEqual({
      '#status': index.KeySchema[0].AttributeName,
      '#sk': index.KeySchema[1].AttributeName,
    });
  });

  it('uses on-demand (PAY_PER_REQUEST) billing with no provisioned throughput', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.Properties.BillingMode).toBe('PAY_PER_REQUEST');
    expect(resource.Properties.ProvisionedThroughput).toBeUndefined();
    expect(resource.Properties.GlobalSecondaryIndexes[0].ProvisionedThroughput).toBeUndefined();
  });

  it('adds no streams or TTL', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.Properties.StreamSpecification).toBeUndefined();
    expect(resource.Properties.TimeToLiveSpecification).toBeUndefined();
  });

  it('returns the Table construct created in the given scope', () => {
    const app = new App();
    const stack = new Stack(app, 'TestStack');
    const table = createEducationTable(stack, { isSandbox: true });
    expect(table).toBeInstanceOf(Table);
    expect(table.node.scope).toBe(stack);
    expect(table.node.id).toBe(EDUCATION_TABLE_CONSTRUCT_ID);
  });
});

// ─── Deployment-type settings ─────────────────────────────────────────────────

describe('createEducationTable: sandbox settings', () => {
  it('is deleted with the stack (DeletionPolicy and UpdateReplacePolicy Delete)', () => {
    const { resource } = synthesizeTable(true);
    expect(resource.DeletionPolicy).toBe('Delete');
    expect(resource.UpdateReplacePolicy).toBe('Delete');
  });

  it('disables point-in-time recovery', () => {
    const { resource } = synthesizeTable(true);
    expect(resource.Properties.PointInTimeRecoverySpecification).toEqual({
      PointInTimeRecoveryEnabled: false,
    });
  });

  it('disables deletion protection', () => {
    const { resource } = synthesizeTable(true);
    expect(resource.Properties.DeletionProtectionEnabled).toBe(false);
  });
});

describe('createEducationTable: branch/standalone settings', () => {
  it('is retained (DeletionPolicy and UpdateReplacePolicy Retain)', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.DeletionPolicy).toBe('Retain');
    expect(resource.UpdateReplacePolicy).toBe('Retain');
  });

  it('enables point-in-time recovery', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.Properties.PointInTimeRecoverySpecification).toEqual({
      PointInTimeRecoveryEnabled: true,
    });
  });

  it('enables deletion protection', () => {
    const { resource } = synthesizeTable(false);
    expect(resource.Properties.DeletionProtectionEnabled).toBe(true);
  });
});
