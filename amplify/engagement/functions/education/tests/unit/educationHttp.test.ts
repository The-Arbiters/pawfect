/**
 * Unit tests for the Education Hub HTTP helpers.
 * Pure functions only: no AWS, no network. Only `describe`, `it` and
 * `expect` are used from Vitest.
 */
import { describe, expect, it } from 'vitest';
import {
  ERROR_MESSAGES,
  errorResponse,
  jsonResponse,
  mapServiceError,
  parseJsonBody,
} from '../../lib/educationHttp';

function base64(text: string): string {
  return Buffer.from(text, 'utf-8').toString('base64');
}

function bodyOf(response: { body: string }): any {
  return JSON.parse(response.body);
}

// ─── Responses ────────────────────────────────────────────────────────────────

describe('jsonResponse', () => {
  it('sets the status, JSON content type, no-store caching and a JSON body', () => {
    const response = jsonResponse(201, { hello: 'world' });
    expect(response.statusCode).toBe(201);
    expect(response.headers).toEqual({
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    });
    expect(bodyOf(response)).toEqual({ hello: 'world' });
  });

  it('returns a fresh headers object every time', () => {
    const first = jsonResponse(200, {});
    first.headers['x-test'] = 'changed';
    expect(jsonResponse(200, {}).headers['x-test']).toBeUndefined();
  });
});

describe('errorResponse', () => {
  it('builds the standard error body with a fixed message', () => {
    const response = errorResponse(404, 'NOT_FOUND');
    expect(response.statusCode).toBe(404);
    expect(bodyOf(response)).toEqual({
      error: { code: 'NOT_FOUND', message: ERROR_MESSAGES.NOT_FOUND },
    });
  });

  it('includes details only when given', () => {
    const details = [{ field: 'title', message: 'Title is required.' }];
    expect(bodyOf(errorResponse(400, 'VALIDATION_ERROR', details)).error.details).toEqual(details);
    expect('details' in bodyOf(errorResponse(400, 'INVALID_JSON')).error).toBe(false);
  });

  it('uses a generic message for INTERNAL_ERROR', () => {
    const body = bodyOf(errorResponse(500, 'INTERNAL_ERROR'));
    expect(body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
  });
});

describe('mapServiceError', () => {
  it('maps VALIDATION to 400 VALIDATION_ERROR with the field errors as details', () => {
    const errors = [{ field: 'topicCategory', message: 'Category is required.' }];
    const response = mapServiceError({ kind: 'VALIDATION', errors });
    expect(response.statusCode).toBe(400);
    expect(bodyOf(response).error).toEqual({
      code: 'VALIDATION_ERROR',
      message: ERROR_MESSAGES.VALIDATION_ERROR,
      details: errors,
    });
  });

  it('maps NOT_FOUND to 404 NOT_FOUND', () => {
    const response = mapServiceError({ kind: 'NOT_FOUND' });
    expect(response.statusCode).toBe(404);
    expect(bodyOf(response).error.code).toBe('NOT_FOUND');
  });
});

// ─── parseJsonBody ────────────────────────────────────────────────────────────

describe('parseJsonBody: plain bodies', () => {
  it('returns undefined for a missing body', () => {
    expect(parseJsonBody({})).toEqual({ ok: true, value: undefined });
  });

  it('returns undefined for an empty or whitespace-only body', () => {
    expect(parseJsonBody({ body: '' })).toEqual({ ok: true, value: undefined });
    expect(parseJsonBody({ body: '  \n\t ' })).toEqual({ ok: true, value: undefined });
  });

  it('parses a JSON object', () => {
    expect(parseJsonBody({ body: '{"title":"Hi","readTimeMinutes":3}' })).toEqual({
      ok: true,
      value: { title: 'Hi', readTimeMinutes: 3 },
    });
  });

  it('passes arrays and single values through for the validators to reject', () => {
    expect(parseJsonBody({ body: '[1,2]' })).toEqual({ ok: true, value: [1, 2] });
    expect(parseJsonBody({ body: '"text"' })).toEqual({ ok: true, value: 'text' });
    expect(parseJsonBody({ body: 'null' })).toEqual({ ok: true, value: null });
  });

  it.each(['{', '{"title":}', "{'title':'single quotes'}", 'not json', '{"a":1}}'])(
    'rejects malformed JSON %j with 400 INVALID_JSON',
    (body) => {
      const result = parseJsonBody({ body });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.response.statusCode).toBe(400);
        expect(bodyOf(result.response).error.code).toBe('INVALID_JSON');
      }
    },
  );

  it('does not let a "__proto__" key change Object.prototype', () => {
    const result = parseJsonBody({ body: '{"__proto__":{"polluted":true},"title":"x"}' });
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    if (result.ok) {
      expect(Object.getPrototypeOf(result.value)).toBe(Object.prototype);
    }
  });
});

describe('parseJsonBody: base64 bodies', () => {
  it('decodes a valid base64 JSON body', () => {
    const body = base64('{"title":"Vaccines 101","body":"Text"}');
    expect(parseJsonBody({ body, isBase64Encoded: true })).toEqual({
      ok: true,
      value: { title: 'Vaccines 101', body: 'Text' },
    });
  });

  it('decodes non-ASCII UTF-8 text correctly', () => {
    const body = base64('{"title":"Pet café ✓"}');
    expect(parseJsonBody({ body, isBase64Encoded: true })).toEqual({
      ok: true,
      value: { title: 'Pet café ✓' },
    });
  });

  it('treats an empty base64 body as missing', () => {
    expect(parseJsonBody({ body: '', isBase64Encoded: true })).toEqual({ ok: true, value: undefined });
  });

  it('does not base64-decode when isBase64Encoded is false', () => {
    // "e30=" is base64 for "{}", but as plain text it is not JSON.
    const result = parseJsonBody({ body: 'e30=', isBase64Encoded: false });
    expect(result.ok).toBe(false);
  });

  it.each([
    ['characters outside the alphabet', 'e30*'],
    ['a length that is not a multiple of 4', 'e30'],
    ['padding in the middle', 'e3=0'],
    ['too much padding', 'e==='],
    ['embedded whitespace', 'e3 0='],
    ['URL-safe alphabet', 'e30_'],
  ])('rejects base64 with %s as 400 INVALID_JSON', (_label, body) => {
    const result = parseJsonBody({ body, isBase64Encoded: true });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.statusCode).toBe(400);
      expect(bodyOf(result.response).error.code).toBe('INVALID_JSON');
    }
  });

  it('rejects base64 that decodes to invalid UTF-8', () => {
    const body = Buffer.from([0xff, 0xfe, 0x7b, 0x7d]).toString('base64');
    const result = parseJsonBody({ body, isBase64Encoded: true });
    expect(result.ok).toBe(false);
  });

  it('rejects valid base64 that decodes to malformed JSON', () => {
    const result = parseJsonBody({ body: base64('{"title":'), isBase64Encoded: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(bodyOf(result.response).error.code).toBe('INVALID_JSON');
  });
});
