/**
 * Education Hub API client (public, read-only).
 *
 * Calls the Education Hub HTTP API and converts its articles into the shape
 * the public Education page renders. No sign-in is needed for these routes.
 *
 * The API base URL is the team's shared API (`pawfect-api`). The backend
 * publishes it as `custom.apiUrl` in the root amplify_outputs.json, the same
 * generated file AmplifyProvider uses. That file is never committed.
 */
import { petPhotos } from "@/lib/data/common";
import outputs from "../../../amplify_outputs.json";

// ─── Categories ───────────────────────────────────────────────────────────────

/**
 * The official categories. Source of truth:
 * amplify/engagement/functions/education/lib/educationRules.ts (EDUCATION_CATEGORIES).
 * Keep this list in the same order and spelling.
 */
export const EDUCATION_CATEGORIES = [
  "VACCINATION",
  "SURGICAL",
  "MATERNITY",
  "EMERGENCY_NUTRITION",
] as const;

export type EducationCategory = (typeof EDUCATION_CATEGORIES)[number];

export type BadgeTone = "blue" | "sky" | "yellow" | "green" | "purple";

/** Friendly label, Pill colour and fallback image for each category. */
export const CATEGORY_DISPLAY: Record<EducationCategory, { label: string; tone: BadgeTone; image: string }> = {
  VACCINATION: { label: "Vaccination", tone: "blue", image: petPhotos.vet },
  SURGICAL: { label: "Surgical", tone: "purple", image: petPhotos.dog },
  MATERNITY: { label: "Maternity", tone: "green", image: petPhotos.puppy },
  EMERGENCY_NUTRITION: { label: "Emergency & Nutrition", tone: "yellow", image: petPhotos.cat },
};

export function isEducationCategory(value: unknown): value is EducationCategory {
  return typeof value === "string" && (EDUCATION_CATEGORIES as readonly string[]).includes(value);
}

/**
 * The API suggests everyday topic names when nothing matches. Each one belongs
 * to an official category; two of them share "Emergency & Nutrition".
 */
const SUGGESTION_CATEGORY: ReadonlyMap<string, EducationCategory> = new Map([
  ["Vaccines", "VACCINATION"],
  ["Emergency First Aid", "EMERGENCY_NUTRITION"],
  ["Nutrition", "EMERGENCY_NUTRITION"],
]);

/** The category a suggested topic stands for, or undefined if it is not a known topic. */
export function categoryForSuggestion(topic: string): EducationCategory | undefined {
  return SUGGESTION_CATEGORY.get(topic.trim());
}

// ─── API types ────────────────────────────────────────────────────────────────

/** A published article, as both public routes return it. */
export interface PublicEducationArticle {
  contentId: string;
  status: string;
  topicCategory: EducationCategory;
  title: string;
  body: string;
  excerpt?: string;
  authorName?: string;
  authorRole?: string;
  imageUrl?: string;
  readTimeMinutes?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublishedArticleList {
  articles: PublicEducationArticle[];
  /** Filled by the API only when nothing matched. */
  suggestedCategories: string[];
}

/** What the page shows on one article card. */
export interface ArticleCard {
  id: string;
  category: EducationCategory;
  categoryLabel: string;
  badgeTone: BadgeTone;
  title: string;
  excerpt: string;
  /** e.g. "6 min read", or undefined when the article has no read time. */
  readTime?: string;
  author: string;
  authorRole?: string;
  image: string;
}

/** Why a request failed. The pages pick a message from the code. */
export type EducationApiErrorCode = "NOT_CONFIGURED" | "NETWORK" | "HTTP" | "INVALID_RESPONSE";

/** What visitors read for each failure. */
export const EDUCATION_ERROR_MESSAGES: Record<EducationApiErrorCode, string> = {
  NOT_CONFIGURED: "The Education Hub is not configured yet. Please try again later.",
  NETWORK: "We couldn't reach the Education Hub. Check your connection and try again.",
  HTTP: "The Education Hub is having trouble right now. Please try again.",
  INVALID_RESPONSE: "We received an unexpected response. Please try again.",
};

export class EducationApiError extends Error {
  readonly code: EducationApiErrorCode;
  readonly status?: number;

