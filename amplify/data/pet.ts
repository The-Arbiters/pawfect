import { a } from '@aws-amplify/backend';

/**
 * Pet profile (Medical Vault / Pet Lifecycle).
 * Stored in DynamoDB; only the owner can read or change their pets.
 */
export const petModels = {
  Pet: a
    .model({
      name: a.string().required(),
      species: a.enum(['DOG', 'CAT', 'OTHER']),
      breed: a.string().required(),
      dateOfBirth: a.date(),
      gender: a.enum(['MALE', 'FEMALE', 'UNKNOWN']),
      weightKg: a.float(),
      colour: a.string(),
      distinguishingMarks: a.string(),
      microchipId: a.string(),
      allergies: a.string().array(),
      conditions: a.string().array(),
      notes: a.string(),
      photoKey: a.string(), // S3 path under pet-photos/{identityId}/
      status: a.enum(['ACTIVE', 'ARCHIVED', 'TRANSFERRED', 'DECEASED']),
      owner: a.string(),
    })
    .authorization((allow) => [allow.owner()]),
};
