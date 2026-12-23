import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { petModels } from './pet';
import { marketplaceModels } from './marketplace.schema';

/**
 * Pawfect Data Schema (AppSync GraphQL API + Amazon DynamoDB).
 *
 * Feature models can live in their own file and be spread in here
 * (e.g. `petModels` from ./pet), so teammates' changes don't conflict.
 */
const schema = a.schema({
  ...petModels,
  ...marketplaceModels,
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
