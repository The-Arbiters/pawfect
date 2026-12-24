import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getAuthContext } from '../../../shared/auth';
import { errorResponse, json } from '../../../shared/http';

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    const auth = getAuthContext(event);
    return json(200, {
      userId: auth.userId,
      email: auth.email ?? null,
      groups: auth.groups,
    });
  } catch (err) {
    return errorResponse(err, event.requestContext?.requestId);
  }
};