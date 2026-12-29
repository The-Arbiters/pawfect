import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { NotFoundError } from '../../../shared/errors';
import { errorResponse } from '../../../shared/http';
import { createProviderRoutes, type ProviderRouteKey } from './routes';

const routes = createProviderRoutes();

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> => {
  const routeHandler = routes[event.routeKey as ProviderRouteKey];
  if (!routeHandler) {
    return errorResponse(new NotFoundError(), event.requestContext?.requestId);
  }
  return routeHandler(event);
};