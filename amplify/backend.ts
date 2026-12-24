import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import {
  storage,
  productImages,
  prescriptionPhotos,
} from './storage/resource';

/**
 * @see https://docs.amplify.aws/react/build-a-backend/ to add storage, functions, and more
 */
export const backend = defineBackend({
  auth,
  data,
  storage,
  productImages,
  prescriptionPhotos,
});

const prescriptionCfnBucket =
  backend.prescriptionPhotos.resources.cfnResources.cfnBucket;

prescriptionCfnBucket.lifecycleConfiguration = {
  rules: [
    {
      id: 'ExpirePrescriptionPhotosAfter30Days',
      prefix: 'prescriptions/',
      status: 'Enabled',
      expirationInDays: 30,
    },
  ],
};


