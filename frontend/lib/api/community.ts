"use client";

import { getUrl, uploadData } from "aws-amplify/storage";
import type {
  LostFoundReport,
  NewsItem,
  PublicReport,
  ReportStatus,
} from "@amplify/governance/functions/community/types";
import { apiFetch } from "@/lib/api/client";
import { sanitizeFileName } from "@/lib/types/governance";

export type { LostFoundReport, NewsItem, PublicReport, ReportStatus };

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

// ─── Lost & found ────────────────────────────────────────────────────────────

export type NewReport = Pick<
  PublicReport,
  "type" | "petName" | "location" | "contact" | "description"
>;

export async function listPublishedReports(): Promise<PublicReport[]> {
  return (await apiFetch<{ reports: PublicReport[] }>("/v1/lost-found")).reports;
}

export async function listMyReports(): Promise<LostFoundReport[]> {
  return (await apiFetch<{ reports: LostFoundReport[] }>("/v1/lost-found/mine")).reports;
}

/** The report stays hidden until an admin publishes it. */
export async function submitReport(input: NewReport, photo: File | null): Promise<LostFoundReport> {
  let photoPath: string | undefined;
  if (photo) {
    if (!PHOTO_TYPES.includes(photo.type)) throw new Error("Use a JPEG, PNG or WebP photo.");
    if (photo.size > MAX_PHOTO_BYTES) throw new Error("The photo must be 5 MB or smaller.");
    const name = `${crypto.randomUUID()}-${sanitizeFileName(photo.name)}`;
    const uploaded = await uploadData({
      path: ({ identityId }) => `lost-found-photos/${identityId}/${name}`,
      data: photo,
      options: { contentType: photo.type },
    }).result;
    photoPath = uploaded.path;
  }
  const { report } = await apiFetch<{ report: LostFoundReport }>("/v1/lost-found", {
    method: "POST",
    body: { ...input, photoPath },
  });
  return report;
}

export async function resolveReport(reportId: string): Promise<void> {
  await apiFetch(`/v1/lost-found/${reportId}/resolve`, { method: "POST" });
}

export async function listReportsByStatus(status: ReportStatus): Promise<LostFoundReport[]> {
  return (
    await apiFetch<{ reports: LostFoundReport[] }>(`/v1/admin/lost-found?status=${status}`)
  ).reports;
}

export async function publishReport(reportId: string): Promise<void> {
  await apiFetch(`/v1/admin/lost-found/${reportId}/publish`, { method: "POST" });
}

export async function rejectReport(reportId: string, reason: string): Promise<void> {
  await apiFetch(`/v1/admin/lost-found/${reportId}/reject`, { method: "POST", body: { reason } });
}

export async function getReportPhotoUrl(path: string): Promise<string> {
  const { url } = await getUrl({ path, options: { expiresIn: 3600 } });
  return url.toString();
}

// ─── News & events ───────────────────────────────────────────────────────────

export type NewsDraft = Omit<NewsItem, "newsId" | "createdAt">;

export async function listNews(): Promise<NewsItem[]> {
  return (await apiFetch<{ news: NewsItem[] }>("/v1/news")).news;
}

/** Creates a post, or updates it when `newsId` is given. */
export async function saveNews(draft: NewsDraft, newsId?: string): Promise<NewsItem> {
  const { item } = await apiFetch<{ item: NewsItem }>(
    newsId ? `/v1/admin/news/${newsId}` : "/v1/admin/news",
    { method: newsId ? "PUT" : "POST", body: draft },
  );
  return item;
}

export async function deleteNews(newsId: string): Promise<void> {
  await apiFetch(`/v1/admin/news/${newsId}`, { method: "DELETE" });
}
