import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { healthFn } from './booking/functions/health/resource';
import { meFn } from './booking/functions/me/resource';
import { ApiStack } from './api/stack';
import { createBookingTables } from './booking/tables';
import { registerEducationBackend } from './engagement/functions/education/educationBackend';

/**
 * @see https://docs.amplify.aws/react/build-a-backend/ to add storage, functions, and more
 */
const backend = defineBackend({
  auth,
  data,
  storage,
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

// Education Hub: its own stack, table and Lambdas (plus a temporary API in sandbox).
registerEducationBackend(backend);
