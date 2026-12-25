/**
 * Education Hub: article validation rules (Member 4).
 *
 * Pure TypeScript: no AWS, database, API Gateway or third-party imports.
 * The Lambda handlers (added later) call these validators before anything is
 * written, and tests can run them without any cloud setup.
 *
 * Sources: Interim Report SRS 4.11 (REQ-EDU-001..005, 4.11.4) and SRS 8.1.1.
 */

// ─── Constants ────────────────────────────────────────────────────────────────

/**
 * Topic categories an article can belong to.
 *
 * PROVISIONAL: these are the SRS 8.1.1 values. The Final Proposal lists five
 * topics, and the current frontend uses different labels, so the final list
 * NEEDS TEAM CONFIRMATION. Keep every category check pointing at this one
 * constant so a change here is a one-line edit.
 */
export const EDUCATION_CATEGORIES = [
  'VACCINATION',
  'SURGICAL',
  'MATERNITY',
  'EMERGENCY_NUTRITION',
] as const;

export type EducationCategory = (typeof EDUCATION_CATEGORIES)[number];

/**
 * Lifecycle states of an article. "Archive" on the admin page hides an article
 * rather than deleting it. Status is set by the server, never by the request
 * body, so the validators below ignore any client-supplied status.
 */
export const ARTICLE_STATUSES = ['PUBLISHED', 'ARCHIVED'] as const;

export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

/** Maximum lengths, counted after trimming. Team-proposed values; the documents give none. */
export const MAX_TITLE_LENGTH = 200;
export const MAX_EXCERPT_LENGTH = 500;
export const MAX_BODY_LENGTH = 20_000;

/** Fallback topics shown with "No matching guides found" (SRS 4.11.4). */
const SUGGESTED_CATEGORIES = ['Vaccines', 'Emergency First Aid', 'Nutrition'] as const;

// ─── Types ────────────────────────────────────────────────────────────────────

/** One problem with one field, e.g. { field: 'title', message: 'Title is required.' }. */
export interface FieldError {
  field: string;
  message: string;
}

/**
 * A "discriminated union": check `result.ok` first, and TypeScript then knows
 * whether `value` or `errors` is available.
 */
export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldError[] };

/** Clean data for creating an article. Server-managed fields are never included. */
export interface CreateArticleInput {
  title: string;
  body: string;
  topicCategory: EducationCategory;
  excerpt?: string;
  authorName?: string;
  authorRole?: string;
  imageUrl?: string;
  readTimeMinutes?: number;
}

/** Clean data for updating an article: any subset of the editable fields. */
export type UpdateArticleInput = Partial<CreateArticleInput>;

// ─── Public helpers ───────────────────────────────────────────────────────────

/** Returns a fresh copy, so callers cannot change the shared list. */
export function suggestedCategories(): string[] {
  return [...SUGGESTED_CATEGORIES];
}

// ─── Validators ───────────────────────────────────────────────────────────────

/**
 * Validates a "create article" request body.
 * title, body and topicCategory are required; the rest are optional.
 * Never throws: invalid input returns { ok: false, errors }.
 */
export function validateCreateArticle(raw: unknown): ValidationResult<CreateArticleInput> {
  if (!isPlainObject(raw)) {
    return requestError('Request body must be a JSON object.');
  }

  const errors: FieldError[] = [];

  const title = readRequiredText(raw, 'title', 'Title', MAX_TITLE_LENGTH, errors);
  const body = readRequiredText(raw, 'body', 'Body', MAX_BODY_LENGTH, errors);
  const topicCategory = readCategory(raw, true, errors);
  const optional = readOptionalFields(raw, errors);

  if (errors.length > 0 || title === undefined || body === undefined || topicCategory === undefined) {
    return { ok: false, errors };
  }

  return { ok: true, value: { title, body, topicCategory, ...optional } };
}

/**
 * Validates an "update article" request body.
 * Every field is optional, but each supplied field must be valid, and at
 * least one editable field must be present.
 * Never throws: invalid input returns { ok: false, errors }.
 */
export function validateUpdateArticle(raw: unknown): ValidationResult<UpdateArticleInput> {
  if (!isPlainObject(raw)) {
    return requestError('Request body must be a JSON object.');
  }

  const errors: FieldError[] = [];
  const value: UpdateArticleInput = {};

  // title and body are optional on update, but if sent they must not be blank.
  if (raw.title !== undefined) {
    const title = readRequiredText(raw, 'title', 'Title', MAX_TITLE_LENGTH, errors);
    if (title !== undefined) value.title = title;
  }
  if (raw.body !== undefined) {
    const body = readRequiredText(raw, 'body', 'Body', MAX_BODY_LENGTH, errors);
    if (body !== undefined) value.body = body;
  }

  const topicCategory = readCategory(raw, false, errors);
  if (topicCategory !== undefined) value.topicCategory = topicCategory;

  Object.assign(value, readOptionalFields(raw, errors));

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  if (Object.keys(value).length === 0) {
    return requestError('Provide at least one editable field to update.');
  }

  return { ok: true, value };
}

