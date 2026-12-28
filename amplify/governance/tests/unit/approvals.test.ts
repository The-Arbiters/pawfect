import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';
import type { ApprovalRoute } from '../../functions/approvals/types';
import { createApprovalRoutes } from '../../functions/approvals/routes';

const OWNER = { sub: 'user-1', email: 'vet@example.com', 'cognito:groups': '[PET_OWNER]' };
const ADMIN = { sub: 'admin-1', email: 'admin@example.com', 'cognito:groups': '[PET_OWNER ADMIN]' };
const TARGET = { userId: 'user-1', role: 'VET' };
const APPROVE = 'POST /v1/admin/approvals/{userId}/{role}/approve';
const REJECT = 'POST /v1/admin/approvals/{userId}/{role}/reject';

const APPLICATION = {
  requestedRole: 'VET',
  applicantName: 'Dr. Silva',
  credentialDocumentPath: 'credentials/ap-southeast-2:abc/1-licence.pdf',
  credentialFileName: 'licence.pdf',
};

function conditionFailure(item?: unknown) {
  return Object.assign(new Error('failed'), { name: 'ConditionalCheckFailedException', Item: item });
}

function setup() {
  const db = vi.fn().mockResolvedValue({ Attributes: {}, Items: [] });
  const cognito = vi.fn().mockResolvedValue({});
  const routes = createApprovalRoutes({
    docClient: { send: db } as never,
    cognito: { send: cognito } as never,
    tableName: 'Approvals',
    userPoolId: 'pool-1',
  });

  async function call(
    route: ApprovalRoute,
    claims: Record<string, string>,
    options: { body?: unknown; params?: Record<string, string>; query?: Record<string, string> } = {},
  ) {
    const res = await routes[route]({
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      pathParameters: options.params,
      queryStringParameters: options.query,
      requestContext: { requestId: 'req-1', authorizer: { jwt: { claims } } },
    } as unknown as APIGatewayProxyEventV2);
    return { status: res.statusCode, body: JSON.parse(res.body ?? '{}') };
  }
  return { db, cognito, call };
}

describe('submitting an application', () => {
  it('takes identity from the token and always starts as PENDING', async () => {
    const { db, call } = setup();
    const res = await call('POST /v1/approvals', OWNER, {
      body: { ...APPLICATION, status: 'APPROVED', userId: 'someone-else', applicantEmail: 'x@y.z' },
    });

    expect(res.status).toBe(201);
    expect(db.mock.calls[0][0].input.Item).toMatchObject({
      userId: 'user-1',
      applicantEmail: 'vet@example.com',
      status: 'PENDING',
    });
  });

  it('rejects ADMIN as a requested role and paths outside credentials/', async () => {
    const { db, call } = setup();
    for (const change of [{ requestedRole: 'ADMIN' }, { credentialDocumentPath: 'pet-photos/a/b.png' }]) {
      const res = await call('POST /v1/approvals', OWNER, { body: { ...APPLICATION, ...change } });
      expect(res.status).toBe(400);
    }
    expect(db).not.toHaveBeenCalled();
  });

  it('returns 409 when an open or approved application exists', async () => {
    const { db, call } = setup();
    db.mockRejectedValueOnce(conditionFailure());
    expect((await call('POST /v1/approvals', OWNER, { body: APPLICATION })).status).toBe(409);
  });
});

describe('reviewing applications', () => {
  it('blocks everyone except ADMIN before touching the database', async () => {
    const { db, cognito, call } = setup();
    const options = { params: TARGET, body: { reason: 'x' } };
    for (const route of ['GET /v1/admin/approvals', APPROVE, REJECT] as const) {
      expect((await call(route, OWNER, options)).status).toBe(403);
    }
    expect(db).not.toHaveBeenCalled();
    expect(cognito).not.toHaveBeenCalled();
  });

  it('lists PENDING by default', async () => {
    const { db, call } = setup();
    expect((await call('GET /v1/admin/approvals', ADMIN)).status).toBe(200);
    expect(db.mock.calls[0][0].input.ExpressionAttributeValues).toEqual({ ':status': 'PENDING' });
  });

  it('approves, records the admin and grants the requested role', async () => {
    const { db, cognito, call } = setup();
    expect((await call(APPROVE, ADMIN, { params: TARGET })).status).toBe(200);
    expect(db.mock.calls[0][0].input.ExpressionAttributeValues[':adminId']).toBe('admin-1');
    expect(cognito.mock.calls[0][0].input).toEqual({
      UserPoolId: 'pool-1',
      Username: 'user-1',
      GroupName: 'VET',
    });
  });

  it('puts the application back to PENDING when the role cannot be granted', async () => {
    const { db, cognito, call } = setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cognito.mockRejectedValueOnce(new Error('Cognito is down'));
    expect((await call(APPROVE, ADMIN, { params: TARGET })).status).toBe(500);
    expect(db.mock.calls[1][0].input.ExpressionAttributeValues).toEqual({ ':pending': 'PENDING' });
  });

  it('requires a reason to reject, and never grants a role', async () => {
    const { db, cognito, call } = setup();
    expect((await call(REJECT, ADMIN, { params: TARGET, body: { reason: '  ' } })).status).toBe(400);
    expect(db).not.toHaveBeenCalled();

    const res = await call(REJECT, ADMIN, { params: TARGET, body: { reason: 'Licence expired' } });
    expect(res.status).toBe(200);
    expect(db.mock.calls[0][0].input.ExpressionAttributeValues[':reason']).toBe('Licence expired');
    expect(cognito).not.toHaveBeenCalled();
  });

  it('returns 409 for a second decision and 404 for an unknown application', async () => {
    const { db, cognito, call } = setup();
    db.mockRejectedValueOnce(conditionFailure({ status: 'APPROVED' }));
    expect((await call(APPROVE, ADMIN, { params: TARGET })).status).toBe(409);
    db.mockRejectedValueOnce(conditionFailure());
    expect((await call(APPROVE, ADMIN, { params: TARGET })).status).toBe(404);
    expect(cognito).not.toHaveBeenCalled();
  });
});
