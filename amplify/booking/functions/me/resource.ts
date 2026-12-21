import { defineFunction } from '@aws-amplify/backend';

export const meFn = defineFunction({
  name: 'booking-me',
  entry: './handler.ts',
});