/**
 * Lambda entry point: Education Hub PUBLIC routes.
 *   GET /v1/education
 *   GET /v1/education/{contentId}
 *
 * Runs once per Lambda instance: creates the DynamoDB client (no network
 * call) and the service, which are reused while the instance stays warm.
 * Throws at startup if EDUCATION_TABLE_NAME is not set.
 *
 * The Education CDK code sets EDUCATION_TABLE_NAME and grants this function
 * READ-ONLY access to the table. All logic lives in lib/educationHandlers.ts.
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { createEducationServiceFromEnvironment, createPublicHandler } from './lib/educationHandlers';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const service = createEducationServiceFromEnvironment(process.env, client);

export const handler = createPublicHandler({ service });
