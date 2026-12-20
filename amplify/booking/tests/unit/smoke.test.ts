import { describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../../shared/errors';
import { errorResponse, json } from '../../../shared/http';

describe('shared http/errors smoke test', () => {
  it('json() serialises the body with a JSON content-type', () => {
    const res = json(200, { ok: true });
    expect(res.statusCode).toBe(200);
    expect(res.headers).toEqual({ 'content-type': 'application/json' });
    expect(JSON.parse(res.body as string)).toEqual({ ok: true });
  });

  it('errorResponse() maps AppError subclasses to their status and code', () => {
    const res = errorResponse(new NotFoundError('Booking not found', { id: 'b1' }), 'req-1');
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body as string)).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Booking not found',
        details: { id: 'b1' },
        requestId: 'req-1',
      },
    });
  });

  it('errorResponse() hides unknown errors behind a generic 500', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = errorResponse(new Error('db password leaked'), 'req-2');
    expect(res.statusCode).toBe(500);
    expect(JSON.parse(res.body as string)).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: null,
        requestId: 'req-2',
      },
    });
  });
});
