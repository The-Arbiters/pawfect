import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { healthFn } from './booking/functions/health/resource';
import { meFn } from './booking/functions/me/resource';
import { providersApi } from './booking/functions/providers-api/resource';
import { ApiStack } from './api/stack';
import { createBookingTables } from './booking/tables';
import { attachProviderRoutes } from './booking/routes';
import { TABLE_ENV } from './booking/core/constants';
import { registerGovernanceBackend } from './governance/governanceBackend';
import { ADMIN_ROLE_CLAIM, registerEducationBackend } from './engagement/functions/education/educationBackend';

const backend = defineBackend({
  auth,
  data,
  storage,
  healthFn,
  meFn,
  providersApi,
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
bookingTables.tenantsTable.grant(
  providersLambda,
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
);
bookingTables.providersTable.grant(
  providersLambda,
  'dynamodb:GetItem',
  'dynamodb:Query',
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
);
attachProviderRoutes(httpApi, providersLambda);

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