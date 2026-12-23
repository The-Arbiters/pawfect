/**
 * Education Hub: service layer (Member 4).
 *
 * The business rules for reading and managing education articles. It has no
 * AWS or HTTP code: a later Lambda handler turns HTTP requests into calls on
 * this service and turns ServiceResult values into HTTP responses
 * (VALIDATION → 400, NOT_FOUND → 404).
 *
 * Its dependencies (repository, ID generator, clock) are passed in, so unit
 * tests can use an in-memory repository, predictable IDs and a fixed clock.
 */
import type { EducationArticle, EducationRepository } from './educationRepository';
import {
  EDUCATION_CATEGORIES,
  suggestedCategories,
  validateCreateArticle,
  validateUpdateArticle,
  type ArticleStatus,
  type EducationCategory,
  type FieldError,
} from './educationRules';

// ─── Types ────────────────────────────────────────────────────────────────────

/** What the public may see: everything except internal admin information. */
export type PublicArticle = Omit<EducationArticle, 'managedByAdminId'>;

/** Public listing result. `suggestedCategories` is filled only when nothing matched. */
export interface PublicArticleList {
  articles: PublicArticle[];
  suggestedCategories: string[];
}

/** Why an operation could not be completed. */
export type ServiceError =
  | { kind: 'VALIDATION'; errors: FieldError[] }
  | { kind: 'NOT_FOUND' };

/** Every operation returns this instead of throwing for user mistakes. */
export type ServiceResult<T> = { ok: true; value: T } | { ok: false; error: ServiceError };

export interface PublicListQuery {
  category?: string;
  q?: string;
}

export interface EducationServiceDependencies {
  repository: EducationRepository;
  /** Returns a new unique article ID (the handler will use crypto.randomUUID). */
  generateId: () => string;
  /** Returns the current time as an ISO 8601 string. */
  now: () => string;
}

export interface EducationService {
  // Public operations
  listPublished(query: PublicListQuery): Promise<ServiceResult<PublicArticleList>>;
  getPublished(id: string): Promise<ServiceResult<PublicArticle>>;
  // Admin operations (the handler must check the ADMIN group before calling these)
  listAll(): Promise<ServiceResult<EducationArticle[]>>;
  create(input: unknown, adminId: string): Promise<ServiceResult<EducationArticle>>;
  update(id: string, input: unknown, adminId: string): Promise<ServiceResult<EducationArticle>>;
  archive(id: string, adminId: string): Promise<ServiceResult<EducationArticle>>;
  republish(id: string, adminId: string): Promise<ServiceResult<EducationArticle>>;
}

// ─── Service ──────────────────────────────────────────────────────────────────

