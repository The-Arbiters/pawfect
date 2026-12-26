import { a } from '@aws-amplify/backend';
import { getPrescriptionUploadUrl } from '../functions/getPrescriptionUploadUrl/resource';

/**
 * Marketplace Data Models (Pawfect).
 * Kept in a separate file so teammate models in `resource.ts` stay untouched.
 */
export const marketplaceModels = {
  PrescriptionRequest: a
    .model({
      buyerId: a.string().required(),
      prescriptionPhotoPath: a.string().required(), // S3 key in private `prescriptionPhotos` bucket
      keywords: a.string().array(), // medication names/keywords for seller matching
      notes: a.string(),
      status: a.enum([
        'OPEN',
        'OFFERS_RECEIVED',
        'ACCEPTED',
        'EXPIRED',
        'CANCELLED',
      ]),
      expiresAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read']),
      allow.groups(['ADMIN']).to(['read', 'update', 'delete']),
    ]),

  PrescriptionOffer: a
    .model({
      requestId: a.string().required(),
      sellerId: a.string().required(),
      buyerId: a.string().required(), // so the buyer can read offers sent to them
      offeredPrice: a.float().required(),
      notes: a.string(),
      status: a.enum(['PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED']),
      expiresAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read', 'update']),
      allow.groups(['ADMIN']).to(['read', 'update', 'delete']),
    ]),

  getPrescriptionUploadUrl: a
    .mutation()
    .arguments({
      contentType: a.string(),
    })
    .returns(
      a.customType({
        uploadUrl: a.string().required(),
        key: a.string().required(),
      })
    )
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(getPrescriptionUploadUrl)),
};
