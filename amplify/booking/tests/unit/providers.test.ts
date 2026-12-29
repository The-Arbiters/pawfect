import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';
import type { Role } from '../../../shared/auth';
import { KEY_PREFIX } from '../../core/constants';
import type { OnboardDeps } from '../../core/repositories/providerRepo';
import type { ProviderRecord } from '../../core/types';
import {
  DiscoveryQuerySchema,
  ProviderIdParamSchema,
  UpdateProfileSchema,
  UpdateServicesSchema,
} from '../../core/validation/schemas';
import { handler } from '../../functions/providers-api/handler';
import { createProviderRoutes } from '../../functions/providers-api/routes';

const BASE_PROVIDER: ProviderRecord = {
  providerId: 'PROV_01JTESTPROVIDER0000000001',
  tenantId: 'TEN_01JTESTTENANT00000000001',
  userId: 'user-vet-1',
  providerType: 'VET',
  status: 'APPROVED',
  displayName: 'Dr. Silva Vet Clinic',
  district: 'Colombo',
  town: 'Nugegoda',
  slotDurationMinutes: 30,
  bio: 'Small animal care',
  phone: '+94771234567',
  address: '12 High Level Rd',
  services: [
    {
      serviceId: 'SVC_ACTIVE_1',
      name: 'General Checkup',
      durationMin: 30,
      price: 2500,
      depositAmount: 500,
      autoConfirm: true,
      isActive: true,
    },
    {
      serviceId: 'SVC_HIDDEN_1',
      name: 'Archived Service',
      durationMin: 30,
      price: 1000,
      depositAmount: 0,
      autoConfirm: false,
      isActive: false,
    },
  ],
  bookingPolicy: {
    cancelCutoffHours: 24,
    bookingWindowDays: 30,
    slotCapacity: 1,
  },
  gsiDiscPK: 'VET#COLOMBO',
  gsiDiscSK: 'NUGEGODA#PROV_01JTESTPROVIDER0000000001',
  createdAt: '2026-12-28T00:00:00.000Z',
  updatedAt: '2026-12-28T00:00:00.000Z',
};

function makeDeps(sendImpl?: (...args: unknown[]) => Promise<unknown>) {
  const send = vi.fn(sendImpl ?? (async () => ({})));
  const deps: OnboardDeps = {
    docClient: { send } as unknown as DynamoDBDocumentClient,
    tableName: 'Providers',
    tenantsTableName: 'Tenants',
  };
  return { deps, send };
}

function makeEvent(options: {
  routeKey: string;
  userId?: string;
  groups?: Role[];
  body?: unknown;
  query?: Record<string, string>;
  params?: Record<string, string>;
}): APIGatewayProxyEventV2 {
  const authorizer = options.userId
    ? {
        jwt: {
          claims: {
            sub: options.userId,
            email: `${options.userId}@pawfect.lk`,
            'cognito:groups': options.groups ?? ['PET_OWNER'],
          },
          scopes: [],
        },
      }
    : undefined;

  return {
    version: '2.0',
    routeKey: options.routeKey,
    rawPath: options.routeKey.split(' ')[1] ?? '/',
    rawQueryString: '',
    headers: { 'content-type': 'application/json' },
    queryStringParameters: options.query,
    pathParameters: options.params,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    isBase64Encoded: false,
    requestContext: {
      accountId: '123456789012',
      apiId: 'api-test',
      domainName: 'test.execute-api.ap-southeast-2.amazonaws.com',
      domainPrefix: 'test',
      http: {
        method: options.routeKey.split(' ')[0] ?? 'GET',
        path: options.routeKey.split(' ')[1] ?? '/',
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: 'vitest',
      },
      requestId: 'req-p5-test',
      routeKey: options.routeKey,
      stage: '$default',
      time: '29/Dec/2026:00:00:00 +0000',
      timeEpoch: 1798502400000,
      ...(authorizer ? { authorizer } : {}),
    },
  } as unknown as APIGatewayProxyEventV2;
}

function parseBody<T>(res: APIGatewayProxyStructuredResultV2): T {
  return JSON.parse((res as { body?: string }).body ?? '{}') as T;
}

