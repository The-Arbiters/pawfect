import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { errorResponse, json } from '../../../shared/http';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    return json(200, {
      ok: true,
      service: 'booking',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return errorResponse(err, event.requestContext?.requestId);
  }
};
