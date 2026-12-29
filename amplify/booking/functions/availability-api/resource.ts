import { defineFunction } from '@aws-amplify/backend';

// 25s leaves room for bounded-batch materialization of up to 60 days.
export const availabilityApi = defineFunction({
  name: 'booking-availability-api',
  entry: './handler.ts',
  timeoutSeconds: 25,
});