describe('Phase 5: Validation Schemas', () => {
  it('rejects bad duration, deposit > price, duplicate serviceId, # in place, empty profile, and bare PROV_', () => {
    expect(ProviderIdParamSchema.safeParse({ providerId: 'PROV_' }).success).toBe(false);
    expect(
      DiscoveryQuerySchema.safeParse({ type: 'VET', district: 'Col#ombo' }).success,
    ).toBe(false);
    expect(
      DiscoveryQuerySchema.safeParse({
        type: 'VET',
        district: 'Colombo',
        town: 'Nuge#goda',
      }).success,
    ).toBe(false);
    expect(UpdateProfileSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateProfileSchema.safeParse({ slotDurationMinutes: 25 }).success,
    ).toBe(false);

    expect(
      UpdateServicesSchema.safeParse({
        services: [{ name: 'Bad Dur', durationMin: 20, price: 1000, depositAmount: 0 }],
      }).success,
    ).toBe(false);

    expect(
      UpdateServicesSchema.safeParse({
        services: [{ name: 'Bad Dep', durationMin: 30, price: 1000, depositAmount: 1500 }],
      }).success,
    ).toBe(false);

    expect(
      UpdateServicesSchema.safeParse({
        services: [
          { serviceId: 'SVC_DUP', name: 'One', durationMin: 30, price: 1000, depositAmount: 0 },
          { serviceId: 'SVC_DUP', name: 'Two', durationMin: 30, price: 1000, depositAmount: 0 },
        ],
      }).success,
    ).toBe(false);
  });

  it('defaults discovery limit to 20 and rejects 0, 51, and non-numeric limits', () => {
    expect(DiscoveryQuerySchema.parse({ type: 'VET', district: 'Colombo' }).limit).toBe(20);
    for (const limit of ['0', '51', 'abc']) {
      expect(
        DiscoveryQuerySchema.safeParse({ type: 'VET', district: 'Colombo', limit }).success,
      ).toBe(false);
    }
  });
});

describe('Phase 5: handler dispatch', () => {
  it('returns 404 NOT_FOUND for an unknown routeKey', async () => {
    const res = await handler(makeEvent({ routeKey: 'GET /v1/unknown' }));
    expect((res as { statusCode: number }).statusCode).toBe(404);
    expect(parseBody<{ error: { code: string } }>(res).error.code).toBe('NOT_FOUND');
  });
});

