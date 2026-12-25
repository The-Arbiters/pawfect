/**
 * Unit tests for the Education Hub Lambda handlers and dependency wiring.
 *
 * Most tests inject a fake EducationService (defined below, test-only) that
 * records calls and returns queued results, so handler behaviour is tested on
 * its own. The "end to end in memory" tests use the real service and the real
 * DynamoDB repository with a fake document client. No AWS is used.
 */
import { describe, expect, it } from 'vitest';
import type { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { HttpApiEvent, HttpApiResponse } from '../../lib/educationHttp';
import type { EducationArticle } from '../../lib/educationRepository';
import type { EducationService, PublicArticle, ServiceResult } from '../../lib/educationService';
import {
  MalformedEducationRecordError,
  buildCategoryCreatedAt,
} from '../../lib/dynamoEducationRepository';
import {
  ADMIN_ROUTES,
  EDUCATION_ADMIN_ROLE_CLAIM_ENV,
  EDUCATION_ROUTES,
  EDUCATION_TABLE_NAME_ENV,
  MAX_CONTENT_ID_LENGTH,
  PROPOSED_EXTENSION_ROUTES,
  PUBLIC_ROUTES,
  createAdminHandler,
  createEducationServiceFromEnvironment,
  createPublicHandler,
  readRequiredEnv,
  type Logger,
} from '../../lib/educationHandlers';

// ─── Test data ────────────────────────────────────────────────────────────────

const ROLE_CLAIM = 'cognito:groups';
const ADMIN_SUB = 'admin-sub-1';
const ADMIN_CLAIMS = { sub: ADMIN_SUB, [ROLE_CLAIM]: ['ADMIN'] };
const OWNER_CLAIMS = { sub: 'owner-sub-1', [ROLE_CLAIM]: ['PET_OWNER'] };

const ARTICLE: EducationArticle = {
  contentId: 'article-1',
  title: 'Puppy vaccination schedule',
  body: 'Full article text.',
  topicCategory: 'VACCINATION',
  status: 'PUBLISHED',
  managedByAdminId: 'admin-sub-0',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};
const { managedByAdminId: _hidden, ...PUBLIC_ARTICLE } = ARTICLE;
const PUBLIC_VIEW: PublicArticle = PUBLIC_ARTICLE;

// ─── Test doubles ─────────────────────────────────────────────────────────────

type Method = keyof EducationService;

/** Records every call; answers with the queued result or throws the queued error. */
class FakeEducationService implements EducationService {
  readonly calls: Array<{ method: Method; args: unknown[] }> = [];
  private readonly results = new Map<Method, unknown>();
  private thrown: unknown;

  returns<M extends Method>(method: M, result: Awaited<ReturnType<EducationService[M]>>): this {
    this.results.set(method, result);
    return this;
  }

  throws(error: unknown): this {
    this.thrown = error;
    return this;
  }

  private respond<T>(method: Method, args: unknown[]): Promise<T> {
    this.calls.push({ method, args });
    if (this.thrown !== undefined) return Promise.reject(this.thrown);
    if (!this.results.has(method)) return Promise.reject(new Error(`No result queued for ${method}`));
    return Promise.resolve(this.results.get(method) as T);
  }

  listPublished(...args: unknown[]) { return this.respond<any>('listPublished', args); }
  getPublished(...args: unknown[]) { return this.respond<any>('getPublished', args); }
  listAll(...args: unknown[]) { return this.respond<any>('listAll', args); }
  create(...args: unknown[]) { return this.respond<any>('create', args); }
  update(...args: unknown[]) { return this.respond<any>('update', args); }
  archive(...args: unknown[]) { return this.respond<any>('archive', args); }
  republish(...args: unknown[]) { return this.respond<any>('republish', args); }
}

class RecordingLogger implements Logger {
  readonly entries: unknown[][] = [];
  error = (...args: unknown[]): void => {
    this.entries.push(args);
  };
}

/** Fake DynamoDB document client for the wiring and end-to-end tests. */
class FakeDocumentClient {
  readonly sent: any[] = [];
  private readonly responses: unknown[] = [];

  respondWith(...responses: unknown[]): this {
    this.responses.push(...responses);
    return this;
  }

  async send(command: unknown): Promise<any> {
    this.sent.push(command);
    if (this.responses.length === 0) throw new Error('No response queued');
    return this.responses.shift();
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });
const notFound = <T>(): ServiceResult<T> => ({ ok: false, error: { kind: 'NOT_FOUND' } });
const invalid = <T>(): ServiceResult<T> => ({
  ok: false,
  error: { kind: 'VALIDATION', errors: [{ field: 'title', message: 'Title is required.' }] },
});

function publicEvent(routeKey: string, extra: Partial<HttpApiEvent> = {}): HttpApiEvent {
  return { routeKey, requestContext: { requestId: 'req-public' }, ...extra };
}

function adminEvent(
  routeKey: string,
  extra: Partial<HttpApiEvent> = {},
  claims: Record<string, unknown> | undefined = ADMIN_CLAIMS,
): HttpApiEvent {
  return {
    routeKey,
    requestContext: { requestId: 'req-admin', authorizer: { jwt: { claims } } },
    ...extra,
  };
}

function bodyOf(response: HttpApiResponse): any {
  return JSON.parse(response.body);
}

function expectError(response: HttpApiResponse, status: number, code: string) {
  expect(response.statusCode).toBe(status);
  expect(bodyOf(response).error.code).toBe(code);
}

function adminHandlerWith(service: EducationService, logger: Logger = new RecordingLogger()) {
  return createAdminHandler({ service, roleClaimName: ROLE_CLAIM, logger });
}

/** A minimal valid admin event for each admin route. */
function validAdminEvent(routeKey: string, claims?: Record<string, unknown>): HttpApiEvent {
  return adminEvent(
    routeKey,
    { pathParameters: { contentId: 'article-1' }, body: '{"title":"New title"}' },
    claims,
  );
}

// ─── Route constants ──────────────────────────────────────────────────────────

describe('EDUCATION_ROUTES', () => {
  it('defines the seven route keys', () => {
    expect(EDUCATION_ROUTES).toEqual({
      LIST_PUBLISHED: 'GET /v1/education',
      GET_PUBLISHED: 'GET /v1/education/{contentId}',
      CREATE: 'POST /v1/education',
      UPDATE: 'PUT /v1/education/{contentId}',
      LIST_ALL: 'GET /v1/admin/education',
      ARCHIVE: 'POST /v1/education/{contentId}/archive',
      REPUBLISH: 'POST /v1/education/{contentId}/republish',
    });
  });

  it('marks the three routes beyond Blueprint v2 as proposed extensions', () => {
    expect(PROPOSED_EXTENSION_ROUTES).toEqual([
      'GET /v1/admin/education',
      'POST /v1/education/{contentId}/archive',
      'POST /v1/education/{contentId}/republish',
    ]);
  });

  it('splits routes into two public and five admin routes with no overlap', () => {
    expect(PUBLIC_ROUTES).toHaveLength(2);
    expect(ADMIN_ROUTES).toHaveLength(5);
    expect(PUBLIC_ROUTES.filter((route) => ADMIN_ROUTES.includes(route))).toEqual([]);
  });
});

// ─── 1. GET /v1/education ────────────────────────────────────────────────────────

describe('public: GET /v1/education (list published)', () => {
  it('returns 200 with articles and suggested categories, with no query', async () => {
    const service = new FakeEducationService().returns(
      'listPublished',
      ok({ articles: [PUBLIC_VIEW], suggestedCategories: [] }),
    );
    const response = await createPublicHandler({ service })(publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED));

    expect(response.statusCode).toBe(200);
    expect(bodyOf(response)).toEqual({ articles: [PUBLIC_VIEW], suggestedCategories: [] });
    expect(service.calls).toEqual([{ method: 'listPublished', args: [{}] }]);
  });

  it('passes category and q to the service unchanged', async () => {
    const service = new FakeEducationService().returns(
      'listPublished',
      ok({ articles: [], suggestedCategories: [] }),
    );
    await createPublicHandler({ service })(
      publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED, {
        queryStringParameters: { category: 'VACCINATION', q: 'puppy', other: 'ignored' },
      }),
    );
    expect(service.calls[0].args).toEqual([{ category: 'VACCINATION', q: 'puppy' }]);
  });

  it('keeps suggested categories when nothing matched', async () => {
    const service = new FakeEducationService().returns(
      'listPublished',
      ok({ articles: [], suggestedCategories: ['Vaccines', 'Emergency First Aid', 'Nutrition'] }),
    );
    const response = await createPublicHandler({ service })(publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED));
    expect(bodyOf(response).suggestedCategories).toEqual(['Vaccines', 'Emergency First Aid', 'Nutrition']);
  });

  it('returns 400 VALIDATION_ERROR with details for an invalid category', async () => {
    const service = new FakeEducationService().returns('listPublished', invalid());
    const response = await createPublicHandler({ service })(
      publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED, { queryStringParameters: { category: 'NOPE' } }),
    );
    expectError(response, 400, 'VALIDATION_ERROR');
    expect(bodyOf(response).error.details).toEqual([{ field: 'title', message: 'Title is required.' }]);
  });

  it('needs no authentication', async () => {
    const service = new FakeEducationService().returns(
      'listPublished',
      ok({ articles: [], suggestedCategories: [] }),
    );
    const response = await createPublicHandler({ service })({ routeKey: EDUCATION_ROUTES.LIST_PUBLISHED });
    expect(response.statusCode).toBe(200);
  });

  it('sends JSON and no-store headers', async () => {
    const service = new FakeEducationService().returns(
      'listPublished',
      ok({ articles: [], suggestedCategories: [] }),
    );
    const response = await createPublicHandler({ service })(publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED));
    expect(response.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(response.headers['cache-control']).toBe('no-store');
  });
});

