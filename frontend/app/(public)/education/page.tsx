"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Search, Clock, ArrowRight, Sparkles, AlertCircle, BookOpen, RotateCcw } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import {
  CATEGORY_DISPLAY,
  EDUCATION_CATEGORIES,
  EducationApiError,
  listPublishedArticles,
  toArticleCard,
  type ArticleCard,
  type EducationApiErrorCode,
  type EducationCategory,
} from "@/lib/api/education";

/** Wait this long after the last keystroke before searching. */
const SEARCH_DEBOUNCE_MS = 300;

const ERROR_MESSAGES: Record<EducationApiErrorCode, string> = {
  NOT_CONFIGURED: "The Education Hub is not configured yet. Please try again later.",
  NETWORK: "We couldn't reach the Education Hub. Check your connection and try again.",
  HTTP: "The Education Hub is having trouble right now. Please try again.",
  INVALID_RESPONSE: "We received an unexpected response. Please try again.",
};

/** The outcome of one request, tagged with the filters it was made for. */
type LoadResult =
  | { key: string; ok: true; cards: ArticleCard[]; suggested: string[] }
  | { key: string; ok: false; error: EducationApiErrorCode };

export default function EducationPage() {
  const [selectedCategory, setSelectedCategory] = useState<EducationCategory | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);

  // Search only after the user pauses typing, so we don't call the API on every key.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const requestKey = `${selectedCategory ?? ""}|${debouncedQuery}|${reloadCount}`;

  // Fetch whenever the category, the (debounced) search or a retry changes.
  // An older request is cancelled so its answer can never replace a newer one.
  useEffect(() => {
    const key = `${selectedCategory ?? ""}|${debouncedQuery}|${reloadCount}`;
    const controller = new AbortController();
    listPublishedArticles({ category: selectedCategory, q: debouncedQuery, signal: controller.signal })
      .then((data) =>
        setResult({
          key,
          ok: true,
          cards: data.articles.map(toArticleCard),
          // Topic names to search for (e.g. "Vaccines"), not category filter values.
          suggested: data.suggestedCategories.map((topic) => topic.trim()).filter((topic) => topic.length > 0),
        }),
      )
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ key, ok: false, error: error instanceof EducationApiError ? error.code : "NETWORK" });
      });
    return () => controller.abort();
  }, [selectedCategory, debouncedQuery, reloadCount]);

  // Still loading if nothing has arrived yet for the current filters.
  const current = result !== null && result.key === requestKey ? result : null;

  const categoryPills: Array<{ value: EducationCategory | undefined; label: string }> = [
    { value: undefined, label: "All Topics" },
    ...EDUCATION_CATEGORIES.map((value) => ({ value, label: CATEGORY_DISPLAY[value].label })),
  ];

  return (
    <div className="min-h-screen bg-soft-white py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cream text-oxford text-xs font-bold mb-4 border border-line">
            <Sparkles className="w-4 h-4 text-deep-sky" />
            Pawfect Education & Pet Health Hub
          </div>
          <h1 className="text-3xl sm:text-5xl font-black font-heading text-oxford tracking-tight mb-4">
            Better care starts with <span className="text-deep-sky">knowing more</span>.
          </h1>
          <p className="text-muted text-base sm:text-lg leading-relaxed">
            Evidence-backed guides, veterinary insights, and positive training techniques written by certified professionals.
          </p>

          {/* Search Bar */}
          <div className="mt-8 max-w-xl mx-auto relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40 w-5 h-5" />
            <input
              type="text"
              placeholder="Search topics: vaccines, diet, tick fever, puppies..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search articles"
              className="w-full pl-12 pr-4 py-4 rounded-2xl bg-white text-oxford placeholder-oxford/40 border border-line focus:outline-none focus:ring-2 focus:ring-deep-sky shadow-sm text-sm"
            />
          </div>
        </div>

        {/* Categories Pills */}
        <div className="flex items-center justify-center gap-2 overflow-x-auto pb-4 mb-10 scrollbar-none">
          {categoryPills.map((cat) => (
            <button
              key={cat.label}
              onClick={() => setSelectedCategory(cat.value)}
              aria-pressed={selectedCategory === cat.value}
              className={`px-5 py-2.5 rounded-2xl text-sm font-semibold transition-all whitespace-nowrap ${
                selectedCategory === cat.value
                  ? "bg-oxford text-white shadow-md shadow-oxford/20"
                  : "bg-white text-text hover:bg-cream/40 border border-line"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Loading */}
        {current === null && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" aria-busy="true" aria-label="Loading articles">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm animate-pulse">
                <div className="h-52 w-full bg-line/60" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-1/3 rounded bg-line/70" />
                  <div className="h-5 w-4/5 rounded bg-line/70" />
                  <div className="h-3 w-full rounded bg-line/50" />
                  <div className="h-3 w-2/3 rounded bg-line/50" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {current !== null && !current.ok && (
          <div role="alert" className="max-w-xl mx-auto bg-white rounded-3xl border border-line shadow-sm p-8 text-center">
            <AlertCircle className="w-10 h-10 text-danger mx-auto mb-3" />
            <h2 className="font-heading font-bold text-oxford text-xl mb-2">Articles couldn&apos;t be loaded</h2>
            <p className="text-sm text-muted leading-relaxed mb-6">{ERROR_MESSAGES[current.error]}</p>
            <Button
              variant="primary"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => setReloadCount((n) => n + 1)}
            >
              Try again
            </Button>
          </div>
        )}

        {/* Empty */}
        {current !== null && current.ok && current.cards.length === 0 && (
          <div className="max-w-xl mx-auto bg-white rounded-3xl border border-line shadow-sm p-8 text-center">
            <BookOpen className="w-10 h-10 text-deep-sky mx-auto mb-3" />
            <h2 className="font-heading font-bold text-oxford text-xl mb-2">No articles found</h2>
            <p className="text-sm text-muted leading-relaxed">
              {debouncedQuery
                ? `Nothing matched "${debouncedQuery}". Try another search or browse a topic.`
                : "There are no articles in this topic yet. Try another topic."}
            </p>
            {current.suggested.length > 0 && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {current.suggested.map((topic) => (
                  <button
                    key={topic}
                    onClick={() => {
                      // Search for the topic across all categories; the debounced search runs as usual.
                      setSelectedCategory(undefined);
                      setSearchQuery(topic);
                    }}
                    className="px-4 py-2 rounded-2xl text-sm font-semibold bg-white text-text hover:bg-cream/40 border border-line transition-all"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Articles Grid */}
        {current !== null && current.ok && current.cards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {current.cards.map((article) => (
              <article
                key={article.id}
                className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group"
              >
                {/* Image Banner */}
                <div className="relative h-52 w-full bg-soft-white overflow-hidden">
                  <Image
                    src={article.image}
                    alt={article.title}
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-4 left-4">
                    <Pill color={article.badgeTone} size="sm">
                      {article.categoryLabel}
                    </Pill>
                  </div>
                </div>

                {/* Content */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-muted mb-2 font-medium">
                      {article.readTime && (
                        <>
                          <Clock className="w-3.5 h-3.5 text-deep-sky" />
                          <span>{article.readTime}</span>
                          <span>•</span>
                        </>
                      )}
                      <span className="text-oxford font-semibold">{article.author}</span>
                    </div>
                    <h3 className="font-heading font-bold text-oxford text-xl leading-snug group-hover:text-deep-sky transition-colors mb-3">
                      {article.title}
                    </h3>
                    <p className="text-sm text-muted leading-relaxed line-clamp-3">{article.excerpt}</p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-line flex items-center justify-between">
                    <span className="text-xs text-muted font-medium">{article.authorRole}</span>
                    <button className="text-deep-sky font-bold text-sm flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      Read article <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Clinical Disclaimer Guardrail */}
        <div className="mt-16 bg-cream/70 rounded-3xl p-6 sm:p-8 border border-cream flex items-start gap-4 max-w-4xl mx-auto">
          <AlertCircle className="w-6 h-6 text-oxford shrink-0 mt-0.5" />
          <div className="text-sm text-text leading-relaxed">
            <h4 className="font-bold text-oxford mb-1">Clinical Information Disclaimer</h4>
            <p>
              Educational content published on Pawfect is intended solely for pet parent knowledge and preventive wellness awareness. It should never replace individual diagnostic judgment or treatment prescribed by a licensed, in-person veterinary practitioner.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
