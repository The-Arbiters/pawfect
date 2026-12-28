import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { getDocClient } from '../../../booking/core/db';
import { createCommunityRoutes } from './routes';
import type { CommunityRoute } from './types';

const routes = createCommunityRoutes({
  docClient: getDocClient(),
  lostFoundTable: process.env.LOST_FOUND_TABLE!,
  newsTable: process.env.NEWS_TABLE!,
});

// API Gateway only sends the routes registered in governanceBackend.ts.
export const handler = (event: APIGatewayProxyEventV2) => routes[event.routeKey as CommunityRoute](event);
