import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { getPrescriptionUploadUrl } from './functions/getPrescriptionUploadUrl/resource';
import { storage, prescriptionPhotos, productImages } from './storage/resource';
import { healthFn } from './booking/functions/health/resource';
import { meFn } from './booking/functions/me/resource';
import { providersApi } from './booking/functions/providers-api/resource';
import { availabilityApi } from './booking/functions/availability-api/resource';
import { slotGenerator } from './booking/functions/slot-generator/resource';
import { placeOrder } from './functions/placeOrder/resource';
import { ApiStack } from './api/stack';
import { createBookingTables } from './booking/tables';
import {
  attachAvailabilityRoutes,
  attachProviderRoutes,
  attachSlotGeneratorSchedule,
  grantAvailabilityApi,
  grantProvidersApi,
  grantSlotGenerator,
} from './booking/routes';
import { TABLE_ENV } from './booking/core/constants';
import { registerGovernanceBackend } from './governance/governanceBackend';
import { ADMIN_ROLE_CLAIM, registerEducationBackend } from './engagement/functions/education/educationBackend';

const backend = defineBackend({
  auth,
  data,
  storage,
  prescriptionPhotos,
  getPrescriptionUploadUrl,
  placeOrder,
  productImages,
  healthFn,
  meFn,
  providersApi,
  availabilityApi,
  slotGenerator,
});

// Signed-in users take the IAM role of their Cognito group, but owner-scoped S3 rules
// (allow.entity) are only on the default authenticated role. So only ADMIN keeps its own role.
for (const [name, { cfnUserGroup }] of Object.entries(backend.auth.resources.groups)) {
  if (name === 'ADMIN') {
    cfnUserGroup.precedence = 0; // lowest wins: admins are also in PET_OWNER
  } else {
    cfnUserGroup.roleArn = undefined;
    cfnUserGroup.precedence = 10;
  }
}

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

// Phase 5: Providers API Lambda wiring (env vars, least-privilege IAM, and routes)
const providersLambda = backend.providersApi.resources.lambda;
backend.providersApi.addEnvironment(
  TABLE_ENV.TENANTS,
  bookingTables.tenantsTable.tableName,
);
backend.providersApi.addEnvironment(
  TABLE_ENV.PROVIDERS,
  bookingTables.providersTable.tableName,
);
grantProvidersApi(bookingTables, providersLambda);
attachProviderRoutes(httpApi, providersLambda);

// Phase 6: Availability API & Daily Slot Generator
for (const fn of [backend.availabilityApi, backend.slotGenerator]) {
  fn.addEnvironment(TABLE_ENV.PROVIDERS, bookingTables.providersTable.tableName);
  fn.addEnvironment(TABLE_ENV.SLOTS, bookingTables.slotsTable.tableName);
}
const availabilityLambda = backend.availabilityApi.resources.lambda;
grantAvailabilityApi(bookingTables, availabilityLambda);
attachAvailabilityRoutes(httpApi, availabilityLambda);
const slotGeneratorLambda = backend.slotGenerator.resources.lambda;
grantSlotGenerator(bookingTables, slotGeneratorLambda);
attachSlotGeneratorSchedule(slotGeneratorLambda);

// Education Hub: its own stack, table and Lambdas; routes attach to the shared API above.
registerEducationBackend(backend, {
  sharedApi: { httpApi, authorizer: httpApi.defaultAuthorizer },
  adminRoleClaim: ADMIN_ROLE_CLAIM,
  includeProposedRoutes: true,
});

// Admin Governance: applications, lost & found, news & events.
registerGovernanceBackend(backend, httpApi);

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
