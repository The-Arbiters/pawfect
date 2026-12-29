import { defineFunction } from '@aws-amplify/backend';

export const slotGenerator = defineFunction({
  name: 'booking-slot-generator',
  entry: './handler.ts',
  timeoutSeconds: 300,
});