// ─── 2. GET /v1/education/{contentId} ────────────────────────────────────────────

describe('public: GET /v1/education/{contentId} (get published)', () => {
  it('returns 200 { article }', async () => {
    const service = new FakeEducationService().returns('getPublished', ok(PUBLIC_VIEW));
    const response = await createPublicHandler({ service })(
      publicEvent(EDUCATION_ROUTES.GET_PUBLISHED, { pathParameters: { contentId: 'article-1' } }),
    );
    expect(response.statusCode).toBe(200);
    expect(bodyOf(response)).toEqual({ article: PUBLIC_VIEW });
    expect(service.calls).toEqual([{ method: 'getPublished', args: ['article-1'] }]);
  });

  it('returns 404 NOT_FOUND when the service reports not found', async () => {
    const service = new FakeEducationService().returns('getPublished', notFound());
    const response = await createPublicHandler({ service })(
      publicEvent(EDUCATION_ROUTES.GET_PUBLISHED, { pathParameters: { contentId: 'archived-1' } }),
    );
    expectError(response, 404, 'NOT_FOUND');
  });

  it.each([
    ['missing', undefined],
    ['blank', '   '],
    ['too long', 'x'.repeat(MAX_CONTENT_ID_LENGTH + 1)],
  ])('returns 404 without calling the service when contentId is %s', async (_label, contentId) => {
    const service = new FakeEducationService();
    const response = await createPublicHandler({ service })(
      publicEvent(EDUCATION_ROUTES.GET_PUBLISHED, { pathParameters: { contentId } }),
    );
    expectError(response, 404, 'NOT_FOUND');
    expect(service.calls).toEqual([]);
  });

  it('accepts a contentId of exactly the maximum length', async () => {
    const service = new FakeEducationService().returns('getPublished', notFound());
    const contentId = 'x'.repeat(MAX_CONTENT_ID_LENGTH);
    await createPublicHandler({ service })(
      publicEvent(EDUCATION_ROUTES.GET_PUBLISHED, { pathParameters: { contentId } }),
    );
    expect(service.calls).toHaveLength(1);
  });
});

