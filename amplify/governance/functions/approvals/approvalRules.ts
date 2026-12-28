import { z } from 'zod';
import { APPROVAL_STATUSES, REQUESTED_ROLES } from './types';

const optionalText = z.string().trim().max(200).optional();

/** Status, user ID and email are not accepted from the client. */
export const submitSchema = z.object({
  requestedRole: z.enum(REQUESTED_ROLES),
  applicantName: z.string().trim().min(1).max(200),
  applicantPhone: optionalText,
  businessOrClinicName: optionalText,
  licenseOrRegNumber: optionalText,
  // Written by the applicant's own browser under credentials/{identityId}/, see amplify/storage/resource.ts.
  credentialDocumentPath: z.string().max(500).regex(/^credentials\/[^/]+\/[^/]+$/),
  credentialFileName: z.string().trim().min(1).max(255),
});
export type SubmitInput = z.infer<typeof submitSchema>;

export const listQuerySchema = z.object({
  status: z.enum(APPROVAL_STATUSES).default('PENDING'),
});

export const decisionParamsSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(REQUESTED_ROLES),
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(1, 'A rejection reason is required').max(1000),
});