// ─── Private helpers ──────────────────────────────────────────────────────────
// Shared by both validators so create and update apply exactly the same rules.
// They only ever READ the editable field names, which is how server-managed
// fields (contentId, status, managedByAdminId, createdAt, updatedAt) and any
// unknown keys are ignored: they are never copied into the result.

type RawObject = Record<string, unknown>;

/** True for `{...}` objects; false for null, arrays, strings, numbers, etc. */
function isPlainObject(raw: unknown): raw is RawObject {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}

function requestError(message: string): { ok: false; errors: FieldError[] } {
  return { ok: false, errors: [{ field: 'request', message }] };
}

/** A string that must be non-empty after trimming and within maxLength. */
function readRequiredText(
  raw: RawObject,
  field: string,
  label: string,
  maxLength: number,
  errors: FieldError[],
): string | undefined {
  const input = raw[field];

  if (input === undefined) {
    errors.push({ field, message: `${label} is required.` });
    return undefined;
  }
  if (typeof input !== 'string') {
    errors.push({ field, message: `${label} must be text.` });
    return undefined;
  }

  const text = input.trim();
  if (text.length === 0) {
    errors.push({ field, message: `${label} must not be empty.` });
    return undefined;
  }
  if (text.length > maxLength) {
    errors.push({ field, message: `${label} must be at most ${maxLength} characters.` });
    return undefined;
  }
  return text;
}

/**
 * An optional string. Absent (undefined) is fine. If present it must be a
 * string; it is trimmed, and an empty result counts as "not supplied".
 */
function readOptionalText(
  raw: RawObject,
  field: string,
  label: string,
  maxLength: number | undefined,
  errors: FieldError[],
): string | undefined {
  const input = raw[field];

  if (input === undefined) return undefined;
  if (typeof input !== 'string') {
    errors.push({ field, message: `${label} must be text.` });
    return undefined;
  }

  const text = input.trim();
  if (text.length === 0) return undefined;
  if (maxLength !== undefined && text.length > maxLength) {
    errors.push({ field, message: `${label} must be at most ${maxLength} characters.` });
    return undefined;
  }
  return text;
}

/** topicCategory must exactly match one of EDUCATION_CATEGORIES (case-sensitive). */
function readCategory(
  raw: RawObject,
  required: boolean,
  errors: FieldError[],
): EducationCategory | undefined {
  const input = raw.topicCategory;

  if (input === undefined) {
    if (required) errors.push({ field: 'topicCategory', message: 'Topic category is required.' });
    return undefined;
  }
  if (!isEducationCategory(input)) {
    errors.push({
      field: 'topicCategory',
      message: `Topic category must be one of: ${EDUCATION_CATEGORIES.join(', ')}.`,
    });
    return undefined;
  }
  return input;
}

function isEducationCategory(input: unknown): input is EducationCategory {
  return typeof input === 'string' && (EDUCATION_CATEGORIES as readonly string[]).includes(input);
}

/** readTimeMinutes: optional; if present, a whole number greater than zero. */
function readReadTime(raw: RawObject, errors: FieldError[]): number | undefined {
  const input = raw.readTimeMinutes;

  if (input === undefined) return undefined;
  // Number.isInteger rejects strings like "5", decimals, NaN and Infinity.
  if (typeof input !== 'number' || !Number.isInteger(input) || input <= 0) {
    errors.push({ field: 'readTimeMinutes', message: 'Read time must be a whole number of minutes greater than 0.' });
    return undefined;
  }
  return input;
}

/** The optional fields shared by create and update. Only supplied, valid ones are returned. */
type OptionalArticleFields = Pick<
  CreateArticleInput,
  'excerpt' | 'authorName' | 'authorRole' | 'imageUrl' | 'readTimeMinutes'
>;

function readOptionalFields(raw: RawObject, errors: FieldError[]): OptionalArticleFields {
  const result: OptionalArticleFields = {};

  const excerpt = readOptionalText(raw, 'excerpt', 'Excerpt', MAX_EXCERPT_LENGTH, errors);
  // No length limits were specified for these three, so none are applied.
  const authorName = readOptionalText(raw, 'authorName', 'Author name', undefined, errors);
  const authorRole = readOptionalText(raw, 'authorRole', 'Author role', undefined, errors);
  const imageUrl = readOptionalText(raw, 'imageUrl', 'Image URL', undefined, errors);
  const readTimeMinutes = readReadTime(raw, errors);

  if (excerpt !== undefined) result.excerpt = excerpt;
  if (authorName !== undefined) result.authorName = authorName;
  if (authorRole !== undefined) result.authorRole = authorRole;
  if (imageUrl !== undefined) result.imageUrl = imageUrl;
  if (readTimeMinutes !== undefined) result.readTimeMinutes = readTimeMinutes;

  return result;
}
