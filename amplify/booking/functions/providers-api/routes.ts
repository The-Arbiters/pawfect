import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { NotFoundError } from '../../../shared/errors';
import { POLICIES } from '../../core/auth/policies';
import { publishEvent } from '../../core/integrations/eventPublisher';
import { withHandler } from '../../core/middleware/withHandler';
import {
  activateIfApproved,
  findByUserId,
  getPublicProvider,
  onboardProvider,
  queryDiscovery,
  updateMyPolicy,
  updateMyProfile,
  updateMyServices,
  type OnboardDeps,
} from '../../core/repositories/providerRepo';
import {
  DiscoveryQuerySchema,
  OnboardingSchema,
  ProviderIdParamSchema,
  UpdatePolicySchema,
  UpdateProfileSchema,
  UpdateServicesSchema,
} from '../../core/validation/schemas';

export type ProviderRouteKey =
  | 'GET /v1/providers'
  | 'GET /v1/providers/{providerId}'
  | 'POST /v1/provider/onboarding'
  | 'GET /v1/provider/me'
  | 'PUT /v1/provider/me/profile'
  | 'PUT /v1/provider/me/services'
  | 'PUT /v1/provider/me/policy';

type RouteHandler = (
  event: APIGatewayProxyEventV2,
) => Promise<APIGatewayProxyStructuredResultV2>;

export function createProviderRoutes(
  deps: OnboardDeps = {},
): Record<ProviderRouteKey, RouteHandler> {
  return {
    'GET /v1/providers': withHandler(
      {
        policy: POLICIES.PUBLIC,
        schemas: { query: DiscoveryQuerySchema },
        providerRepoDeps: deps,
      },
      async ({ query }) => {
        const page = await queryDiscovery(
          {
            providerType: query.type,
            district: query.district,
            townPrefix: query.town,
            limit: query.limit,
            cursor: query.cursor,
          },
          deps,
        );
        return { data: page };
      },
    ),

    'GET /v1/providers/{providerId}': withHandler(
      {
        policy: POLICIES.PUBLIC,
        schemas: { params: ProviderIdParamSchema },
        providerRepoDeps: deps,
      },
      async ({ params }) => {
        const provider = await getPublicProvider(params.providerId, deps);
        return { data: { provider } };
      },
    ),

    'POST /v1/provider/onboarding': withHandler(
      {
        policy: POLICIES.ANY_AUTHENTICATED,
        schemas: { body: OnboardingSchema },
        providerRepoDeps: deps,
      },
      async ({ ctx, body }) => {
        const { tenant, provider } = await onboardProvider(ctx, body, deps);

        await publishEvent({
          source: 'paw.booking',
          detailType: 'provider.onboarding_submitted',
          detail: {
            tenantId: tenant.tenantId,
            providerId: provider.providerId,
            providerType: provider.providerType,
            status: provider.status,
          },
        });

        return {
          statusCode: 201,
          data: { tenant, provider },
        };
      },
    ),

    'GET /v1/provider/me': withHandler(
      {
        policy: POLICIES.PROVIDER_SELF_OR_PENDING,
        providerRepoDeps: deps,
      },
      async ({ ctx }) => {
        const record = await findByUserId(ctx.userId, deps);
        if (!record) {
          throw new NotFoundError('Provider profile not found');
        }
        const provider = await activateIfApproved(ctx, record, deps);
        return { data: { provider } };
      },
    ),

    'PUT /v1/provider/me/profile': withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        schemas: { body: UpdateProfileSchema },
        providerRepoDeps: deps,
      },
      async ({ ctx, body }) => {
        const provider = await updateMyProfile(ctx, body, deps);
        return { data: { provider } };
      },
    ),

    'PUT /v1/provider/me/services': withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        schemas: { body: UpdateServicesSchema },
        providerRepoDeps: deps,
      },
      async ({ ctx, body }) => {
        const provider = await updateMyServices(ctx, body, deps);
        return { data: { provider } };
      },
    ),

    'PUT /v1/provider/me/policy': withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        schemas: { body: UpdatePolicySchema },
        providerRepoDeps: deps,
      },
      async ({ ctx, body }) => {
        const provider = await updateMyPolicy(ctx, body, deps);
        return { data: { provider } };
      },
    ),
  };
}