// ─── Public handler: routing and failures ─────────────────────────────────────

describe('public handler: routing and failures', () => {
  it.each([...ADMIN_ROUTES, 'DELETE /v1/education/{contentId}', '$default'])(
    'returns 404 ROUTE_NOT_FOUND for %j without calling the service',
    async (routeKey) => {
      const service = new FakeEducationService();
      const response = await createPublicHandler({ service })(adminEvent(routeKey));
      expectError(response, 404, 'ROUTE_NOT_FOUND');
      expect(service.calls).toEqual([]);
    },
  );

  it('returns a generic 500 and logs only safe details when the service throws', async () => {
    const logger = new RecordingLogger();
    const service = new FakeEducationService().throws(new Error('SECRET article text in message'));
    const response = await createPublicHandler({ service, logger })(
      publicEvent(EDUCATION_ROUTES.GET_PUBLISHED, { pathParameters: { contentId: 'article-1' } }),
    );

    expectError(response, 500, 'INTERNAL_ERROR');
    expect(response.body).not.toContain('SECRET');
    expect(logger.entries).toEqual([
      [
        'Education request failed',
        {
          route: EDUCATION_ROUTES.GET_PUBLISHED,
          requestId: 'req-public',
          errorName: 'Error',
          contentId: 'article-1',
        },
      ],
    ]);
    expect(JSON.stringify(logger.entries)).not.toContain('SECRET');
  });

  it('returns 500 for a malformed stored record and logs its contentId and field only', async () => {
    const logger = new RecordingLogger();
    const service = new FakeEducationService().throws(new MalformedEducationRecordError('bad-1', 'title'));
    const response = await createPublicHandler({ service, logger })(publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED));

    expectError(response, 500, 'INTERNAL_ERROR');
    expect(logger.entries[0][1]).toEqual({
      route: EDUCATION_ROUTES.LIST_PUBLISHED,
      requestId: 'req-public',
      errorName: 'MalformedEducationRecordError',
      contentId: 'bad-1',
      field: 'title',
    });
  });

  it('handles a thrown non-Error value', async () => {
    const logger = new RecordingLogger();
    const service = new FakeEducationService().throws('plain string');
    const response = await createPublicHandler({ service, logger })(publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED));
    expectError(response, 500, 'INTERNAL_ERROR');
    expect((logger.entries[0][1] as Record<string, unknown>).errorName).toBe('string');
  });
});

