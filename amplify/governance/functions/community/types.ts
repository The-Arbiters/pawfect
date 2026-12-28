// No imports here: the frontend uses these types too.
export const REPORT_TYPES = ['LOST', 'FOUND'] as const;
export const REPORT_STATUSES = ['PENDING', 'PUBLISHED', 'REJECTED', 'RESOLVED'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const NEWS_TYPES = ['NEWS', 'EVENT'] as const;
export const NEWS_SCOPES = ['LOCAL', 'GLOBAL'] as const;

export const REPORTS_BY_STATUS_INDEX = 'ByStatus';
export const REPORTS_BY_REPORTER_INDEX = 'ByReporter';
export const NEWS_BY_TYPE_INDEX = 'ByType';

export const COMMUNITY_PUBLIC_ROUTES = ['GET /v1/lost-found', 'GET /v1/news'] as const;
export const COMMUNITY_PROTECTED_ROUTES = [
  'POST /v1/lost-found',
  'GET /v1/lost-found/mine',
  'POST /v1/lost-found/{reportId}/resolve',
  'GET /v1/admin/lost-found',
  'POST /v1/admin/lost-found/{reportId}/publish',
  'POST /v1/admin/lost-found/{reportId}/reject',
  'POST /v1/admin/news',
  'PUT /v1/admin/news/{newsId}',
  'DELETE /v1/admin/news/{newsId}',
] as const;
export type CommunityRoute =
  | (typeof COMMUNITY_PUBLIC_ROUTES)[number]
  | (typeof COMMUNITY_PROTECTED_ROUTES)[number];

/** What visitors see. */
export interface PublicReport {
  reportId: string;
  type: (typeof REPORT_TYPES)[number];
  petName: string;
  location: string;
  contact: string;
  description?: string;
  photoPath?: string;
  createdAt: string;
}

/** What the reporter and admins see. */
export interface LostFoundReport extends PublicReport {
  reporterId: string;
  status: ReportStatus;
  rejectionReason?: string;
  reviewedByAdminId?: string;
  reviewedAt?: string;
}

export interface NewsItem {
  newsId: string;
  type: (typeof NEWS_TYPES)[number];
  scope: (typeof NEWS_SCOPES)[number];
  title: string;
  description: string;
  /** Empty when not given. */
  location: string;
  /** ISO date and time; always set for events, otherwise empty. */
  eventDate: string;
  createdAt: string;
}
