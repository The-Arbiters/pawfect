import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ClinicalDisclaimer from "../ClinicalDisclaimer";
import ArticleContent, { ArticleSkeleton } from "./ArticleContent";

/**
 * Render this route on request instead of prebuilding its shell. The shared
 * Navbar reads the current URL outside <Suspense>, and here the URL is unknown
 * at build time, so the build fails without this. Once the Navbar has its own
 * <Suspense>, this line can be removed.
 */
export const instant = false;

export default function EducationArticlePage({ params }: { params: Promise<{ contentId: string }> }) {
  return (
    <div className="min-h-screen bg-soft-white py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          href="/education"
          className="inline-flex items-center gap-2 mb-6 text-sm font-semibold text-oxford hover:text-deep-sky transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-sky"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Education Hub
        </Link>

        {/* The article ID is only known when someone visits, so reading it must happen inside Suspense. */}
        <Suspense fallback={<ArticleSkeleton />}>
          <ArticleContent params={params} />
        </Suspense>

        <ClinicalDisclaimer />
      </div>
    </div>
  );
}