describe('Phase 5: POST /v1/provider/onboarding', () => {
  const validPayload = {
    businessName: 'Silva Veterinary Clinic',
    displayName: 'Dr. Silva',
    providerType: 'VET',
    district: 'Colombo',
    town: 'Nugegoda',
  };

  it('creates PENDING_APPROVAL tenant + provider without discovery keys and a guard item without userId', async () => {
    const { deps, send } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [] };
      return {};
    });
    const routes = createProviderRoutes(deps);

    const res = await routes['POST /v1/provider/onboarding'](
      makeEvent({
        routeKey: 'POST /v1/provider/onboarding',
        userId: 'user-new-1',
        groups: ['PET_OWNER'],
        body: validPayload,
      }),
    );

    expect((res as { statusCode: number }).statusCode).toBe(201);
    const body = parseBody<{ tenant: { status: string }; provider: ProviderRecord }>(res);
    expect(body.tenant.status).toBe('PENDING_APPROVAL');
    expect(body.provider.status).toBe('PENDING_APPROVAL');
    expect(body.provider.gsiDiscPK).toBeUndefined();
    expect(body.provider.gsiDiscSK).toBeUndefined();

    const tx = send.mock.calls[1][0] as TransactWriteCommand;
    expect(tx).toBeInstanceOf(TransactWriteCommand);
    expect(tx.input.TransactItems).toHaveLength(3);

    const guardPut = tx.input.TransactItems?.[2]?.Put?.Item as Record<string, unknown>;
    expect(guardPut.providerId).toBe(`${KEY_PREFIX.USER_GUARD}user-new-1`);
    expect(guardPut.guardTenantId).toBe(body.provider.tenantId);
    for (const indexed of ['userId', 'tenantId', 'status', 'gsiDiscPK']) {
      expect(guardPut).not.toHaveProperty(indexed);
    }
  });

  it('activates immediately as APPROVED with normalized discovery keys when user already holds the Cognito group', async () => {
    const { deps } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [] };
      return {};
    });
    const routes = createProviderRoutes(deps);

    const res = await routes['POST /v1/provider/onboarding'](
      makeEvent({
        routeKey: 'POST /v1/provider/onboarding',
        userId: 'user-preapproved-1',
        groups: ['PET_OWNER', 'VET'],
        body: validPayload,
      }),
    );

    expect((res as { statusCode: number }).statusCode).toBe(201);
    const body = parseBody<{ tenant: { status: string }; provider: ProviderRecord }>(res);
    expect(body.tenant.status).toBe('ACTIVE');
    expect(body.provider.status).toBe('APPROVED');
    expect(body.provider.gsiDiscPK).toBe('VET#COLOMBO');
    expect(body.provider.gsiDiscSK).toBe(`NUGEGODA#${body.provider.providerId}`);
  });

  function guardFailure(code: string) {
    return makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [] };
      if (cmd instanceof TransactWriteCommand) {
        const err = new Error('Transaction cancelled') as Error & {
          CancellationReasons: Array<{ Code: string }>;
        };
        err.CancellationReasons = [{ Code: 'None' }, { Code: 'None' }, { Code: code }];
        throw err;
      }
      return {};
    });
  }

  it('returns 409 ALREADY_ONBOARDED on fast-path duplicate and on guard ConditionalCheckFailed', async () => {
    const fastPath = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [BASE_PROVIDER] };
      return {};
    });
    const res1 = await createProviderRoutes(fastPath.deps)['POST /v1/provider/onboarding'](
      makeEvent({
        routeKey: 'POST /v1/provider/onboarding',
        userId: 'user-vet-1',
        groups: ['PET_OWNER'],
        body: validPayload,
      }),
    );
    expect((res1 as { statusCode: number }).statusCode).toBe(409);
    expect(parseBody<{ error: { code: string } }>(res1).error.code).toBe('ALREADY_ONBOARDED');

    const res2 = await createProviderRoutes(guardFailure('ConditionalCheckFailed').deps)[
      'POST /v1/provider/onboarding'
    ](
      makeEvent({
        routeKey: 'POST /v1/provider/onboarding',
        userId: 'user-race-1',
        groups: ['PET_OWNER'],
        body: validPayload,
      }),
    );
    expect((res2 as { statusCode: number }).statusCode).toBe(409);
    expect(parseBody<{ error: { code: string } }>(res2).error.code).toBe('ALREADY_ONBOARDED');
  });

  it('returns 409 CONFLICT (retryable) on guard TransactionConflict', async () => {
    const res = await createProviderRoutes(guardFailure('TransactionConflict').deps)[
      'POST /v1/provider/onboarding'
    ](
      makeEvent({
        routeKey: 'POST /v1/provider/onboarding',
        userId: 'user-race-2',
        groups: ['PET_OWNER'],
        body: validPayload,
      }),
    );
    expect((res as { statusCode: number }).statusCode).toBe(409);
    expect(parseBody<{ error: { code: string } }>(res).error.code).toBe('CONFLICT');
  });
});

