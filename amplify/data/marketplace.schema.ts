import { a } from '@aws-amplify/backend';

/**
 * Marketplace Data Models (Pawfect).
 * Kept in a separate file so teammate models in `resource.ts` stay untouched.
 */
export const marketplaceModels = {
  Product: a
    .model({
      sellerId: a.string().required(),
      name: a.string().required(),
      description: a.string(),
      category: a.enum([
        'FOOD',
        'TREATS',
        'MEDICINE',
        'ACCESSORIES',
        'GROOMING',
        'TOYS',
        'OTHER',
      ]),
      price: a.float().required(),
      stockQuantity: a.integer().required(),
      imagePath: a.string(), // S3 key in `productImages` bucket
      requiresPrescription: a.boolean().default(false),
      isActive: a.boolean().default(true),
    })
    .authorization((allow) => [
      allow.guest().to(['read']),
      allow.authenticated().to(['read']),
      allow.owner().to(['create', 'read', 'update', 'delete']),
      allow.groups(['ADMIN']).to(['read', 'update', 'delete']),
    ]),
};