// ─── Admin handler: authorization for all five routes ─────────────────────────

describe('admin handler: ADMIN authorization', () => {
  it('requires a role claim name', () => {
    const service = new FakeEducationService();
    expect(() => createAdminHandler({ service, roleClaimName: ' ' })).toThrow('roleClaimName is required');
  });

  it.each(ADMIN_ROUTES)('%s returns 401 without verified claims and never calls the service', async (route) => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)({
      routeKey: route,
      pathParameters: { contentId: 'article-1' },
      body: '{"title":"x"}',
    });
    expectError(response, 401, 'UNAUTHORIZED');
    expect(service.calls).toEqual([]);
  });

  it.each(ADMIN_ROUTES)('%s returns 401 when sub is missing, with zero service calls', async (route) => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)(
      validAdminEvent(route, { [ROLE_CLAIM]: ['ADMIN'] }),
    );
    expectError(response, 401, 'UNAUTHORIZED');
    expect(service.calls).toEqual([]);
  });

  it.each(ADMIN_ROUTES)('%s returns 403 for a signed-in non-admin, with zero service calls', async (route) => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)(validAdminEvent(route, OWNER_CLAIMS));
    expectError(response, 403, 'FORBIDDEN');
    expect(service.calls).toEqual([]);
  });

  it('returns 401/403 before parsing a malformed body', async () => {
    const service = new FakeEducationService();
    const handler = adminHandlerWith(service);
    const malformed = { body: '{not json' };
    expectError(await handler({ routeKey: EDUCATION_ROUTES.CREATE, ...malformed }), 401, 'UNAUTHORIZED');
    expectError(await handler(adminEvent(EDUCATION_ROUTES.CREATE, malformed, OWNER_CLAIMS)), 403, 'FORBIDDEN');
  });

  it('ignores identity supplied in the body or headers: the admin ID is always the verified sub', async () => {
    const service = new FakeEducationService().returns('create', ok(ARTICLE));
    const body = { title: 'T', body: 'B', topicCategory: 'VACCINATION', managedByAdminId: 'attacker', adminId: 'attacker' };
    await adminHandlerWith(service)(
      adminEvent(EDUCATION_ROUTES.CREATE, {
        body: JSON.stringify(body),
        headers: { 'x-admin-id': 'attacker' },
      }),
    );
    expect(service.calls[0].args[1]).toBe(ADMIN_SUB);
  });

  it('does not accept a role claim supplied in the body', async () => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)(
      adminEvent(
        EDUCATION_ROUTES.CREATE,
        { body: JSON.stringify({ [ROLE_CLAIM]: ['ADMIN'], role: 'ADMIN' }) },
        { sub: 'owner-sub-1' },
      ),
    );
    expectError(response, 403, 'FORBIDDEN');
    expect(service.calls).toEqual([]);
  });
});

