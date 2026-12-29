import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { POLICIES } from '../../core/auth/policies';
import { withHandler } from '../../core/middleware/withHandler';
import {
  getPublicProvider,
  getScopedProvider,
} from '../../core/repositories/providerRepo';
import {
  deleteMyException,
  listMyExceptions,
  listMyRules,
  listMySlots,
  listPublicOpenSlots,
  putMyException,
  putMyRules,
  splitAvailabilityDeps,
  type AvailabilityDeps,
} from '../../core/repositories/slotRepo';
import type { RequestContext } from '../../core/types';
import {
  DateParamSchema,
  ProviderIdParamSchema,
  ProviderSlotsQuerySchema,
  PublicSlotsQuerySchema,
  PutExceptionSchema,
  PutRulesSchema,
} from '../../core/validation/schemas';

export type AvailabilityRouteKey =
  | 'GET /v1/providers/{providerId}/slots'
  | 'GET /v1/provider/me/availability'
  | 'PUT /v1/provider/me/availability/rules'
  | 'PUT /v1/provider/me/availability/exceptions'
  | 'DELETE /v1/provider/me/availability/exceptions/{date}'
  | 'GET /v1/provider/me/slots';

type RouteHandler = (
  event: APIGatewayProxyEventV2,
) => Promise<APIGatewayProxyStructuredResultV2>;

export function createAvailabilityRoutes(
  deps: AvailabilityDeps = {},
): Record<AvailabilityRouteKey, RouteHandler> {
  const { providers, slots } = splitAvailabilityDeps(deps);
  // APPROVED_PROVIDER guarantees ctx.providerId; slotDurationMinutes/bookingPolicy come from the record.
  const loadMyProvider = (ctx: RequestContext) =>
    getScopedProvider(ctx, ctx.providerId!, providers);

  return {
    'GET /v1/providers/{providerId}/slots': withHandler(
      {
        policy: POLICIES.PUBLIC,
        schemas: { params: ProviderIdParamSchema, query: PublicSlotsQuerySchema },
        providerRepoDeps: providers,
      },
      async ({ params, query }) => {
        // 404 for missing/unapproved providers BEFORE touching AvailabilitySlots.
        await getPublicProvider(params.providerId, providers);
        const items = await listPublicOpenSlots(
          params.providerId,
          {
            ...query,
            ...(deps.now ? { nowEpochSeconds: Math.floor(deps.now.getTime() / 1000) } : {}),
          },
          slots,
        );
        return { data: { slots: items } };
      },
    ),

    'GET /v1/provider/me/availability': withHandler(
      { policy: POLICIES.APPROVED_PROVIDER, providerRepoDeps: providers },
      async ({ ctx }) => {
        const [rules, exceptions] = await Promise.all([
          listMyRules(ctx, slots),
          listMyExceptions(ctx, undefined, slots),
        ]);
        return { data: { rules, exceptions } };
      },
    ),

    'PUT /v1/provider/me/availability/rules': withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        schemas: { body: PutRulesSchema },
        providerRepoDeps: providers,
      },
      async ({ ctx, body }) => {
        const result = await putMyRules(ctx, body, await loadMyProvider(ctx), slots);
        return { data: result };
      },
    ),

    'PUT /v1/provider/me/availability/exceptions': withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        schemas: { body: PutExceptionSchema },
        providerRepoDeps: providers,
      },
      async ({ ctx, body }) => {
        const result = await putMyException(ctx, body, await loadMyProvider(ctx), slots);
        return { data: result };
      },
    ),

    'DELETE /v1/provider/me/availability/exceptions/{date}': withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        schemas: { params: DateParamSchema },
        providerRepoDeps: providers,
      },
      async ({ ctx, params }) => {
        const result = await deleteMyException(
          ctx,
          params.date,
          await loadMyProvider(ctx),
          slots,
        );
        return { data: result };
      },
    ),

    'GET /v1/provider/me/slots': withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        schemas: { query: ProviderSlotsQuerySchema },
        providerRepoDeps: providers,
      },
      async ({ ctx, query }) => {
        const items = await listMySlots(ctx, query, slots);
        return { data: { slots: items } };
      },
    ),
  };
}
