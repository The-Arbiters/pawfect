/**
 * Lambda entry point: Education Hub ADMIN routes (SYSTEM_ADMIN only).
 *   POST /education
 *   PUT  /education/{contentId}
 *   GET  /admin/education                    (proposed extension)
 *   POST /education/{contentId}/archive      (proposed extension)
 *   POST /education/{contentId}/republish    (proposed extension)
 * The three proposed extensions need team approval before Task 2D wires them.
 *
 * Runs once per Lambda instance: creates the DynamoDB client (no network
 * call) and the service. Throws at startup (fails closed) if
 * EDUCATION_TABLE_NAME or EDUCATION_ADMIN_ROLE_CLAIM is not set.
 *
 * Task 2D registers this function behind the shared JWT authorizer, sets both
 * variables and grants read/write table access. All logic lives in
 * lib/educationHandlers.ts.
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import {
  EDUCATION_ADMIN_ROLE_CLAIM_ENV,
  createAdminHandler,
  createEducationServiceFromEnvironment,
  readRequiredEnv,
} from './lib/educationHandlers';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const service = createEducationServiceFromEnvironment(process.env, client);
const roleClaimName = readRequiredEnv(process.env, EDUCATION_ADMIN_ROLE_CLAIM_ENV);

export const handler = createAdminHandler({ service, roleClaimName });