  constructor(code: EducationApiErrorCode, status?: number) {
    super(status === undefined ? code : `${code}_${status}`);
    this.name = "EducationApiError";
    this.code = code;
    this.status = status;
  }
}

// ─── Requests ─────────────────────────────────────────────────────────────────

/**
 * The shared API base URL without a trailing slash, or undefined if the
 * outputs come from a backend that does not publish `custom.apiUrl`.
 */
export function getEducationApiUrl(): string | undefined {
  // The generated file's shape depends on the deployed backend, so check it at run time.
  const { custom } = outputs as unknown as { custom?: { apiUrl?: unknown } };
  const url = typeof custom?.apiUrl === "string" ? custom.apiUrl.trim() : "";
  return url ? url.replace(/\/+$/, "") : undefined;
}

export interface ListPublishedQuery {
  category?: EducationCategory;
  q?: string;
  signal?: AbortSignal;
}

/** GET /v1/education with optional category and search text. */
export async function listPublishedArticles(query: ListPublishedQuery = {}): Promise<PublishedArticleList> {
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  const q = query.q?.trim();
  if (q) params.set("q", q);
  const search = params.toString();

  const data = await getJson(`/v1/education${search ? `?${search}` : ""}`, query.signal);
  if (!isPublishedArticleList(data)) throw new EducationApiError("INVALID_RESPONSE");
  return data;
}

/**
 * GET /v1/education/{contentId}: one published article with its full text.
 *
 * An unknown or archived article fails with code "HTTP" and status 404 (the
 * API does not say which), so the caller can tell it apart from other errors.
 */
export async function getPublishedArticle(
  contentId: string,
  signal?: AbortSignal,
): Promise<PublicEducationArticle> {
  const data = await getJson(`/v1/education/${encodeURIComponent(contentId)}`, signal);
  // The API wraps the article: { "article": { ... } }.
  const article = typeof data === "object" && data !== null ? (data as Record<string, unknown>).article : undefined;
  if (!isPublicArticle(article)) throw new EducationApiError("INVALID_RESPONSE");
  return article;
}

// ─── Conversion ───────────────────────────────────────────────────────────────

/** Image hosts allowed in next.config.ts; other hosts would make next/image throw. */
const ALLOWED_IMAGE_HOSTS = new Set(["images.unsplash.com", "plus.unsplash.com"]);
const EXCERPT_FALLBACK_LENGTH = 160;

/** Turns an API article into the card the page renders. */
export function toArticleCard(article: PublicEducationArticle): ArticleCard {
  const display = CATEGORY_DISPLAY[article.topicCategory];
  return {
    id: article.contentId,
    category: article.topicCategory,
    categoryLabel: display.label,
    badgeTone: display.tone,
    title: article.title,
    excerpt: article.excerpt?.trim() || shorten(article.body, EXCERPT_FALLBACK_LENGTH),
    readTime: article.readTimeMinutes ? `${article.readTimeMinutes} min read` : undefined,
    author: article.authorName?.trim() || "Pawfect Team",
    authorRole: article.authorRole?.trim() || undefined,
    image: safeImageUrl(article.imageUrl) ?? display.image,
  };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

/** One public GET request. Returns the JSON, or undefined if the body is not JSON. */
async function getJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const baseUrl = getEducationApiUrl();
  if (baseUrl === undefined) throw new EducationApiError("NOT_CONFIGURED");

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: "GET",
      headers: { accept: "application/json" },
      cache: "no-store",
      signal,
    });
  } catch (error) {
    // Let the caller see aborts as aborts, so it can ignore them.
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new EducationApiError("NETWORK");
  }

  if (!response.ok) throw new EducationApiError("HTTP", response.status);
  return response.json().catch(() => undefined);
}

function safeImageUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ALLOWED_IMAGE_HOSTS.has(url.hostname) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function shorten(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Light shape checks, so a wrong response shows the error state instead of crashing. */
function isPublicArticle(value: unknown): value is PublicEducationArticle {
  if (typeof value !== "object" || value === null) return false;
  const { contentId, title, body, topicCategory } = value as Record<string, unknown>;
  return (
    typeof contentId === "string" &&
    typeof title === "string" &&
    typeof body === "string" &&
    isEducationCategory(topicCategory)
  );
}

function isPublishedArticleList(value: unknown): value is PublishedArticleList {
  if (typeof value !== "object" || value === null) return false;
  const { articles, suggestedCategories } = value as Record<string, unknown>;
  return Array.isArray(articles) && Array.isArray(suggestedCategories) && articles.every(isPublicArticle);
}
