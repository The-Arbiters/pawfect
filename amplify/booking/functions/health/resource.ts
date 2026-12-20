import { defineFunction } from '@aws-amplify/backend';

export const healthFn = defineFunction({
  name: 'booking-health',
  entry: './handler.ts',
});
