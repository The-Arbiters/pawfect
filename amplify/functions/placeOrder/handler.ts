import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
    DynamoDBDocumentClient,
    GetCommand,
    ScanCommand,
    TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'crypto';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

interface PlaceOrderArgs {
    paymentMethod: 'CARD' | 'CASH_ON_DELIVERY';
    shippingAddress: string;
    contactPhone: string;
}

export const handler = async (event: {
    arguments: PlaceOrderArgs;
    identity?: { sub?: string; username?: string };
}) => {
    const buyerId = event.identity?.sub;
    if (!buyerId) {
        throw new Error('Unauthorized: user must be signed in.');
    }

    const {
        CART_ITEM_TABLE,
        PRODUCT_TABLE,
        ORDER_TABLE,
        ORDER_ITEM_TABLE,
    } = process.env;

    if (!CART_ITEM_TABLE || !PRODUCT_TABLE || !ORDER_TABLE || !ORDER_ITEM_TABLE) {
        throw new Error('Missing DynamoDB table environment variables.');
    }

    const { paymentMethod, shippingAddress, contactPhone } = event.arguments;
    const now = new Date().toISOString();

    // 1. Load the buyer's cart items
    const cartResult = await ddb.send(
        new ScanCommand({
            TableName: CART_ITEM_TABLE,
            FilterExpression: 'userId = :uid',
            ExpressionAttributeValues: { ':uid': buyerId },
        })
    );

    const cartItems = cartResult.Items ?? [];
    if (cartItems.length === 0) {
        throw new Error('Your cart is empty.');
    }

    // 2. Fetch real Product records and validate stock & total server-side
    let totalAmount = 0;
    const orderId = randomUUID();
    const owner = event.identity?.username
        ? `${buyerId}::${event.identity.username}`
        : buyerId;

    const transactItems: any[] = [];

    for (const item of cartItems) {
        const productRes = await ddb.send(
            new GetCommand({
                TableName: PRODUCT_TABLE,
                Key: { id: item.productId },
            })
        );

        const product = productRes.Item;
        if (!product || !product.isActive) {
            throw new Error(`Product ${item.productId} is no longer available.`);
        }

        if (product.stockQuantity < item.quantity) {
            throw new Error(`Insufficient stock for "${product.name}".`);
        }

        const lineTotal = Number(product.price) * Number(item.quantity);
        totalAmount += lineTotal;

        // Create OrderItem snapshot
        transactItems.push({
            Put: {
                TableName: ORDER_ITEM_TABLE,
                Item: {
                    id: randomUUID(),
                    orderId,
                    productId: product.id,
                    sellerId: product.sellerId,
                    productName: product.name,
                    unitPrice: product.price,
                    quantity: item.quantity,
                    owner,
                    createdAt: now,
                    updatedAt: now,
                    __typename: 'OrderItem',
                },
            },
        });

        // Decrement stock safely (fails transaction if stock changed concurrently)
        transactItems.push({
            Update: {
                TableName: PRODUCT_TABLE,
                Key: { id: product.id },
                UpdateExpression: 'SET stockQuantity = stockQuantity - :qty, updatedAt = :now',
                ConditionExpression: 'stockQuantity >= :qty',
                ExpressionAttributeValues: {
                    ':qty': item.quantity,
                    ':now': now,
                },
            },
        });

        // Delete item from buyer's cart
        transactItems.push({
            Delete: {
                TableName: CART_ITEM_TABLE,
                Key: { id: item.id },
            },
        });
    }

    // Create the Order record
    transactItems.push({
        Put: {
            TableName: ORDER_TABLE,
            Item: {
                id: orderId,
                buyerId,
                totalAmount: Number(totalAmount.toFixed(2)),
                paymentMethod,
                paymentStatus: 'PENDING',
                orderStatus: 'PENDING',
                shippingAddress,
                contactPhone,
                owner,
                createdAt: now,
                updatedAt: now,
                __typename: 'Order',
            },
        },
    });

    // 3. Execute atomically (all succeed or all roll back)
    await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));

    return {
        orderId,
        totalAmount: Number(totalAmount.toFixed(2)),
        orderStatus: 'PENDING',
        paymentStatus: 'PENDING',
    };
};
