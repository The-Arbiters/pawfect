import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { NotFoundError } from '../../../shared/errors';
import { POLICIES } from '../../core/auth/policies';
import {
  withHandler,
  type ResolvedProviderSummary,
} from '../../core/middleware/withHandler';

interface FakeEventOptions {
  requestId?: string;
  claims?: Record<string, string | string[]>;
  body?: string;
  isBase64Encoded?: boolean;
  queryStringParameters?: Record<string, string>;
  pathParameters?: Record<string, string>;
}

function makeEvent(options: FakeEventOptions = {}): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: 'POST /v1/test',
    rawPath: '/v1/test',
    rawQueryString: '',
    headers: {},
    isBase64Encoded: options.isBase64Encoded ?? false,
    body: options.body,
    queryStringParameters: options.queryStringParameters,
    pathParameters: options.pathParameters,
    requestContext: {
      requestId: options.requestId ?? 'req-mw-1',
      ...(options.claims
        ? { authorizer: { jwt: { claims: options.claims, scopes: [] } } }
        : {}),
    },
  } as unknown as APIGatewayProxyEventV2;
}

function parseResponseBody<T = Record<string, unknown>>(
  res: APIGatewayProxyStructuredResultV2,
): T {
  return JSON.parse(res.body ?? '{}') as T;
}

const APPROVED_VET_PROFILE: ResolvedProviderSummary = {
  providerId: 'PROV_A',
  tenantId: 'TEN_A',
  providerType: 'VET',
  status: 'APPROVED',
};

const createRuleSchema = z.object({
  dayOfWeek: z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']),
  slotDurationMinutes: z.number().int().min(15).max(120),
});