// ─── 3. POST /v1/education ───────────────────────────────────────────────────────

describe('admin: POST /v1/education (create)', () => {
  const input = { title: 'T', body: 'B', topicCategory: 'VACCINATION' };

  it('returns 201 { article } and passes the parsed body and admin ID', async () => {
    const service = new FakeEducationService().returns('create', ok(ARTICLE));
    const response = await adminHandlerWith(service)(
      adminEvent(EDUCATION_ROUTES.CREATE, { body: JSON.stringify(input) }),
    );
    expect(response.statusCode).toBe(201);
    expect(bodyOf(response)).toEqual({ article: ARTICLE });
    expect(service.calls).toEqual([{ method: 'create', args: [input, ADMIN_SUB] }]);
  });

  it('decodes a base64 body', async () => {
    const service = new FakeEducationService().returns('create', ok(ARTICLE));
    await adminHandlerWith(service)(
      adminEvent(EDUCATION_ROUTES.CREATE, {
        body: Buffer.from(JSON.stringify(input)).toString('base64'),
        isBase64Encoded: true,
      }),
    );
    expect(service.calls[0].args[0]).toEqual(input);
  });

  it.each([
    ['malformed JSON', { body: '{"title":' }],
    ['malformed base64', { body: 'not*base64', isBase64Encoded: true }],
  ])('returns 400 INVALID_JSON for %s without calling the service', async (_label, extra) => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)(adminEvent(EDUCATION_ROUTES.CREATE, extra));
    expectError(response, 400, 'INVALID_JSON');
    expect(service.calls).toEqual([]);
  });

  it('passes a missing body to the service as undefined', async () => {
    const service = new FakeEducationService().returns('create', invalid());
    const response = await adminHandlerWith(service)(adminEvent(EDUCATION_ROUTES.CREATE));
    expect(service.calls[0].args).toEqual([undefined, ADMIN_SUB]);
    expectError(response, 400, 'VALIDATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR with details', async () => {
    const service = new FakeEducationService().returns('create', invalid());
    const response = await adminHandlerWith(service)(adminEvent(EDUCATION_ROUTES.CREATE, { body: '{}' }));
    expectError(response, 400, 'VALIDATION_ERROR');
    expect(bodyOf(response).error.details).toHaveLength(1);
  });
});

// ─── 4. PUT /v1/education/{contentId} ────────────────────────────────────────────

