"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import { AlertCircle, BookOpen, Clock, RotateCcw } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import {
  EDUCATION_ERROR_MESSAGES,
  EducationApiError,
  getPublishedArticle,
  toArticleCard,
  type EducationApiErrorCode,
  type PublicEducationArticle,
} from "@/lib/api/education";

/** The outcome of one request, tagged with the article and attempt it was made for. */
type LoadResult =
  | { key: string; state: "loaded"; article: PublicEducationArticle }
  | { key: string; state: "not-found" }
  | { key: string; state: "failed"; error: EducationApiErrorCode };

/** Loads one article in the browser and shows it, or the loading, not-found or error state. */
export default function ArticleContent({ params }: { params: Promise<{ contentId: string }> }) {
  const contentId = decodeParam(use(params).contentId);
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);

  const requestKey = `${contentId}|${reloadCount}`;

  // Fetch when the article changes or the visitor retries.
  // Leaving the page cancels the request, so a late answer is never used.
  useEffect(() => {
    const key = `${contentId}|${reloadCount}`;
    const controller = new AbortController();
    getPublishedArticle(contentId, controller.signal)
      .then((article) => setResult({ key, state: "loaded", article }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof EducationApiError && error.status === 404) {
          setResult({ key, state: "not-found" });
          return;
        }
        setResult({ key, state: "failed", error: error instanceof EducationApiError ? error.code : "NETWORK" });
      });
    return () => controller.abort();
  }, [contentId, reloadCount]);

  // Still loading if nothing has arrived yet for the current article and attempt.
  if (result === null || result.key !== requestKey) return <ArticleSkeleton />;

  if (result.state === "not-found") {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl border border-line shadow-sm p-8 text-center">
        <BookOpen className="w-10 h-10 text-deep-sky mx-auto mb-3" />
        <h1 className="font-heading font-bold text-oxford text-xl mb-2">Article not found</h1>
        <p className="text-sm text-muted leading-relaxed">
          This guide doesn&apos;t exist or is no longer published. Go back to the Education Hub to find another one.
        </p>
      </div>
    );
  }

  if (result.state === "failed") {
    return (
      <div role="alert" className="max-w-xl mx-auto bg-white rounded-3xl border border-line shadow-sm p-8 text-center">
        <AlertCircle className="w-10 h-10 text-danger mx-auto mb-3" />
        <h1 className="font-heading font-bold text-oxford text-xl mb-2">This article couldn&apos;t be loaded</h1>
        <p className="text-sm text-muted leading-relaxed mb-6">{EDUCATION_ERROR_MESSAGES[result.error]}</p>
        <Button
          variant="primary"
          leftIcon={<RotateCcw className="w-4 h-4" />}
          onClick={() => setReloadCount((n) => n + 1)}
        >
          Try again
        </Button>
      </div>
    );
  }

  // Same labels, fallback image and author as the card the visitor clicked.
  const card = toArticleCard(result.article);

  return (
    <article className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm">
      <div className="relative h-56 sm:h-80 w-full bg-soft-white">
        <Image
          src={card.image}
          alt={card.title}
          fill
          sizes="(min-width: 896px) 832px, 100vw"
          className="object-cover"
        />
      </div>

      <div className="p-6 sm:p-10">
        <Pill color={card.badgeTone} size="sm">
          {card.categoryLabel}
        </Pill>
        <h1 className="mt-4 text-2xl sm:text-4xl font-black font-heading text-oxford tracking-tight break-words">
          {card.title}
        </h1>
        <div className="mt-4 pb-6 border-b border-line flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>
            By <span className="text-oxford font-semibold">{card.author}</span>
            {card.authorRole && `, ${card.authorRole}`}
          </span>
          {card.readTime && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-deep-sky" />
              {card.readTime}
            </span>
          )}
        </div>

        {/* Plain text: React escapes any HTML, and pre-wrap keeps the author's line breaks and lists. */}
        <div className="mt-6 text-base text-text leading-relaxed whitespace-pre-wrap break-words">
          {result.article.body}
        </div>
      </div>
    </article>
  );
}

/** Next.js passes URL parameters still encoded ("a%20b"); the API client encodes them again itself. */
function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value; // Not valid encoding: use it as typed, and the API answers "not found".
  }
}

export function ArticleSkeleton() {
  return (
    <div
      className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm animate-pulse"
      aria-busy="true"
      aria-label="Loading article"
    >
      <div className="h-56 sm:h-80 w-full bg-line/60" />
      <div className="p-6 sm:p-10 space-y-4">
        <div className="h-4 w-1/4 rounded bg-line/70" />
        <div className="h-8 w-4/5 rounded bg-line/70" />
        <div className="h-4 w-full rounded bg-line/50" />
        <div className="h-4 w-full rounded bg-line/50" />
        <div className="h-4 w-2/3 rounded bg-line/50" />
      </div>
    </div>
  );
}
