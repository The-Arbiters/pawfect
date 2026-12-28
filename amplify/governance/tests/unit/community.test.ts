import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';
import { createCommunityRoutes } from '../../functions/community/routes';
import { COMMUNITY_PROTECTED_ROUTES, type CommunityRoute } from '../../functions/community/types';

const OWNER = { sub: 'user-1', 'cognito:groups': '[PET_OWNER]' };
const ADMIN = { sub: 'admin-1', 'cognito:groups': '[PET_OWNER ADMIN]' };
const RESOLVE = 'POST /v1/lost-found/{reportId}/resolve';
const REPORT = {
  type: 'LOST',
  petName: 'Milo',
  location: 'Nawala',
  contact: '+94 77 123 4567',
};
const EVENT = { type: 'EVENT', scope: 'LOCAL', title: 'Pet Day', description: 'Bring your dog' };

function setup() {
  const db = vi.fn().mockResolvedValue({ Attributes: {}, Items: [] });
  const routes = createCommunityRoutes({
    docClient: { send: db } as never,
    lostFoundTable: 'Reports',
    newsTable: 'News',
  });
  async function call(
    route: CommunityRoute,
    claims?: Record<string, string>,
    options: { body?: unknown; params?: Record<string, string> } = {},
  ) {
    const res = await routes[route]({
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      pathParameters: options.params,
      requestContext: { requestId: 'req-1', authorizer: claims && { jwt: { claims } } },
    } as unknown as APIGatewayProxyEventV2);
    return { status: res.statusCode, body: JSON.parse(res.body ?? '{}') };
  }
  return { db, call };
}

function conditionFailure(item?: unknown) {
  return Object.assign(new Error('failed'), { name: 'ConditionalCheckFailedException', Item: item });
}

describe('lost and found', () => {
  it('stores every new report as PENDING under the signed-in user', async () => {
    const { db, call } = setup();
    const res = await call('POST /v1/lost-found', OWNER, {
      body: { ...REPORT, status: 'PUBLISHED', reporterId: 'someone-else' },
    });
    expect(res.status).toBe(201);
    expect(db.mock.calls[0][0].input.Item).toMatchObject({
      reporterId: 'user-1',
      status: 'PENDING',
    });
  });

  it('shows visitors published reports only, without private fields', async () => {
    const { db, call } = setup();
    db.mockResolvedValueOnce({
      Items: [
        { ...REPORT, reportId: 'r1', createdAt: 'now', status: 'PUBLISHED', reporterId: 'user-1', reviewedByAdminId: 'admin-1' },
      ],
    });
    const res = await call('GET /v1/lost-found');
    expect(res.status).toBe(200);
    expect(db.mock.calls[0][0].input.ExpressionAttributeValues).toEqual({ ':value': 'PUBLISHED' });
    expect(res.body.reports).toEqual([{ ...REPORT, reportId: 'r1', createdAt: 'now' }]);
  });

  it('lets only the reporter or an admin close a report', async () => {
    const { db, call } = setup();
    const params = { reportId: 'r1' };

    await call(RESOLVE, OWNER, { params });
    expect(db.mock.calls[0][0].input.ConditionExpression).toContain('reporterId = :ownerId');
    expect(db.mock.calls[0][0].input.ExpressionAttributeValues[':ownerId']).toBe('user-1');

    await call(RESOLVE, ADMIN, { params });
    expect(db.mock.calls[1][0].input.ConditionExpression).not.toContain('reporterId');

    db.mockRejectedValueOnce(conditionFailure({ reporterId: { S: 'user-2' } }));
    expect((await call(RESOLVE, OWNER, { params })).status).toBe(403);
    db.mockRejectedValueOnce(conditionFailure({ reporterId: { S: 'user-1' } }));
    expect((await call(RESOLVE, OWNER, { params })).status).toBe(409);
    db.mockRejectedValueOnce(conditionFailure());
    expect((await call(RESOLVE, OWNER, { params })).status).toBe(404);
  });

  it('needs a reason to reject, and rejects bad phone numbers and photo paths', async () => {
    const { db, call } = setup();
    const reject = await call('POST /v1/admin/lost-found/{reportId}/reject', ADMIN, {
      params: { reportId: 'r1' },
      body: { reason: ' ' },
    });
    expect(reject.status).toBe(400);
    for (const change of [{ contact: 'call me' }, { photoPath: 'credentials/a/b.pdf' }]) {
      const res = await call('POST /v1/lost-found', OWNER, { body: { ...REPORT, ...change } });
      expect(res.status).toBe(400);
    }
    expect(db).not.toHaveBeenCalled();
  });
});

describe('news and events', () => {
  it('is public and merges both types, newest first', async () => {
    const { db, call } = setup();
    db.mockResolvedValueOnce({ Items: [{ newsId: 'n1', createdAt: '2026-01-01' }] });
    db.mockResolvedValueOnce({ Items: [{ newsId: 'e1', createdAt: '2026-02-01' }] });
    const res = await call('GET /v1/news');
    expect(res.body.news.map((n: { newsId: string }) => n.newsId)).toEqual(['e1', 'n1']);
  });

  it('requires a date for events', async () => {
    const { call } = setup();
    expect((await call('POST /v1/admin/news', ADMIN, { body: EVENT })).status).toBe(400);
    const body = { ...EVENT, eventDate: '2027-01-10T03:00:00.000Z' };
    expect((await call('POST /v1/admin/news', ADMIN, { body })).status).toBe(201);
  });

  it('returns 404 when updating a deleted post', async () => {
    const { db, call } = setup();
    db.mockRejectedValueOnce(conditionFailure());
    const res = await call('PUT /v1/admin/news/{newsId}', ADMIN, {
      params: { newsId: 'n1' },
      body: { ...EVENT, type: 'NEWS' },
    });
    expect(res.status).toBe(404);
  });
});

it('blocks visitors from protected routes and non-admins from admin routes', async () => {
  const { db, call } = setup();
  for (const route of COMMUNITY_PROTECTED_ROUTES) {
    expect((await call(route)).status).toBe(401);
    if (route.includes('/admin/')) expect((await call(route, OWNER)).status).toBe(403);
  }
  expect(db).not.toHaveBeenCalled();
});