describe('admin: PUT /v1/education/{contentId} (update)', () => {
  it('returns 200 { article } and passes id, body and admin ID', async () => {
    const service = new FakeEducationService().returns('update', ok(ARTICLE));
    const response = await adminHandlerWith(service)(
      adminEvent(EDUCATION_ROUTES.UPDATE, {
        pathParameters: { contentId: 'article-1' },
        body: '{"title":"New"}',
      }),
    );
    expect(response.statusCode).toBe(200);
    expect(bodyOf(response)).toEqual({ article: ARTICLE });
    expect(service.calls).toEqual([{ method: 'update', args: ['article-1', { title: 'New' }, ADMIN_SUB] }]);
  });

  it('returns 404 when the service reports not found', async () => {
    const service = new FakeEducationService().returns('update', notFound());
    const response = await adminHandlerWith(service)(validAdminEvent(EDUCATION_ROUTES.UPDATE));
    expectError(response, 404, 'NOT_FOUND');
  });

  it('returns 400 VALIDATION_ERROR from the service', async () => {
    const service = new FakeEducationService().returns('update', invalid());
    const response = await adminHandlerWith(service)(validAdminEvent(EDUCATION_ROUTES.UPDATE));
    expectError(response, 400, 'VALIDATION_ERROR');
  });

  it('returns 400 INVALID_JSON without calling the service', async () => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)(
      adminEvent(EDUCATION_ROUTES.UPDATE, { pathParameters: { contentId: 'article-1' }, body: '{bad' }),
    );
    expectError(response, 400, 'INVALID_JSON');
    expect(service.calls).toEqual([]);
  });

  it('returns 404 for a missing contentId without calling the service', async () => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)(
      adminEvent(EDUCATION_ROUTES.UPDATE, { body: '{"title":"New"}' }),
    );
    expectError(response, 404, 'NOT_FOUND');
    expect(service.calls).toEqual([]);
  });
});

// ─── 5. GET /v1/admin/education (proposed extension) ─────────────────────────────

describe('admin: GET /v1/admin/education (list all, proposed extension)', () => {
  it('returns 200 { articles } in the order the service gives (newest first)', async () => {
    const older = { ...ARTICLE, contentId: 'old', createdAt: '2026-01-01T00:00:00.000Z' };
    const newer = { ...ARTICLE, contentId: 'new', status: 'ARCHIVED' as const, createdAt: '2026-12-01T00:00:00.000Z' };
    const service = new FakeEducationService().returns('listAll', ok([newer, older]));
    const response = await adminHandlerWith(service)(adminEvent(EDUCATION_ROUTES.LIST_ALL));

    expect(response.statusCode).toBe(200);
    expect(bodyOf(response).articles.map((a: EducationArticle) => a.contentId)).toEqual(['new', 'old']);
    expect(service.calls).toEqual([{ method: 'listAll', args: [] }]);
  });
});

// ─── 6 & 7. Archive / republish (proposed extensions) ─────────────────────────

describe.each([
  ['archive', EDUCATION_ROUTES.ARCHIVE] as const,
  ['republish', EDUCATION_ROUTES.REPUBLISH] as const,
])('admin: %s (proposed extension)', (method, route) => {
  it('returns 200 { article } and passes id and admin ID', async () => {
    const service = new FakeEducationService().returns(method, ok(ARTICLE));
    const response = await adminHandlerWith(service)(
      adminEvent(route, { pathParameters: { contentId: 'article-1' } }),
    );
    expect(response.statusCode).toBe(200);
    expect(bodyOf(response)).toEqual({ article: ARTICLE });
    expect(service.calls).toEqual([{ method, args: ['article-1', ADMIN_SUB] }]);
  });

  it('ignores any request body, even malformed JSON', async () => {
    const service = new FakeEducationService().returns(method, ok(ARTICLE));
    const response = await adminHandlerWith(service)(
      adminEvent(route, { pathParameters: { contentId: 'article-1' }, body: '{junk' }),
    );
    expect(response.statusCode).toBe(200);
  });

  it('returns 200 when the article is already in the target state (service is idempotent)', async () => {
    const service = new FakeEducationService().returns(method, ok(ARTICLE));
    const handler = adminHandlerWith(service);
    const event = adminEvent(route, { pathParameters: { contentId: 'article-1' } });
    expect((await handler(event)).statusCode).toBe(200);
    expect((await handler(event)).statusCode).toBe(200);
  });

  it('returns 404 when the service reports not found', async () => {
    const service = new FakeEducationService().returns(method, notFound());
    const response = await adminHandlerWith(service)(
      adminEvent(route, { pathParameters: { contentId: 'missing' } }),
    );
    expectError(response, 404, 'NOT_FOUND');
  });

  it('returns 404 for a missing contentId without calling the service', async () => {
    const service = new FakeEducationService();
    const response = await adminHandlerWith(service)(adminEvent(route));
    expectError(response, 404, 'NOT_FOUND');
    expect(service.calls).toEqual([]);
  });
});

