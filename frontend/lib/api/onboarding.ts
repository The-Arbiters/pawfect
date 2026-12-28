"use client";

import { getUrl, uploadData } from "aws-amplify/storage";
import type {
  ApprovalRecord,
  ApprovalStatus,
} from "@amplify/governance/functions/approvals/types";
import { apiFetch } from "@/lib/api/client";
import {
  sanitizeFileName,
  type RequestedApprovalRole,
} from "@/lib/types/governance";

const MAX_CREDENTIAL_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_CREDENTIAL_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export type { ApprovalRecord, ApprovalStatus };

export function validateCredentialFile(file: File): string | null {
  if (!ALLOWED_CREDENTIAL_MIME_TYPES.has(file.type)) {
    return "Invalid file format. Please upload a PDF, JPEG, PNG, or WebP credential document.";
  }
  if (file.size > MAX_CREDENTIAL_FILE_BYTES) {
    return "File is too large. Credential documents must be 5 MB or smaller.";
  }
  return null;
}

export interface SubmitCredentialApplicationInput {
  applicantName: string;
  applicantPhone?: string;
  requestedRole: RequestedApprovalRole;
  businessOrClinicName?: string;
  licenseOrRegNumber?: string;
  credentialFile: File;
}

/**
 * Uploads the applicant's document to their own `credentials/` folder in S3,
 * then submits the application. The API sets the status, user ID and email.
 */
export async function submitCredentialApplication(
  input: SubmitCredentialApplicationInput,
): Promise<ApprovalRecord> {
  const fileError = validateCredentialFile(input.credentialFile);
  if (fileError) {
    throw new Error(fileError);
  }

  const safeName = sanitizeFileName(input.credentialFile.name);
  const timestamp = Date.now();

  const uploadTask = uploadData({
    path: ({ identityId }) => {
      if (!identityId) {
        throw new Error(
          "Unable to resolve your identity for secure credential upload. Please sign in and retry.",
        );
      }
      return `credentials/${identityId}/${timestamp}-${safeName}`;
    },
    data: input.credentialFile,
    options: {
      contentType: input.credentialFile.type,
    },
  });

  const uploaded = await uploadTask.result;

  const { approval } = await apiFetch<{ approval: ApprovalRecord }>("/v1/approvals", {
    method: "POST",
    body: {
      requestedRole: input.requestedRole,
      applicantName: input.applicantName,
      applicantPhone: input.applicantPhone || undefined,
      businessOrClinicName: input.businessOrClinicName || undefined,
      licenseOrRegNumber: input.licenseOrRegNumber || undefined,
      credentialDocumentPath: uploaded.path,
      credentialFileName: input.credentialFile.name,
    },
  });
  return approval;
}

/** The signed-in user's own applications, at most one per role. */
export async function listMyApprovalApplications(): Promise<ApprovalRecord[]> {
  const { approvals } = await apiFetch<{ approvals: ApprovalRecord[] }>("/v1/approvals/mine");
  return approvals;
}

// ─── Administrator ───────────────────────────────────────────────────────────

export async function listApprovals(status: ApprovalStatus): Promise<ApprovalRecord[]> {
  const { approvals } = await apiFetch<{ approvals: ApprovalRecord[] }>(
    `/v1/admin/approvals?status=${status}`,
  );
  return approvals;
}

function decisionPath(approval: ApprovalRecord, decision: "approve" | "reject") {
  return `/v1/admin/approvals/${encodeURIComponent(approval.userId)}/${approval.requestedRole}/${decision}`;
}

export async function approveApplication(approval: ApprovalRecord): Promise<void> {
  await apiFetch(decisionPath(approval, "approve"), { method: "POST" });
}

export async function rejectApplication(approval: ApprovalRecord, reason: string): Promise<void> {
  await apiFetch(decisionPath(approval, "reject"), { method: "POST", body: { reason } });
}

/** A link to the applicant's document that works for five minutes. */
export async function getCredentialUrl(approval: ApprovalRecord): Promise<string> {
  const { url } = await getUrl({
    path: approval.credentialDocumentPath,
    options: { expiresIn: 300, validateObjectExistence: true },
  });
  return url.toString();
}