describe('Phase 5: GET /v1/provider/me (Group Activation)', () => {
  it('returns 404 if user has not onboarded yet', async () => {
    const { deps } = makeDeps(async () => ({ Items: [] }));
    const res = await createProviderRoutes(deps)['GET /v1/provider/me'](
      makeEvent({
        routeKey: 'GET /v1/provider/me',
        userId: 'user-none',
        groups: ['PET_OWNER'],
      }),
    );
    expect((res as { statusCode: number }).statusCode).toBe(404);
  });

  it('promotes PENDING_APPROVAL to APPROVED when Cognito group is present', async () => {
    const pending: ProviderRecord = {
      ...BASE_PROVIDER,
      status: 'PENDING_APPROVAL',
      gsiDiscPK: undefined,
      gsiDiscSK: undefined,
    };
    const { deps, send } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [pending] };
      return {};
    });

    const res = await createProviderRoutes(deps)['GET /v1/provider/me'](
      makeEvent({
        routeKey: 'GET /v1/provider/me',
        userId: pending.userId,
        groups: ['PET_OWNER', 'VET'],
      }),
    );

    expect((res as { statusCode: number }).statusCode).toBe(200);
    const body = parseBody<{ provider: ProviderRecord }>(res);
    expect(body.provider.status).toBe('APPROVED');
    expect(body.provider.gsiDiscPK).toBe('VET#COLOMBO');
    expect(send.mock.calls.some(([c]) => c instanceof TransactWriteCommand)).toBe(true);
  });

  it('falls back to a consistent re-read when activation transaction is cancelled', async () => {
    const pending: ProviderRecord = {
      ...BASE_PROVIDER,
      status: 'PENDING_APPROVAL',
      gsiDiscPK: undefined,
      gsiDiscSK: undefined,
    };
    const { deps, send } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [pending] };
      if (cmd instanceof TransactWriteCommand) {
        const err = new Error('Transaction cancelled');
        err.name = 'TransactionCanceledException';
        throw err;
      }
      if (cmd instanceof GetCommand) return { Item: BASE_PROVIDER };
      return {};
    });

    const res = await createProviderRoutes(deps)['GET /v1/provider/me'](
      makeEvent({
        routeKey: 'GET /v1/provider/me',
        userId: pending.userId,
        groups: ['PET_OWNER', 'VET'],
      }),
    );

    expect((res as { statusCode: number }).statusCode).toBe(200);
    expect(parseBody<{ provider: ProviderRecord }>(res).provider.status).toBe('APPROVED');
    const reread = send.mock.calls.find(([c]) => c instanceof GetCommand)?.[0] as GetCommand;
    expect(reread.input.ConsistentRead).toBe(true);
  });

  it('never promotes SUSPENDED or REJECTED profiles even when Cognito group is present', async () => {
    for (const blockedStatus of ['SUSPENDED', 'REJECTED'] as const) {
      const record: ProviderRecord = { ...BASE_PROVIDER, status: blockedStatus };
      const { deps, send } = makeDeps(async (cmd) => {
        if (cmd instanceof QueryCommand) return { Items: [record] };
        return {};
      });

      const res = await createProviderRoutes(deps)['GET /v1/provider/me'](
        makeEvent({
          routeKey: 'GET /v1/provider/me',
          userId: record.userId,
          groups: ['PET_OWNER', 'VET'],
        }),
      );

      expect((res as { statusCode: number }).statusCode).toBe(200);
      expect(parseBody<{ provider: ProviderRecord }>(res).provider.status).toBe(blockedStatus);
      expect(send.mock.calls.some(([c]) => c instanceof TransactWriteCommand)).toBe(false);
    }
  });
});

