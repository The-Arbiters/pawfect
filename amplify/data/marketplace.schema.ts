import { a } from '@aws-amplify/backend';
import { placeOrder } from '../functions/placeOrder/resource';

/**
 * Marketplace Data Models (Pawfect).
 * Kept in a separate file so teammate models in `resource.ts` stay untouched.
 */
export const marketplaceModels = {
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
      orderStatus: a.enum([
        'PENDING',
        'CONFIRMED',
        'SHIPPED',
        'DELIVERED',
        'CANCELLED',
      ]),
      paymentStatus: a.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']),
      paymentMethod: a.enum(['CARD', 'CASH_ON_DELIVERY']),
      totalAmount: a.float().required(),
      shippingAddress: a.string().required(),
      contactPhone: a.string().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read']),
      allow.groups(['ADMIN']).to(['read', 'update']),
    ]),

  OrderItem: a
    .model({
      orderId: a.string().required(),
      productId: a.string().required(),
      sellerId: a.string().required(),
      productName: a.string().required(),
      unitPrice: a.float().required(),
      quantity: a.integer().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read']),
      allow.groups(['ADMIN']).to(['read']),
    ]),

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
        itemCount: a.integer().required(),
      })
    )
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(placeOrder)),
};