describe('Layer 2: Request Middleware (withHandler.ts)', () => {
  it('allows PUBLIC routes without JWT claims and merges custom headers with content-type', async () => {
    const inner = vi.fn().mockResolvedValue({
      statusCode: 200,
      data: { ok: true },
      headers: { etag: '"v1"' },
    });

    const wrapped = withHandler({ policy: POLICIES.PUBLIC }, inner);
    const res = await wrapped(makeEvent());

    expect(res.statusCode).toBe(200);
    expect(res.headers).toMatchObject({
      'content-type': 'application/json',
      etag: '"v1"',
    });
    expect(parseResponseBody(res)).toEqual({ ok: true });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(inner.mock.calls[0][0].ctx).toEqual({
      requestId: 'req-mw-1',
      userId: '',
      groups: [],
      isAdmin: false,
    });
  });

  it('rejects missing JWT claims with 401 before calling provider lookup or handler', async () => {
    const resolveProvider = vi.fn();
    const inner = vi.fn();

    const wrapped = withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        resolveProviderByUser: resolveProvider,
      },
      inner,
    );

    const res = await wrapped(makeEvent({ requestId: 'req-unauth-1' }));
    const body = parseResponseBody<{ error: { code: string; requestId: string } }>(res);

    expect(res.statusCode).toBe(401);
    expect(body.error.code).toBe('UNAUTHORIZED');
    expect(body.error.requestId).toBe('req-unauth-1');
    expect(resolveProvider).not.toHaveBeenCalled();
    expect(inner).not.toHaveBeenCalled();
  });

  it('blocks wrong Cognito role at Stage 1 with 403 BEFORE touching DynamoDB', async () => {
    const resolveProvider = vi.fn();
    const inner = vi.fn();

    const wrapped = withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        resolveProviderByUser: resolveProvider,
      },
      inner,
    );

    const res = await wrapped(
      makeEvent({
        claims: { sub: 'user-owner-1', 'cognito:groups': ['PET_OWNER'] },
      }),
    );
    const body = parseResponseBody<{ error: { code: string } }>(res);

    expect(res.statusCode).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN');
    expect(resolveProvider).not.toHaveBeenCalled();
    expect(inner).not.toHaveBeenCalled();
  });

  it('resolves tenantId/providerId strictly server-side and ignores spoofed client query params', async () => {
    const resolveProvider = vi.fn().mockResolvedValue(APPROVED_VET_PROFILE);

    const wrapped = withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        resolveProviderByUser: resolveProvider,
      },
      ({ ctx }) => ({
        statusCode: 200,
        data: { tenantId: ctx.tenantId, providerId: ctx.providerId },
      }),
    );

    const res = await wrapped(
      makeEvent({
        claims: {
          sub: 'user-vet-a',
          email: 'vet@clinic-a.lk',
          'cognito:groups': ['PET_OWNER', 'VET'],
        },
        queryStringParameters: {
          tenantId: 'TEN_SPOOFED_CLINIC',
          providerId: 'PROV_SPOOFED',
        },
      }),
    );

    expect(res.statusCode).toBe(200);
    expect(resolveProvider).toHaveBeenCalledWith('user-vet-a');
    expect(parseResponseBody(res)).toEqual({
      tenantId: 'TEN_A',
      providerId: 'PROV_A',
    });
  });

  it('blocks SUSPENDED providers at Stage 2 with 403 PROVIDER_NOT_APPROVED', async () => {
    const resolveProvider = vi.fn().mockResolvedValue({
      ...APPROVED_VET_PROFILE,
      status: 'SUSPENDED',
    });
    const inner = vi.fn();

    const wrapped = withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        resolveProviderByUser: resolveProvider,
      },
      inner,
    );

    const res = await wrapped(
      makeEvent({
        claims: { sub: 'user-vet-a', 'cognito:groups': ['PET_OWNER', 'VET'] },
      }),
    );
    const body = parseResponseBody<{
      error: { code: string; details: { status: string } };
    }>(res);

    expect(res.statusCode).toBe(403);
    expect(body.error.code).toBe('PROVIDER_NOT_APPROVED');
    expect(body.error.details).toEqual({ status: 'SUSPENDED' });
    expect(inner).not.toHaveBeenCalled();
  });

  it('allows pending providers (holding only PET_OWNER) on PROVIDER_SELF_OR_PENDING', async () => {
    const resolveProvider = vi.fn().mockResolvedValue({
      ...APPROVED_VET_PROFILE,
      status: 'PENDING_APPROVAL',
    });

    const wrapped = withHandler(
      {
        policy: POLICIES.PROVIDER_SELF_OR_PENDING,
        resolveProviderByUser: resolveProvider,
      },
      ({ ctx }) => ({
        data: { providerStatus: ctx.providerStatus, tenantId: ctx.tenantId },
      }),
    );

    const res = await wrapped(
      makeEvent({
        claims: { sub: 'user-new-vet', 'cognito:groups': ['PET_OWNER'] },
      }),
    );

    expect(res.statusCode).toBe(200);
    expect(parseResponseBody(res)).toEqual({
      providerStatus: 'PENDING_APPROVAL',
      tenantId: 'TEN_A',
    });
  });

  it('returns 400 VALIDATION_ERROR on malformed JSON body before calling handler', async () => {
    const inner = vi.fn();

    const wrapped = withHandler(
      {
        policy: POLICIES.PUBLIC,
        schemas: { body: createRuleSchema },
      },
      inner,
    );

    const res = await wrapped(makeEvent({ body: '{broken-json' }));
    const body = parseResponseBody<{ error: { code: string; message: string } }>(res);

    expect(res.statusCode).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.message).toBe('Request body must be valid JSON');
    expect(inner).not.toHaveBeenCalled();
  });

  it('decodes Base64-encoded JSON body and validates body, query, and params via Zod', async () => {
    const encoded = Buffer.from(
      JSON.stringify({ dayOfWeek: 'MON', slotDurationMinutes: 30 }),
      'utf8',
    ).toString('base64');

    const wrapped = withHandler(
      {
        policy: POLICIES.PUBLIC,
        schemas: {
          body: createRuleSchema,
          query: z.object({ district: z.string().min(1) }),
          params: z.object({ id: z.string().startsWith('PROV_') }),
        },
      },
      ({ body, query, params }) => ({
        statusCode: 201,
        data: { body, query, params },
      }),
    );

    const res = await wrapped(
      makeEvent({
        body: encoded,
        isBase64Encoded: true,
        queryStringParameters: { district: 'COLOMBO' },
        pathParameters: { id: 'PROV_123' },
      }),
    );

    expect(res.statusCode).toBe(201);
    expect(parseResponseBody(res)).toEqual({
      body: { dayOfWeek: 'MON', slotDurationMinutes: 30 },
      query: { district: 'COLOMBO' },
      params: { id: 'PROV_123' },
    });
  });

  it('returns field-level Zod issues on 400 VALIDATION_ERROR', async () => {
    const inner = vi.fn();

    const wrapped = withHandler(
      {
        policy: POLICIES.PUBLIC,
        schemas: { body: createRuleSchema },
      },
      inner,
    );

    const res = await wrapped(
      makeEvent({
        body: JSON.stringify({ dayOfWeek: 'MON', slotDurationMinutes: 5 }),
      }),
    );
    const body = parseResponseBody<{
      error: {
        code: string;
        details: { source: string; issues: Array<{ path: string; message: string }> };
      };
    }>(res);

    expect(res.statusCode).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details.source).toBe('body');
    expect(body.error.details.issues[0].path).toBe('slotDurationMinutes');
    expect(inner).not.toHaveBeenCalled();
  });

  it('catches AppError subclasses (404) and masks unexpected errors (500) without leaking PII', async () => {
    const notFoundRoute = withHandler({ policy: POLICIES.PUBLIC }, () => {
      throw new NotFoundError('Appointment not found');
    });

    const res404 = await notFoundRoute(makeEvent({ requestId: 'req-404' }));
    expect(res404.statusCode).toBe(404);
    expect(parseResponseBody(res404)).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Appointment not found',
        details: null,
        requestId: 'req-404',
      },
    });

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const crashingRoute = withHandler({ policy: POLICIES.PUBLIC }, () => {
        throw new Error('DynamoDB leak: sensitive-owner@example.com');
      });

      const res500 = await crashingRoute(makeEvent({ requestId: 'req-500' }));
      expect(res500.statusCode).toBe(500);
      expect(res500.body).not.toContain('sensitive-owner@example.com');
      expect(parseResponseBody(res500)).toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: null,
          requestId: 'req-500',
        },
      });
      expect(consoleSpy).toHaveBeenCalledTimes(1);
    } finally {
      consoleSpy.mockRestore();
    }
  });
});