describe('Phase 5: Public Discovery, Public Detail & Tamper-Proof Cursors', () => {
  it('strips private fields, hides inactive services, and returns 404 for non-APPROVED providers', async () => {
    const ok = makeDeps(async (cmd) => {
      if (cmd instanceof GetCommand) return { Item: BASE_PROVIDER };
      return {};
    });
    const res = await createProviderRoutes(ok.deps)['GET /v1/providers/{providerId}'](
      makeEvent({
        routeKey: 'GET /v1/providers/{providerId}',
        params: { providerId: BASE_PROVIDER.providerId },
      }),
    );

    expect((res as { statusCode: number }).statusCode).toBe(200);
    const { provider } = parseBody<{ provider: Record<string, unknown> }>(res);
    expect(provider).not.toHaveProperty('userId');
    expect(provider).not.toHaveProperty('tenantId');
    expect(provider).not.toHaveProperty('gsiDiscPK');
    expect(provider).not.toHaveProperty('gsiDiscSK');
    expect((provider.services as Array<{ serviceId: string }>).map((s) => s.serviceId)).toEqual([
      'SVC_ACTIVE_1',
    ]);

    const pending = makeDeps(async (cmd) => {
      if (cmd instanceof GetCommand) {
        return { Item: { ...BASE_PROVIDER, status: 'PENDING_APPROVAL' } };
      }
      return {};
    });
    const res404 = await createProviderRoutes(pending.deps)['GET /v1/providers/{providerId}'](
      makeEvent({
        routeKey: 'GET /v1/providers/{providerId}',
        params: { providerId: BASE_PROVIDER.providerId },
      }),
    );
    expect((res404 as { statusCode: number }).statusCode).toBe(404);
  });

  it('supports cursor round-trip and rejects tampered or foreign-district cursors with 400', async () => {
    const lastKey = {
      providerId: BASE_PROVIDER.providerId,
      gsiDiscPK: 'VET#COLOMBO',
      gsiDiscSK: `NUGEGODA#${BASE_PROVIDER.providerId}`,
    };
    const { deps, send } = makeDeps(async () => ({
      Items: [BASE_PROVIDER],
      LastEvaluatedKey: lastKey,
    }));
    const routes = createProviderRoutes(deps);

    const page1 = await routes['GET /v1/providers'](
      makeEvent({
        routeKey: 'GET /v1/providers',
        query: { type: 'VET', district: 'Colombo', town: 'Nugegoda' },
      }),
    );
    const { nextCursor } = parseBody<{ nextCursor: string | null }>(page1);
    expect(nextCursor).toBeTruthy();

    const page2 = await routes['GET /v1/providers'](
      makeEvent({
        routeKey: 'GET /v1/providers',
        query: { type: 'VET', district: 'Colombo', town: 'Nugegoda', cursor: nextCursor! },
      }),
    );
    expect((page2 as { statusCode: number }).statusCode).toBe(200);
    const page2Cmd = send.mock.calls[1][0] as QueryCommand;
    expect(page2Cmd.input.ExclusiveStartKey).toEqual(lastKey);

    // Foreign district cursor must be rejected with 400
    const foreign = await routes['GET /v1/providers'](
      makeEvent({
        routeKey: 'GET /v1/providers',
        query: { type: 'VET', district: 'Kandy', cursor: nextCursor! },
      }),
    );
    expect((foreign as { statusCode: number }).statusCode).toBe(400);

    // Valid Colombo/Nugegoda cursor replayed under a different town prefix must be rejected
    const otherTown = await routes['GET /v1/providers'](
      makeEvent({
        routeKey: 'GET /v1/providers',
        query: { type: 'VET', district: 'Colombo', town: 'Maharagama', cursor: nextCursor! },
      }),
    );
    expect((otherTown as { statusCode: number }).statusCode).toBe(400);

    // Garbage cursor must be rejected with 400
    const tampered = await routes['GET /v1/providers'](
      makeEvent({
        routeKey: 'GET /v1/providers',
        query: { type: 'VET', district: 'Colombo', cursor: 'not-valid-base64-json' },
      }),
    );
    expect((tampered as { statusCode: number }).statusCode).toBe(400);
  });
});

