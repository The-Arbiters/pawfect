"use client";

import { generateClient } from "aws-amplify/data";
import { uploadData } from "aws-amplify/storage";
import type { Schema } from "../../../amplify/data/resource";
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

let cachedClient: ReturnType<typeof generateClient<Schema>> | null = null;

function getDataClient() {
  if (!cachedClient) {
    cachedClient = generateClient<Schema>();
  }
  return cachedClient;
}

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
  submittedByUserId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  requestedRole: RequestedApprovalRole;
  businessOrClinicName?: string;
  licenseOrRegNumber?: string;
  credentialFile: File;
}

export interface SubmittedApprovalRecord {
  id: string;
  status: string | null | undefined;
  requestedRole: string | null | undefined;
  credentialDocumentPath: string;
  credentialFileName: string | null | undefined;
}

/**
 * Uploads the applicant's verification document to S3 under
 * `credentials/{entity_id}/*` and creates a `PENDING` `AdminApproval` record
 * in DynamoDB storing `requestedRole` (never self-assigning a Cognito group).
 */
export async function submitCredentialApplication(
  input: SubmitCredentialApplicationInput,
): Promise<SubmittedApprovalRecord> {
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

  const client = getDataClient();
  const entityType =
    input.requestedRole === "MERCHANT" ? "MERCHANT" : "PROVIDER";

  const { data, errors } = await client.models.AdminApproval.create({
    submittedByUserId: input.submittedByUserId,
    applicantName: input.applicantName.trim(),
    applicantEmail: input.applicantEmail.trim().toLowerCase(),
    applicantPhone: input.applicantPhone?.trim() || undefined,
    entityType,
    requestedRole: input.requestedRole,
    businessOrClinicName: input.businessOrClinicName?.trim() || undefined,
    licenseOrRegNumber: input.licenseOrRegNumber?.trim() || undefined,
    credentialDocumentPath: uploaded.path,
    credentialFileName: input.credentialFile.name,
    status: "PENDING",
  });

  if (errors && errors.length > 0) {
    throw new Error(
      errors.map((e) => e.message).join("; ") ||
        "Failed to submit verification request.",
    );
  }

  if (!data) {
    throw new Error("Verification request was not returned by the server.");
  }

  return {
    id: data.id,
    status: data.status,
    requestedRole: data.requestedRole,
    credentialDocumentPath: data.credentialDocumentPath,
    credentialFileName: data.credentialFileName,
  };
}

export interface MyApprovalSummary {
  id: string;
  requestedRole: string | null | undefined;
  status: string | null | undefined;
  rejectionReason: string | null | undefined;
  credentialFileName: string | null | undefined;
  createdAt: string;
}

/**
 * Fetches the current signed-in user's own `AdminApproval` applications.
 * Non-admin users are restricted by `allow.owner().to(['create', 'read'])`.
 */
export async function listMyApprovalApplications(): Promise<
  MyApprovalSummary[]
> {
  const client = getDataClient();
  const { data, errors } = await client.models.AdminApproval.list();

  if (errors && errors.length > 0) {
    throw new Error(errors.map((e) => e.message).join("; "));
  }

  return (data ?? [])
    .map((item) => ({
      id: item.id,
      requestedRole: item.requestedRole,
      status: item.status,
      rejectionReason: item.rejectionReason,
      credentialFileName: item.credentialFileName,
      createdAt: item.createdAt,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
