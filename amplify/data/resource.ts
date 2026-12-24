import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { petModels } from './pet';

/**
 * Pawfect Data Schema (AppSync GraphQL API + Amazon DynamoDB).
 *
 * Feature models can live in their own file and be spread in here
 * (e.g. `petModels` from ./pet), so teammates' changes don't conflict.
 *
 * Feature 1 (`feat/auth-onboarding-rbac`):
 * - `AdminApproval`: queues newly registered service providers and merchants
 *   with `status: 'PENDING'` and their `requestedRole` + S3 credential path.
 * - Applicants can only create and read their own records (`allow.owner().to(['create', 'read'])`)
 *   so they cannot self-approve.
 * - Only users in the `ADMIN` Cognito group can review, approve, or reject records.
 */
const schema = a.schema({
  ...petModels,
  AdminApproval: a
    .model({
      submittedByUserId: a.string().required(),
      applicantName: a.string().required(),
      applicantEmail: a.email().required(),
      applicantPhone: a.string(),
      entityType: a.enum([
        'PROVIDER',
        'MERCHANT',
        'PRODUCT',
        'NEWS_EVENT',
        'LOST_FOUND',
      ]),
      requestedRole: a.enum([
        'VET',
        'GROOMER',
        'SITTER',
        'TRAINER',
        'MERCHANT',
      ]),
      businessOrClinicName: a.string(),
      licenseOrRegNumber: a.string(),
      credentialDocumentPath: a.string().required(),
      credentialFileName: a.string(),
      status: a.enum(['PENDING', 'APPROVED', 'REJECTED']),
      rejectionReason: a.string(),
      reviewedByAdminId: a.string(),
      reviewedAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read']),
      allow.groups(['ADMIN']).to(['create', 'read', 'update', 'delete']),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