describe('Phase 5: Workspace Updates (Profile, Services, Policy)', () => {
  it('blocks PENDING_APPROVAL callers with 403 PROVIDER_NOT_APPROVED', async () => {
    const pending: ProviderRecord = { ...BASE_PROVIDER, status: 'PENDING_APPROVAL' };
    const { deps } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [pending] };
      return {};
    });

    const res = await createProviderRoutes(deps)['PUT /v1/provider/me/profile'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/profile',
        userId: pending.userId,
        groups: ['VET'],
        body: { bio: 'Trying to edit while pending' },
      }),
    );
    expect((res as { statusCode: number }).statusCode).toBe(403);
    expect(parseBody<{ error: { code: string } }>(res).error.code).toBe('PROVIDER_NOT_APPROVED');
  });

  it('refreshes discovery keys on profile update and returns 409 on stale updatedAt', async () => {
    const { deps, send } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [BASE_PROVIDER] };
      if (cmd instanceof GetCommand) return { Item: BASE_PROVIDER };
      if (cmd instanceof UpdateCommand) {
        return { Attributes: { ...BASE_PROVIDER, bio: 'Updated bio' } };
      }
      return {};
    });

    const res = await createProviderRoutes(deps)['PUT /v1/provider/me/profile'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/profile',
        userId: BASE_PROVIDER.userId,
        groups: ['VET'],
        body: { bio: 'Updated bio' },
      }),
    );
    expect((res as { statusCode: number }).statusCode).toBe(200);
    const updateCmd = send.mock.calls.find(([c]) => c instanceof UpdateCommand)?.[0] as UpdateCommand;
    expect(Object.values(updateCmd.input.ExpressionAttributeValues ?? {})).toContain('VET#COLOMBO');
    expect(updateCmd.input.ConditionExpression).toContain('#condUpdatedAt = :condUpdatedAt');

    // Simulate concurrent edit conflict
    const stale = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [BASE_PROVIDER] };
      if (cmd instanceof GetCommand) return { Item: BASE_PROVIDER };
      if (cmd instanceof UpdateCommand) {
        const err = new Error('Conditional check failed');
        err.name = 'ConditionalCheckFailedException';
        throw err;
      }
      return {};
    });
    const res409 = await createProviderRoutes(stale.deps)['PUT /v1/provider/me/profile'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/profile',
        userId: BASE_PROVIDER.userId,
        groups: ['VET'],
        body: { bio: 'Race edit' },
      }),
    );
    expect((res409 as { statusCode: number }).statusCode).toBe(409);
  });

  it('rejects a slotDurationMinutes change that existing 30-min services do not fit with 400', async () => {
    const { deps, send } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [BASE_PROVIDER] };
      if (cmd instanceof GetCommand) return { Item: BASE_PROVIDER };
      return {};
    });
    const res = await createProviderRoutes(deps)['PUT /v1/provider/me/profile'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/profile',
        userId: BASE_PROVIDER.userId,
        groups: ['VET'],
        body: { slotDurationMinutes: 60 },
      }),
    );
    expect((res as { statusCode: number }).statusCode).toBe(400);
    expect(send.mock.calls.some(([c]) => c instanceof UpdateCommand)).toBe(false);
  });

  it('preserves existing SVC_ ids and generates SVC_<ULID> for new services', async () => {
    const { deps, send } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [BASE_PROVIDER] };
      if (cmd instanceof GetCommand) return { Item: BASE_PROVIDER };
      if (cmd instanceof UpdateCommand) {
        const services = Object.values(cmd.input.ExpressionAttributeValues ?? {}).find(Array.isArray);
        return { Attributes: { ...BASE_PROVIDER, services } };
      }
      return {};
    });
    const res = await createProviderRoutes(deps)['PUT /v1/provider/me/services'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/services',
        userId: BASE_PROVIDER.userId,
        groups: ['VET'],
        body: {
          services: [
            { serviceId: 'SVC_ACTIVE_1', name: 'General Checkup', durationMin: 30, price: 2500, depositAmount: 500 },
            { name: 'Grooming', durationMin: 60, price: 4000, depositAmount: 0 },
          ],
        },
      }),
    );
    expect((res as { statusCode: number }).statusCode).toBe(200);

    const updateCmd = send.mock.calls.find(([c]) => c instanceof UpdateCommand)?.[0] as UpdateCommand;
    const saved = Object.values(updateCmd.input.ExpressionAttributeValues ?? {}).find(
      Array.isArray,
    ) as Array<{ serviceId: string }>;
    expect(saved[0].serviceId).toBe('SVC_ACTIVE_1');
    expect(saved[1].serviceId).toMatch(/^SVC_[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it('rejects misaligned service duration with 400 and updates policy cleanly', async () => {
    const { deps } = makeDeps(async (cmd) => {
      if (cmd instanceof QueryCommand) return { Items: [BASE_PROVIDER] };
      if (cmd instanceof GetCommand) return { Item: BASE_PROVIDER };
      if (cmd instanceof UpdateCommand) {
        return {
          Attributes: {
            ...BASE_PROVIDER,
            bookingPolicy: { cancelCutoffHours: 12, bookingWindowDays: 45, slotCapacity: 2 },
          },
        };
      }
      return {};
    });
    const routes = createProviderRoutes(deps);

    // 45-min service does not align with 30-min slotDurationMinutes
    const badSvc = await routes['PUT /v1/provider/me/services'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/services',
        userId: BASE_PROVIDER.userId,
        groups: ['VET'],
        body: {
          services: [{ name: 'Surgery', durationMin: 45, price: 8000, depositAmount: 1000 }],
        },
      }),
    );
    expect((badSvc as { statusCode: number }).statusCode).toBe(400);

    const okPolicy = await routes['PUT /v1/provider/me/policy'](
      makeEvent({
        routeKey: 'PUT /v1/provider/me/policy',
        userId: BASE_PROVIDER.userId,
        groups: ['VET'],
        body: { cancelCutoffHours: 12, bookingWindowDays: 45, slotCapacity: 2 },
      }),
    );
    expect((okPolicy as { statusCode: number }).statusCode).toBe(200);
  });
});