export function createEducationService(deps: EducationServiceDependencies): EducationService {
  const { repository, generateId, now } = deps;

  /** Loads an article by ID; a blank ID never reaches the repository. */
  async function findById(id: string): Promise<EducationArticle | undefined> {
    const contentId = normaliseId(id);
    return contentId === undefined ? undefined : repository.get(contentId);
  }

  /**
   * Shared by archive and republish so the two can never drift apart.
   * If the article already has the target status, nothing is saved and the
   * stored article is returned unchanged.
   */
  async function changeStatus(
    id: string,
    adminId: string,
    targetStatus: ArticleStatus,
  ): Promise<ServiceResult<EducationArticle>> {
    const admin = requireAdminId(adminId);

    const existing = await findById(id);
    if (existing === undefined) return notFound();
    if (existing.status === targetStatus) return success({ ...existing });

    // Only status, updatedAt and managedByAdminId change; content and createdAt are kept.
    const changed: EducationArticle = {
      ...existing,
      status: targetStatus,
      managedByAdminId: admin,
      updatedAt: now(),
    };
    await repository.put(changed);
    return success(changed);
  }

  return {
    async listPublished(query) {
      const category = normaliseOptional(query.category);
      if (category !== undefined && !isCategory(category)) {
        return validationError([
          {
            field: 'category',
            message: `Category must be one of: ${EDUCATION_CATEGORIES.join(', ')}.`,
          },
        ]);
      }

      const published = await repository.listByStatus('PUBLISHED', category);
      const search = normaliseOptional(query.q)?.toLowerCase();
      const matches = search === undefined ? published : published.filter((a) => matchesSearch(a, search));
      const articles = sortNewestFirst(matches).map(toPublicArticle);

      return success({
        articles,
        suggestedCategories: articles.length === 0 ? suggestedCategories() : [],
      });
    },

    async getPublished(id) {
      const article = await findById(id);
      // Archived and unknown articles look the same to the public.
      if (article === undefined || article.status !== 'PUBLISHED') return notFound();
      return success(toPublicArticle(article));
    },

    async listAll() {
      const all = await repository.listAll();
      return success(sortNewestFirst(all).map((a) => ({ ...a })));
    },

    async create(input, adminId) {
      const admin = requireAdminId(adminId);

      const validation = validateCreateArticle(input);
      if (!validation.ok) return validationError(validation.errors);

      const timestamp = now();
      const article: EducationArticle = {
        ...validation.value,
        contentId: generateId(),
        status: 'PUBLISHED', // new articles are published immediately
        managedByAdminId: admin,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await repository.put(article);
      return success(article);
    },

    async update(id, input, adminId) {
      const admin = requireAdminId(adminId);

      // Validate first, so invalid input never causes a read or a write.
      const validation = validateUpdateArticle(input);
      if (!validation.ok) return validationError(validation.errors);

      const existing = await findById(id);
      if (existing === undefined) return notFound();

      const updated: EducationArticle = {
        ...existing,
        ...validation.value,
        // Server-managed fields: identity, status and creation time never change on edit.
        contentId: existing.contentId,
        status: existing.status,
        createdAt: existing.createdAt,
        managedByAdminId: admin,
        updatedAt: now(),
      };
      await repository.put(updated);
      return success(updated);
    },

    archive(id, adminId) {
      return changeStatus(id, adminId, 'ARCHIVED');
    },

    republish(id, adminId) {
      return changeStatus(id, adminId, 'PUBLISHED');
    },
  };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

/**
 * The admin ID comes from the verified auth token, not from user input, so a
 * missing one is a programming error: throw rather than return a result.
 * Called before any repository read or write.
 */
function requireAdminId(adminId: unknown): string {
  if (typeof adminId !== 'string' || adminId.trim().length === 0) {
    throw new Error('adminId is required');
  }
  return adminId.trim();
}

/** A trimmed, non-empty ID, or undefined. */
function normaliseId(id: unknown): string | undefined {
  return typeof id === 'string' && id.trim().length > 0 ? id.trim() : undefined;
}

/** Optional query values: blank means "not supplied". */
function normaliseOptional(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isCategory(value: string): value is EducationCategory {
  return (EDUCATION_CATEGORIES as readonly string[]).includes(value);
}

/** Case-insensitive match on title, excerpt and author name (as the public page does). */
function matchesSearch(article: EducationArticle, lowerCaseSearch: string): boolean {
  return [article.title, article.excerpt, article.authorName].some(
    (text) => text !== undefined && text.toLowerCase().includes(lowerCaseSearch),
  );
}

/**
 * Newest createdAt first. Equal timestamps are ordered by contentId so the
 * result is always the same. ISO 8601 UTC strings sort correctly as text.
 * Returns a new array; the input is not changed.
 */
function sortNewestFirst(articles: EducationArticle[]): EducationArticle[] {
  return [...articles].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    if (a.contentId === b.contentId) return 0;
    return a.contentId < b.contentId ? -1 : 1;
  });
}

/** Copies the article without internal admin information. */
function toPublicArticle(article: EducationArticle): PublicArticle {
  const { managedByAdminId: _internal, ...publicFields } = article;
  return publicFields;
}

function success<T>(value: T): ServiceResult<T> {
  return { ok: true, value };
}

function notFound<T>(): ServiceResult<T> {
  return { ok: false, error: { kind: 'NOT_FOUND' } };
}

function validationError<T>(errors: FieldError[]): ServiceResult<T> {
  return { ok: false, error: { kind: 'VALIDATION', errors } };
}
