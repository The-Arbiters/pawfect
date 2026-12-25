/**
 * Education Hub: HTTP helpers for the Lambda handlers (Member 4).
 *
 * Small, Education-only helpers that turn API Gateway HTTP API events into
 * plain values and service results into HTTP responses. They contain no
 * business rules: all field validation stays in educationRules.ts.
 *
 * The event and response types below are a local subset of the HTTP API
 * payload format 2.0, so no extra type package is needed.
 */
import type { FieldError } from './educationRules';
import type { ServiceError } from './educationService';

// ─── Types ────────────────────────────────────────────────────────────────────

/** The parts of an API Gateway HTTP API (payload 2.0) event the handlers read. */
export interface HttpApiEvent {
  /** e.g. "PUT /v1/education/{contentId}" */
  routeKey: string;
  rawPath?: string;
  headers?: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined>;
  pathParameters?: Record<string, string | undefined>;
  body?: string;
  isBase64Encoded?: boolean;
  requestContext?: {
    requestId?: string;
    authorizer?: {
      /** Claims set by the API Gateway JWT authorizer after it verified the token. */
      jwt?: { claims?: Record<string, unknown> };
    };
  };
}

/** A Lambda response in the HTTP API format. */
export interface HttpApiResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'ROUTE_NOT_FOUND'
  | 'INTERNAL_ERROR';

/** Body of every error response. */
export interface ErrorBody {
  error: { code: ErrorCode; message: string; details?: FieldError[] };
}

export type ParsedBody = { ok: true; value: unknown } | { ok: false; response: HttpApiResponse };

// ─── Constants ────────────────────────────────────────────────────────────────

/** Sent on every response. Articles must show changes immediately, so nothing is cached. */
export const RESPONSE_HEADERS: Readonly<Record<string, string>> = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
};

/** Fixed messages: error responses never include internal error text. */
export const ERROR_MESSAGES: Readonly<Record<ErrorCode, string>> = {
  VALIDATION_ERROR: 'The request contains invalid data.',
  INVALID_JSON: 'The request body is not valid JSON.',
  UNAUTHORIZED: 'Authentication is required.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested article was not found.',
  ROUTE_NOT_FOUND: 'The requested route was not found.',
  INTERNAL_ERROR: 'An unexpected error occurred.',
};

/** Standard base64 alphabet, padded, length a multiple of 4 (checked separately). */
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;

// ─── Responses ────────────────────────────────────────────────────────────────

export function jsonResponse(statusCode: number, body: unknown): HttpApiResponse {
  return { statusCode, headers: { ...RESPONSE_HEADERS }, body: JSON.stringify(body) };
}

export function errorResponse(
  statusCode: number,
  code: ErrorCode,
  details?: FieldError[],
): HttpApiResponse {
  const body: ErrorBody = { error: { code, message: ERROR_MESSAGES[code] } };
  if (details !== undefined) body.error.details = details;
  return jsonResponse(statusCode, body);
}

/** VALIDATION → 400 with field details; NOT_FOUND → 404. */
export function mapServiceError(error: ServiceError): HttpApiResponse {
  switch (error.kind) {
    case 'VALIDATION':
      return errorResponse(400, 'VALIDATION_ERROR', error.errors);
    case 'NOT_FOUND':
      return errorResponse(404, 'NOT_FOUND');
  }
}

// ─── Request body ─────────────────────────────────────────────────────────────

/**
 * Reads the JSON request body.
 *
 * - Missing, empty or whitespace-only body → { ok: true, value: undefined }
 *   (the validators then report "Request body must be a JSON object").
 * - Base64 bodies are checked strictly: wrong alphabet, wrong length, bad
 *   padding or bytes that are not valid UTF-8 → 400 INVALID_JSON.
 * - Malformed JSON → 400 INVALID_JSON.
 * - Valid JSON of any shape is returned as-is; the validators reject
 *   anything that is not an object.
 */
export function parseJsonBody(event: Pick<HttpApiEvent, 'body' | 'isBase64Encoded'>): ParsedBody {
  if (typeof event.body !== 'string') return { ok: true, value: undefined };

  let text: string;
  if (event.isBase64Encoded === true) {
    const decoded = decodeBase64Utf8(event.body);
    if (decoded === undefined) return invalidJson();
    text = decoded;
  } else {
    text = event.body;
  }

  if (text.trim().length === 0) return { ok: true, value: undefined };

  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return invalidJson();
  }
}

/** Strict base64 → UTF-8 text, or undefined if the input is not valid. */
function decodeBase64Utf8(encoded: string): string | undefined {
  if (encoded.length % 4 !== 0 || !BASE64_PATTERN.test(encoded)) return undefined;
  try {
    const bytes = Buffer.from(encoded, 'base64');
    // fatal: true makes invalid UTF-8 byte sequences throw instead of becoming "�".
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

function invalidJson(): ParsedBody {
  return { ok: false, response: errorResponse(400, 'INVALID_JSON') };
}
