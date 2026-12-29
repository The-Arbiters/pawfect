import { defineFunction } from '@aws-amplify/backend';

export const providersApi = defineFunction({
  name: 'booking-providers-api',
  entry: './handler.ts',
  timeoutSeconds: 15,
});