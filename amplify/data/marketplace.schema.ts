import { a } from '@aws-amplify/backend';
import { getPrescriptionUploadUrl } from '../functions/getPrescriptionUploadUrl/resource';
import { placeOrder } from '../functions/placeOrder/resource';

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

  CartItem: a
    .model({
      userId: a.string().required(),
      productId: a.string().required(),
      quantity: a.integer().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read', 'update', 'delete']),
    ]),

  Order: a
    .model({
      buyerId: a.string().required(),
      totalAmount: a.float().required(),
      paymentMethod: a.enum(['CARD', 'CASH_ON_DELIVERY']),
      paymentStatus: a.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']),
      orderStatus: a.enum([
        'PENDING',
        'CONFIRMED',
        'SHIPPED',
        'DELIVERED',
        'CANCELLED',
      ]),
      shippingAddress: a.string().required(),
      contactPhone: a.string().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read']),
      allow.groups(['ADMIN']).to(['read', 'update', 'delete']),
    ]),

  OrderItem: a
    .model({
      orderId: a.string().required(),
      productId: a.string().required(),
      sellerId: a.string().required(),
      productName: a.string().required(), // snapshot at checkout
      unitPrice: a.float().required(), // snapshot at checkout
      quantity: a.integer().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read']),
      allow.groups(['ADMIN']).to(['read', 'update', 'delete']),
    ]),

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
  placeOrder: a
    .mutation()
    .arguments({
      paymentMethod: a.enum(['CARD', 'CASH_ON_DELIVERY']),
      shippingAddress: a.string().required(),
      contactPhone: a.string().required(),
    })
    .returns(
      a.customType({
        orderId: a.string().required(),
        totalAmount: a.float().required(),
        orderStatus: a.string().required(),
        paymentStatus: a.string().required(),
      })
    )
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(placeOrder)),

};
