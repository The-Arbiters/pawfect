import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { placeOrder } from './functions/placeOrder/resource';

import {
  storage,
  productImages,
  prescriptionPhotos,
} from './storage/resource';
import { getPrescriptionUploadUrl } from './functions/getPrescriptionUploadUrl/resource';

/**
 * @see https://docs.amplify.aws/react/build-a-backend/ to add storage, functions, and more
 */
export const backend = defineBackend({
  auth,
  data,
  storage,
  productImages,
  prescriptionPhotos,
  getPrescriptionUploadUrl,
  placeOrder,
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

const uploadLambda = backend.getPrescriptionUploadUrl.resources.lambda;
const prescriptionBucket = backend.prescriptionPhotos.resources.bucket;

backend.getPrescriptionUploadUrl.addEnvironment(
  'PRESCRIPTION_BUCKET_NAME',
  prescriptionBucket.bucketName
);
prescriptionBucket.grantPut(uploadLambda, 'prescriptions/*');
const tables = backend.data.resources.tables;
const placeOrderLambda = backend.placeOrder.resources.lambda;

backend.placeOrder.addEnvironment('CART_ITEM_TABLE', tables['CartItem'].tableName);
backend.placeOrder.addEnvironment('PRODUCT_TABLE', tables['Product'].tableName);
backend.placeOrder.addEnvironment('ORDER_TABLE', tables['Order'].tableName);
backend.placeOrder.addEnvironment('ORDER_ITEM_TABLE', tables['OrderItem'].tableName);

tables['CartItem'].grantReadWriteData(placeOrderLambda);
tables['Product'].grantReadWriteData(placeOrderLambda);
tables['Order'].grantWriteData(placeOrderLambda);
tables['OrderItem'].grantWriteData(placeOrderLambda);

