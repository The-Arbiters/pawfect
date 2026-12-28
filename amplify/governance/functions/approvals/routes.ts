import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { POLICIES } from '../../../booking/core/auth/policies';
import { withHandler } from '../../../booking/core/middleware/withHandler';
import { UnauthorizedError } from '../../../shared/errors';
import {
  decisionParamsSchema,
  listQuerySchema,
  rejectSchema,
  submitSchema,
} from './approvalRules';
import * as service from './approvalService';
import type { ApprovalRoute } from './types';

type RouteHandler = (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;

export function createApprovalRoutes(
  deps: service.ApprovalDeps,
): Record<ApprovalRoute, RouteHandler> {
  return {
    'POST /v1/approvals': withHandler(
      { policy: POLICIES.ANY_AUTHENTICATED, schemas: { body: submitSchema } },
      async ({ ctx, body }) => {
        // Only ID tokens carry the email that Cognito verified; access tokens do not.
        if (!ctx.email) throw new UnauthorizedError('An ID token is required');
        const approval = await service.submitApproval(
          deps,
          { userId: ctx.userId, email: ctx.email },
          body,
        );
        return { statusCode: 201, data: { approval } };
      },
    ),
    'GET /v1/approvals/mine': withHandler(
      { policy: POLICIES.ANY_AUTHENTICATED },
      async ({ ctx }) => ({ data: { approvals: await service.listByUser(deps, ctx.userId) } }),
    ),
    'GET /v1/admin/approvals': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { query: listQuerySchema } },
      async ({ query }) => ({
        data: { approvals: await service.listByStatus(deps, query.status) },
      }),
    ),
    'POST /v1/admin/approvals/{userId}/{role}/approve': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { params: decisionParamsSchema } },
      async ({ ctx, params }) => ({
        data: { approval: await service.approve(deps, params.userId, params.role, ctx.userId) },
      }),
    ),
    'POST /v1/admin/approvals/{userId}/{role}/reject': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { params: decisionParamsSchema, body: rejectSchema } },
      async ({ ctx, params, body }) => ({
        data: {
          approval: await service.reject(deps, params.userId, params.role, ctx.userId, body.reason),
        },
      }),
    ),
  };
}
