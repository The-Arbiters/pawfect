import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { AppError } from './errors';

export interface ErrorBody {
  error: {
    code: string;
    message: string;
    details: unknown;
    requestId: string | null;
  };
}

export function json(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function errorResponse(err: unknown, requestId?: string): APIGatewayProxyStructuredResultV2 {
  if (err instanceof AppError) {
    const body: ErrorBody = {
      error: {
        code: err.code,
        message: err.message,
        details: err.details ?? null,
        requestId: requestId ?? null,
      },
    };
    return json(err.statusCode, body);
  }

  // Unknown error: log it, but never leak internals to the client.
  const error = err instanceof Error ? err : undefined;
  console.error('Unhandled error', {
    requestId: requestId ?? null,
    name: error?.name ?? 'UnknownError',
    message: error?.message ?? 'Non-Error thrown',
    stack: error?.stack,
  });
  const body: ErrorBody = {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      details: null,
      requestId: requestId ?? null,
    },
  };
  return json(500, body);
}
