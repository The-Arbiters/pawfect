import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { healthFn } from './booking/functions/health/resource';
import { meFn } from './booking/functions/me/resource';
import { ApiStack } from './api/stack';

/**
 * @see https://docs.amplify.aws/react/build-a-backend/ to add storage, functions, and more
 */
const backend = defineBackend({
  auth,
  data,
  healthFn,
  meFn,
});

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
  },
});