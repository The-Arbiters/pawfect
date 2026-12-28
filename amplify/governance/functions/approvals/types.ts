// Used by the CDK definition, the Lambda and the frontend: keep free of imports.

/** Roles a user can apply for. ADMIN is left out on purpose: it is never granted through the API. */
export const REQUESTED_ROLES = ['VET', 'GROOMER', 'SITTER', 'TRAINER', 'MERCHANT'] as const;
export type RequestedRole = (typeof REQUESTED_ROLES)[number];

export const APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const APPROVALS_BY_STATUS_INDEX = 'ByStatus';

export const APPROVAL_ROUTES = [
  'POST /v1/approvals',
  'GET /v1/approvals/mine',
  'GET /v1/admin/approvals',
  'POST /v1/admin/approvals/{userId}/{role}/approve',
  'POST /v1/admin/approvals/{userId}/{role}/reject',
] as const;
export type ApprovalRoute = (typeof APPROVAL_ROUTES)[number];

/**
 * One item per user and role, so a double submit cannot create two applications.
 * Re-applying after a rejection replaces the rejected item.
 */
export interface ApprovalRecord {
  userId: string; // PK: Cognito sub
  requestedRole: RequestedRole; // SK
  status: ApprovalStatus;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  businessOrClinicName?: string;
  licenseOrRegNumber?: string;
  credentialDocumentPath: string;
  credentialFileName: string;
  rejectionReason?: string;
  reviewedByAdminId?: string;
  reviewedAt?: string;
  createdAt: string;
}
