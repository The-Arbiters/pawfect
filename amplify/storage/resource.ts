import { defineStorage } from '@aws-amplify/backend';

/**
 * Shared S3 storage for Pawfect.
 *
 * `credentials/{entity_id}/*`:
 * - Authenticated applicants can upload, view, and delete only their own
 *   verification documents (scoped by Cognito Identity Pool identityId).
 * - System Administrators (`ADMIN` Cognito group) can read all submitted
 *   credentials for verification review.
 */
export const storage = defineStorage({
  name: 'pawfectStorage',
  access: (allow) => ({
    'credentials/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['ADMIN']).to(['read']),
    ],
  }),
});
