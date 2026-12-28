import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { getDocClient } from '../../../booking/core/db';
import { createApprovalRoutes } from './routes';
import type { ApprovalRoute } from './types';

const routes = createApprovalRoutes({
  docClient: getDocClient(),
  cognito: new CognitoIdentityProviderClient({}),
  tableName: process.env.APPROVALS_TABLE!,
  userPoolId: process.env.USER_POOL_ID!,
});

// API Gateway only sends the routes registered in governanceBackend.ts.
export const handler = (event: APIGatewayProxyEventV2) => routes[event.routeKey as ApprovalRoute](event);
