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
import { healthFn } from './booking/functions/health/resource';
import { meFn } from './booking/functions/me/resource';
import { ApiStack } from './api/stack';
import { createBookingTables } from './booking/tables';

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
  healthFn,
  meFn,
});

// Phase 3: Booking DynamoDB Tables Stack
const bookingStack = backend.createStack('BookingStack');
const bookingTables = createBookingTables(bookingStack);

// Phase 1 & 2: Shared HTTP API Stack
const apiStack = backend.createStack('api');
const { httpApi } = new ApiStack(apiStack, 'ApiStack', {
  healthFn: backend.healthFn.resources.lambda,
  meFn: backend.meFn.resources.lambda,
  userPool: backend.auth.resources.userPool,
  userPoolClient: backend.auth.resources.userPoolClient,
});

backend.addOutput({
  custom: {
    apiUrl: httpApi.url!,
    tenantsTableName: bookingTables.tenantsTable.tableName,
    providersTableName: bookingTables.providersTable.tableName,
    slotsTableName: bookingTables.slotsTable.tableName,
    appointmentsTableName: bookingTables.appointmentsTable.tableName,
  },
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
