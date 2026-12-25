/**
 * Education Hub: stored article type and repository interface (Member 4).
 *
 * This file only describes WHAT the storage layer must do. It contains no
 * database code. The unit tests supply an in-memory implementation; a later
 * task adds the DynamoDB implementation of the same interface, so the service
 * does not need to change when the real database arrives.
 */
import type { ArticleStatus, CreateArticleInput, EducationCategory } from './educationRules';

/**
 * An article exactly as it is stored (internal view).
 * Includes server-managed fields that the client can never set directly.
 */
export interface EducationArticle extends CreateArticleInput {
  contentId: string;
  status: ArticleStatus;
  /** The administrator who last created or changed the article (from the auth token). */
  managedByAdminId: string;
  /** ISO 8601 UTC timestamps, e.g. 2026-12-23T10:00:00.000Z. */
  createdAt: string;
  updatedAt: string;
}

/**
 * Storage operations the service needs.
 *
 * - Methods are async because real database calls are async.
 * - There is deliberately NO delete method: articles are archived, never removed.
 * - Implementations do not need to sort results; the service sorts.
 */
export interface EducationRepository {
  /** Returns the article, or undefined if no article has this ID. */
  get(contentId: string): Promise<EducationArticle | undefined>;

  /** Creates the article, or replaces the stored article with the same contentId. */
  put(article: EducationArticle): Promise<void>;

  /** All articles with the given status, optionally only those in one category. */
  listByStatus(status: ArticleStatus, topicCategory?: EducationCategory): Promise<EducationArticle[]>;

  /** Every stored article, whatever its status. */
  listAll(): Promise<EducationArticle[]>;
}
