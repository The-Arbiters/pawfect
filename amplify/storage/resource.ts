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
 *
 * `lost-found-photos/{entity_id}/*`:
 * - Reporters manage their own photos; anyone can open one by its exact path.
 * - `get`, not `read`: `read` also lets visitors list photos of unreviewed reports.
 * - ADMIN has its own IAM role, so it needs `write` to post a report with a photo.
 */
export const storage = defineStorage({
  name: 'pawfectStorage',
  isDefault: true,
  access: (allow) => ({
    'credentials/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['ADMIN']).to(['read']),
    ],
    'pet-photos/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
    'lost-found-photos/{entity_id}/*': [
      allow.entity('identity').to(['get', 'write', 'delete']),
      allow.guest.to(['get']),
      allow.authenticated.to(['get']),
      allow.groups(['ADMIN']).to(['get', 'write']),
    ],
  }),
});

/**
 * Private prescription photos bucket (Lambda-only).
 * - No client-side read/write rules.
 */
export const prescriptionPhotos = defineStorage({
  name: 'prescriptionPhotos',
  access: () => ({}),
});

/**
 * Public product images bucket.
 * - Anyone (guests and signed-in users) can read `product-images/*`.
 * - Signed-in sellers can upload, read, and delete inside their own folder.
 */
export const productImages = defineStorage({
  name: 'productImages',
  access: (allow) => ({
    'product-images/{entity_id}/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read']),
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});
