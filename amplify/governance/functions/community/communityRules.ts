import { z } from 'zod';
import { NEWS_SCOPES, NEWS_TYPES, REPORT_STATUSES, REPORT_TYPES } from './types';

/** Status and reporter are not accepted from the client. */
export const reportSchema = z.object({
  type: z.enum(REPORT_TYPES),
  petName: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(200),
  contact: z
    .string()
    .trim()
    .regex(/^\+?\d[\d\s-]{6,18}$/, 'Enter a valid phone number'),
  description: z.string().trim().max(1000).optional(),
  photoPath: z
    .string()
    .max(500)
    .regex(/^lost-found-photos\/[^/]+\/[^/]+$/)
    .optional(),
});
export type ReportInput = z.infer<typeof reportSchema>;

export const reportParamsSchema = z.object({ reportId: z.string().min(1) });

export const reportQuerySchema = z.object({
  status: z.enum(REPORT_STATUSES).default('PENDING'),
});

export const rejectReportSchema = z.object({
  reason: z.string().trim().min(1, 'A reason is required').max(1000),
});

export const newsSchema = z
  .object({
    type: z.enum(NEWS_TYPES),
    scope: z.enum(NEWS_SCOPES),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(5000),
    location: z.string().trim().max(200).default(''),
    eventDate: z.union([z.literal(''), z.string().datetime()]).default(''),
  })
  .refine((item) => item.type !== 'EVENT' || item.eventDate !== '', {
    path: ['eventDate'],
    message: 'An event needs a date',
  });
export type NewsInput = z.infer<typeof newsSchema>;

export const newsParamsSchema = z.object({ newsId: z.string().min(1) });