// ─── Admin handler: routing and failures ──────────────────────────────────────

describe('admin handler: routing and failures', () => {
  it.each([...PUBLIC_ROUTES, 'DELETE /v1/education/{contentId}'])(
    'returns 404 ROUTE_NOT_FOUND for %j, before any identity check',
    async (routeKey) => {
      const service = new FakeEducationService();
      const response = await adminHandlerWith(service)({ routeKey });
      expectError(response, 404, 'ROUTE_NOT_FOUND');
      expect(service.calls).toEqual([]);
    },
  );

  it('returns a generic 500 and logs safe details when the service throws', async () => {
    const logger = new RecordingLogger();
    const service = new FakeEducationService().throws(new Error('DynamoDB said SECRET'));
    const response = await adminHandlerWith(service, logger)(
      adminEvent(EDUCATION_ROUTES.ARCHIVE, { pathParameters: { contentId: 'article-1' } }),
    );
    expectError(response, 500, 'INTERNAL_ERROR');
    expect(response.body).not.toContain('SECRET');
    expect(logger.entries[0][1]).toEqual({
      route: EDUCATION_ROUTES.ARCHIVE,
      requestId: 'req-admin',
      errorName: 'Error',
      contentId: 'article-1',
    });
    const logged = JSON.stringify(logger.entries);
    expect(logged).not.toContain('SECRET');
    expect(logged).not.toContain(ADMIN_SUB);
  });

  it('does not log request bodies when a create fails', async () => {
    const logger = new RecordingLogger();
    const service = new FakeEducationService().throws(new Error('boom'));
    await adminHandlerWith(service, logger)(
      adminEvent(EDUCATION_ROUTES.CREATE, { body: '{"title":"PRIVATE DRAFT","body":"PRIVATE BODY"}' }),
    );
    expect(JSON.stringify(logger.entries)).not.toContain('PRIVATE');
  });
});

// ─── Dependency wiring ────────────────────────────────────────────────────────

describe('readRequiredEnv', () => {
  it('returns the trimmed value', () => {
    expect(readRequiredEnv({ NAME: '  value  ' }, 'NAME')).toBe('value');
  });

  it.each([undefined, '', '   '])('throws a clear error for %j', (value) => {
    expect(() => readRequiredEnv({ NAME: value }, 'NAME')).toThrow('Environment variable NAME is required.');
  });
});

describe('createEducationServiceFromEnvironment', () => {
  it('uses the documented environment variable names', () => {
    expect(EDUCATION_TABLE_NAME_ENV).toBe('EDUCATION_TABLE_NAME');
    expect(EDUCATION_ADMIN_ROLE_CLAIM_ENV).toBe('EDUCATION_ADMIN_ROLE_CLAIM');
  });

  it.each([{}, { [EDUCATION_TABLE_NAME_ENV]: '' }, { [EDUCATION_TABLE_NAME_ENV]: '  ' }])(
    'throws when the table name is missing or blank (%j)',
    (env) => {
      expect(() => createEducationServiceFromEnvironment(env, new FakeDocumentClient())).toThrow(
        'Environment variable EDUCATION_TABLE_NAME is required.',
      );
    },
  );

  it('sends commands to the configured table', async () => {
    const client = new FakeDocumentClient().respondWith({ Item: undefined });
    const service = createEducationServiceFromEnvironment(
      { [EDUCATION_TABLE_NAME_ENV]: 'EducationalContent-abc123' },
      client,
    );
    await service.getPublished('article-1');
    const command = client.sent[0] as GetCommand;
    expect(command.input.TableName).toBe('EducationalContent-abc123');
    expect(command.input.Key).toEqual({ contentId: 'article-1' });
  });

  it('uses injected generateId and now', async () => {
    const client = new FakeDocumentClient().respondWith({});
    const service = createEducationServiceFromEnvironment({ [EDUCATION_TABLE_NAME_ENV]: 't' }, client, {
      generateId: () => 'fixed-id',
      now: () => '2026-12-23T00:00:00.000Z',
    });
    const result = await service.create({ title: 'T', body: 'B', topicCategory: 'VACCINATION' }, ADMIN_SUB);
    expect(result.ok && result.value.contentId).toBe('fixed-id');
    expect(result.ok && result.value.createdAt).toBe('2026-12-23T00:00:00.000Z');
  });

  it('defaults to random UUIDs and the current ISO time', async () => {
    const client = new FakeDocumentClient().respondWith({});
    const service = createEducationServiceFromEnvironment({ [EDUCATION_TABLE_NAME_ENV]: 't' }, client);
    const result = await service.create({ title: 'T', body: 'B', topicCategory: 'VACCINATION' }, ADMIN_SUB);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.contentId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(new Date(result.value.createdAt).toISOString()).toBe(result.value.createdAt);
    }
  });
});

