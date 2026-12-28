import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { POLICIES } from '../../../booking/core/auth/policies';
import { withHandler } from '../../../booking/core/middleware/withHandler';
import {
  newsParamsSchema,
  newsSchema,
  rejectReportSchema,
  reportParamsSchema,
  reportQuerySchema,
  reportSchema,
} from './communityRules';
import * as lostFound from './lostFoundService';
import * as news from './newsService';
import type { CommunityRoute } from './types';

type RouteHandler = (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;

export function createCommunityRoutes(
  deps: lostFound.LostFoundDeps & news.NewsDeps,
): Record<CommunityRoute, RouteHandler> {
  return {
    'GET /v1/lost-found': withHandler({ policy: POLICIES.PUBLIC }, async () => ({
      data: { reports: await lostFound.listPublic(deps) },
    })),
    'POST /v1/lost-found': withHandler(
      { policy: POLICIES.ANY_AUTHENTICATED, schemas: { body: reportSchema } },
      async ({ ctx, body }) => ({
        statusCode: 201,
        data: { report: await lostFound.createReport(deps, ctx.userId, body) },
      }),
    ),
    'GET /v1/lost-found/mine': withHandler(
      { policy: POLICIES.ANY_AUTHENTICATED },
      async ({ ctx }) => ({ data: { reports: await lostFound.listByReporter(deps, ctx.userId) } }),
    ),
    'POST /v1/lost-found/{reportId}/resolve': withHandler(
      { policy: POLICIES.ANY_AUTHENTICATED, schemas: { params: reportParamsSchema } },
      async ({ ctx, params }) => ({
        data: {
          report: await lostFound.resolve(
            deps,
            params.reportId,
            ctx.isAdmin ? undefined : ctx.userId,
          ),
        },
      }),
    ),
    'GET /v1/admin/lost-found': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { query: reportQuerySchema } },
      async ({ query }) => ({
        data: { reports: await lostFound.listByStatus(deps, query.status) },
      }),
    ),
    'POST /v1/admin/lost-found/{reportId}/publish': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { params: reportParamsSchema } },
      async ({ ctx, params }) => ({
        data: { report: await lostFound.publish(deps, params.reportId, ctx.userId) },
      }),
    ),
    'POST /v1/admin/lost-found/{reportId}/reject': withHandler(
      {
        policy: POLICIES.ADMIN_ONLY,
        schemas: { params: reportParamsSchema, body: rejectReportSchema },
      },
      async ({ ctx, params, body }) => ({
        data: { report: await lostFound.reject(deps, params.reportId, ctx.userId, body.reason) },
      }),
    ),

    'GET /v1/news': withHandler({ policy: POLICIES.PUBLIC }, async () => ({
      data: { news: await news.listNews(deps) },
    })),
    'POST /v1/admin/news': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { body: newsSchema } },
      async ({ body }) => ({ statusCode: 201, data: { item: await news.createNews(deps, body) } }),
    ),
    'PUT /v1/admin/news/{newsId}': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { params: newsParamsSchema, body: newsSchema } },
      async ({ params, body }) => ({
        data: { item: await news.updateNews(deps, params.newsId, body) },
      }),
    ),
    'DELETE /v1/admin/news/{newsId}': withHandler(
      { policy: POLICIES.ADMIN_ONLY, schemas: { params: newsParamsSchema } },
      async ({ params }) => {
        await news.deleteNews(deps, params.newsId);
        return { data: { deleted: true } };
      },
    ),
  };
}
