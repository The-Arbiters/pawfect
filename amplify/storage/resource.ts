import { defineStorage } from '@aws-amplify/backend';

/**
 * Shared S3 storage for Pawfect. {entity_id} is the signed-in user's
 * Cognito Identity Pool identityId, so each user only touches their own folder.
 *
 * `credentials/{entity_id}/*`:
 * - Authenticated applicants can upload, view, and delete only their own
 *   verification documents.
 * - System Administrators (`ADMIN` Cognito group) can read all submitted
 *   credentials for verification review.
 *
 * `pet-photos/{entity_id}/*` (Medical Vault):
 * - Pet owners can upload, view, and delete only their own pet photos.
 */
export const storage = defineStorage({
  name: 'pawfectStorage',
  access: (allow) => ({
    'credentials/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['ADMIN']).to(['read']),
    ],
    'pet-photos/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});