// ─── End to end in memory (real service + real repository, fake client) ──────

describe('end to end in memory', () => {
  const env = { [EDUCATION_TABLE_NAME_ENV]: 'EducationalContent-test' };
  const storedItem = {
    ...ARTICLE,
    categoryCreatedAt: buildCategoryCreatedAt(ARTICLE.topicCategory, ARTICLE.createdAt),
  };

  it('public list never exposes managedByAdminId', async () => {
    const client = new FakeDocumentClient().respondWith({ Items: [storedItem] });
    const handler = createPublicHandler({ service: createEducationServiceFromEnvironment(env, client) });
    const response = await handler(publicEvent(EDUCATION_ROUTES.LIST_PUBLISHED));

    expect(response.statusCode).toBe(200);
    expect(bodyOf(response).articles).toEqual([PUBLIC_VIEW]);
    expect(response.body).not.toContain('managedByAdminId');
  });

  it('public get never exposes managedByAdminId', async () => {
    const client = new FakeDocumentClient().respondWith({ Item: storedItem });
    const handler = createPublicHandler({ service: createEducationServiceFromEnvironment(env, client) });
    const response = await handler(
      publicEvent(EDUCATION_ROUTES.GET_PUBLISHED, { pathParameters: { contentId: 'article-1' } }),
    );
    expect(bodyOf(response)).toEqual({ article: PUBLIC_VIEW });
    expect(response.body).not.toContain('managedByAdminId');
  });

  it('admin create stores the verified sub, not the one in the body', async () => {
    const client = new FakeDocumentClient().respondWith({});
    const handler = createAdminHandler({
      service: createEducationServiceFromEnvironment(env, client, {
        generateId: () => 'new-id',
        now: () => '2026-12-23T12:00:00.000Z',
      }),
      roleClaimName: ROLE_CLAIM,
      logger: new RecordingLogger(),
    });
    const response = await handler(
      adminEvent(EDUCATION_ROUTES.CREATE, {
        body: JSON.stringify({
          title: 'Kitten diet',
          body: 'Text',
          topicCategory: 'EMERGENCY_NUTRITION',
          managedByAdminId: 'attacker',
          status: 'ARCHIVED',
        }),
      }),
    );

    expect(response.statusCode).toBe(201);
    const put = client.sent[0] as PutCommand;
    expect(put.input.TableName).toBe('EducationalContent-test');
    expect(put.input.Item?.managedByAdminId).toBe(ADMIN_SUB);
    expect(put.input.Item?.status).toBe('PUBLISHED');
    expect(bodyOf(response).article.contentId).toBe('new-id');
  });

  it('a malformed stored record becomes a generic 500', async () => {
    const logger = new RecordingLogger();
    const client = new FakeDocumentClient().respondWith({ Item: { ...storedItem, title: '' } });
    const handler = createPublicHandler({ service: createEducationServiceFromEnvironment(env, client), logger });
    const response = await handler(
      publicEvent(EDUCATION_ROUTES.GET_PUBLISHED, { pathParameters: { contentId: 'article-1' } }),
    );
    expectError(response, 500, 'INTERNAL_ERROR');
    expect(logger.entries[0][1]).toMatchObject({ errorName: 'MalformedEducationRecordError', field: 'title' });
  });
});
