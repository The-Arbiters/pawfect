import { ValidationError } from '../../shared/errors';

// The offset (or Z) is mandatory: without it, Date parses in the server's local zone.
const ISO_WITH_OFFSET =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Normalizes an ISO-8601 timestamp to canonical UTC, so that string order
 * (DynamoDB sort keys) equals chronological order.
 */
export function toCanonicalIso(input: string, fieldName = 'timestamp'): string {
  const match = ISO_WITH_OFFSET.exec(input);
  if (match) {
    const [year, month, day] = [match[1], match[2], match[3]].map(Number);
    // Date rolls 02-30 over into March instead of rejecting it.
    const calendar = new Date(Date.UTC(year, month - 1, day));
    const date = new Date(input);
    if (
      calendar.getUTCMonth() === month - 1 &&
      calendar.getUTCDate() === day &&
      !Number.isNaN(date.getTime())
    ) {
      return date.toISOString();
    }
  }
  throw new ValidationError(
    `${fieldName} must be a valid ISO-8601 timestamp with a timezone offset or Z`,
  );
}

export function assertValidTimeRange(
  fromIso?: string,
  toIso?: string,
): { fromIso?: string; toIso?: string } {
  const from =
    fromIso === undefined ? undefined : toCanonicalIso(fromIso, 'fromIso');
  const to = toIso === undefined ? undefined : toCanonicalIso(toIso, 'toIso');

  if (from !== undefined && to !== undefined && from > to) {
    throw new ValidationError('fromIso must not be after toIso');
  }

  return { fromIso: from, toIso: to };
}
