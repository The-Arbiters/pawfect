import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { petModels } from './pet';

/**
 * Each feature keeps its models in its own file and spreads them in here,
 * so teammates' changes don't conflict.
 */
const schema = a.schema({
  ...petModels,
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