describe('Layer 2: default provider lookup and response shaping', () => {
  const vetEvent = () =>
    makeEvent({
      claims: { sub: 'user-vet-a', 'cognito:groups': ['PET_OWNER', 'VET'] },
    });

  async function runWithSend(send: ReturnType<typeof vi.fn>) {
    const inner = vi.fn();
    const wrapped = withHandler(
      {
        policy: POLICIES.APPROVED_PROVIDER,
        providerRepoDeps: { docClient: { send }, tableName: 'Providers' },
      },
      inner,
    );
    const res = await wrapped(vetEvent());
    expect(inner).not.toHaveBeenCalled();
    return res;
  }

  it('returns 403 PROVIDER_PROFILE_REQUIRED when no profile matches', async () => {
    const send = vi.fn().mockResolvedValue({ Items: [] });
    const res = await runWithSend(send);

    expect(res.statusCode).toBe(403);
    expect(parseResponseBody<{ error: { code: string } }>(res).error.code).toBe(
      'PROVIDER_PROFILE_REQUIRED',
    );
    expect(send.mock.calls[0][0].input.ExpressionAttributeValues).toEqual({
      ':userId': 'user-vet-a',
    });
  });

  it.each([
    [
      'duplicate profiles',
      vi.fn().mockResolvedValue({
        Items: [APPROVED_VET_PROFILE, APPROVED_VET_PROFILE],
      }),
    ],
    ['a DynamoDB error', vi.fn().mockRejectedValue(new Error('throttled'))],
  ])('returns 500 INTERNAL_ERROR on %s', async (_label, send) => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const res = await runWithSend(send);
      expect(res.statusCode).toBe(500);
      expect(parseResponseBody<{ error: { code: string } }>(res).error.code).toBe(
        'INTERNAL_ERROR',
      );
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it('lowercases custom headers so content-type is never duplicated', async () => {
    const wrapped = withHandler({ policy: POLICIES.PUBLIC }, () => ({
      data: {},
      headers: { 'Content-Type': 'application/problem+json', ETag: '"v1"' },
    }));

    const res = await wrapped(makeEvent());
    expect(res.headers).toEqual({
      'content-type': 'application/problem+json',
      etag: '"v1"',
    });
  });

  it('returns no body and no content-type on 204', async () => {
    const wrapped = withHandler({ policy: POLICIES.PUBLIC }, () => ({
      statusCode: 204,
      data: null,
      headers: { ETag: '"v2"' },
    }));

    const res = await wrapped(makeEvent());
    expect(res.statusCode).toBe(204);
    expect(res.body).toBeUndefined();
    expect(res.headers).toEqual({ etag: '"v2"' });
  });
});
