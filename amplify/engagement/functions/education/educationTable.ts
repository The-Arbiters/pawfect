/**
 * DynamoDB table for Education Hub articles (CDK definition only).
 *
 * This file knows nothing about Amplify: it receives a scope and a flag that
 * says whether the deployment is a disposable sandbox. Amplify-specific wiring
 * lives in educationBackend.ts.
 *
 * The index name and the sort-key attribute name are imported from the
 * DynamoDB repository so the table and the code that queries it can never
 * drift apart.
 */
import { RemovalPolicy } from 'aws-cdk-lib';
import { AttributeType, BillingMode, ProjectionType, Table } from 'aws-cdk-lib/aws-dynamodb';
import type { Construct } from 'constructs';
import {
  CATEGORY_CREATED_AT_ATTRIBUTE,
  EDUCATION_STATUS_CATEGORY_INDEX,
} from './lib/dynamoEducationRepository';

/**
 * CDK construct ID of the table. Changing it after the first deployment makes
 * CloudFormation replace the table, so treat it as permanent.
 */
export const EDUCATION_TABLE_CONSTRUCT_ID = 'EducationalContent';

export interface EducationTableOptions {
  /** true only for `ampx sandbox` deployments. */
  isSandbox: boolean;
}

/**
 * Creates the Education Hub table and its status/category index.
 *
 * - Sandbox: the table is deleted with the sandbox, no point-in-time
 *   recovery, no deletion protection.
 * - Branch / standalone: the table is retained, point-in-time recovery and
 *   deletion protection are on.
 *
 * No physical table name is set: CloudFormation generates a unique one for
 * every environment.
 */
export function createEducationTable(scope: Construct, options: EducationTableOptions): Table {
  const { isSandbox } = options;

  const table = new Table(scope, EDUCATION_TABLE_CONSTRUCT_ID, {
    // `contentId` is the EducationArticle field used as the primary key.
    partitionKey: { name: 'contentId', type: AttributeType.STRING },
    billingMode: BillingMode.PAY_PER_REQUEST,
    removalPolicy: isSandbox ? RemovalPolicy.DESTROY : RemovalPolicy.RETAIN,
    pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: !isSandbox },
    deletionProtection: !isSandbox,
  });

  table.addGlobalSecondaryIndex({
    indexName: EDUCATION_STATUS_CATEGORY_INDEX,
    // `status` is the EducationArticle field the repository queries by.
    partitionKey: { name: 'status', type: AttributeType.STRING },
    sortKey: { name: CATEGORY_CREATED_AT_ATTRIBUTE, type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  return table;
}
