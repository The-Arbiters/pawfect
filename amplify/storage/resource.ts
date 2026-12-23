import { defineStorage } from '@aws-amplify/backend';

/**
 * S3 bucket for the Medical Vault.
 * {entity_id} is the signed-in user's identity ID, so each user can only
 * touch files in their own folder.
 */
export const storage = defineStorage({
  name: 'pawfectMedicalVault',
  access: (allow) => ({
    'pet-photos/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});
