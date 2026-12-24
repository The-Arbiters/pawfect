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
  isDefault: true,
  access: (allow) => ({
    'credentials/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['ADMIN']).to(['read']),
    ],
  }),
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


/**
 * Private prescription photos bucket (Lambda-only).
 * - No client-side read/write rules.
 */
export const prescriptionPhotos = defineStorage({
  name: 'prescriptionPhotos',
  access: () => ({}),
});
