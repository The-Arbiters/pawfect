import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { healthFn } from './booking/functions/health/resource';
import { ApiStack } from './api/stack';

/**
 * @see https://docs.amplify.aws/react/build-a-backend/ to add storage, functions, and more
 */
const backend = defineBackend({
  auth,
  data,
  healthFn,
});

const apiStack = backend.createStack('api');
const { httpApi } = new ApiStack(apiStack, 'ApiStack', {
  healthFn: backend.healthFn.resources.lambda,
});

backend.addOutput({
  custom: {
    apiUrl: httpApi.url!,
  },
});
