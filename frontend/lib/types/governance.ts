import type { Role } from "./index";

/**
 * Exact Cognito User Pool group names aligned with `amplify/auth/resource.ts`
 * and `amplify/shared/auth.ts` (from `booking-db-schema`).
 */
export const COGNITO_GROUPS = [
  "PET_OWNER",
  "VET",
  "GROOMER",
  "SITTER",
  "TRAINER",
  "MERCHANT",
  "ADMIN",
] as const;

export type CognitoGroup = (typeof COGNITO_GROUPS)[number];

export type RequestedApprovalRole =
  | "VET"
  | "GROOMER"
  | "SITTER"
  | "TRAINER"
  | "MERCHANT";

export type ApprovalEntityType =
  | "PROVIDER"
  | "MERCHANT"
  | "PRODUCT"
  | "NEWS_EVENT"
  | "LOST_FOUND";

export type ApprovalWorkflowStatus = "PENDING" | "APPROVED" | "REJECTED";

const VALID_GROUPS = new Set<string>(COGNITO_GROUPS);

/**
 * Resolution priority when a user belongs to multiple Cognito groups
 * (e.g., default `PET_OWNER` plus an admin-approved provider/admin role).
 */
const GROUP_PRIORITY: readonly CognitoGroup[] = [
  "ADMIN",
  "VET",
  "GROOMER",
  "SITTER",
  "TRAINER",
  "MERCHANT",
  "PET_OWNER",
];

export function parseCognitoGroups(raw: unknown): CognitoGroup[] {
  let tokens: string[] = [];

  if (Array.isArray(raw)) {
    tokens = raw.map((item) => String(item).trim());
  } else if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/^\[/, "").replace(/\]$/, "").trim();
    if (cleaned.length > 0) {
      tokens = cleaned.split(/[\s,]+/).map((item) => item.trim());
    }
  }

  return tokens.filter((token): token is CognitoGroup => VALID_GROUPS.has(token));
}

export function getPrimaryGroup(
  groups: readonly CognitoGroup[],
): CognitoGroup | null {
  for (const candidate of GROUP_PRIORITY) {
    if (groups.includes(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function mapCognitoGroupToUiRole(group: CognitoGroup | null): Role {
  switch (group) {
    case "ADMIN":
      return "Administrator";
    case "VET":
      return "Veterinarian";
    case "GROOMER":
      return "Groomer";
    case "SITTER":
      return "Sitter";
    case "TRAINER":
      return "Trainer";
    case "MERCHANT":
      return "Merchant";
    case "PET_OWNER":
    default:
      return "Pet parent";
  }
}

export function mapUiRoleToCognitoGroup(role: Role): CognitoGroup {
  switch (role) {
    case "Administrator":
      return "ADMIN";
    case "Veterinarian":
      return "VET";
    case "Groomer":
      return "GROOMER";
    case "Sitter":
      return "SITTER";
    case "Trainer":
      return "TRAINER";
    case "Merchant":
      return "MERCHANT";
    case "Pet parent":
    default:
      return "PET_OWNER";
  }
}

export function mapUiRoleToRequestedRole(
  role: Role,
): RequestedApprovalRole | null {
  switch (role) {
    case "Veterinarian":
      return "VET";
    case "Groomer":
      return "GROOMER";
    case "Sitter":
      return "SITTER";
    case "Trainer":
      return "TRAINER";
    case "Merchant":
      return "MERCHANT";
    default:
      return null;
  }
}

export function getDashboardPathForGroup(group: CognitoGroup | null): string {
  switch (group) {
    case "ADMIN":
      return "/portal/admin";
    case "VET":
      return "/portal/vet/appointments";
    case "GROOMER":
      return "/portal/groomer/appointments";
    case "SITTER":
      return "/portal/sitter/bookings";
    case "TRAINER":
      return "/portal/trainer/bookings";
    case "MERCHANT":
      return "/portal/merchant/products";
    case "PET_OWNER":
    default:
      return "/portal";
  }
}

export function getDashboardPathForGroups(
  groups: readonly CognitoGroup[],
): string {
  return getDashboardPathForGroup(getPrimaryGroup(groups));
}

export function getAllowedUiRoles(groups: readonly CognitoGroup[]): Role[] {
  const ordered = GROUP_PRIORITY.filter((g) => groups.includes(g)).map(
    mapCognitoGroupToUiRole,
  );
  if (!ordered.includes("Pet parent")) {
    ordered.push("Pet parent");
  }
  return ordered;
}

export function getRequiredGroupForPortalPath(
  pathname: string,
): CognitoGroup | null {
  if (pathname.startsWith("/portal/admin")) return "ADMIN";
  if (pathname.startsWith("/portal/vet")) return "VET";
  if (pathname.startsWith("/portal/groomer")) return "GROOMER";
  if (pathname.startsWith("/portal/sitter")) return "SITTER";
  if (pathname.startsWith("/portal/trainer")) return "TRAINER";
  if (pathname.startsWith("/portal/merchant")) return "MERCHANT";
  return null;
}

export function canAccessPortalPath(
  pathname: string,
  groups: readonly CognitoGroup[],
): boolean {
  const required = getRequiredGroupForPortalPath(pathname);
  if (!required) return true;
  if (required === "ADMIN") return groups.includes("ADMIN");
  return groups.includes(required) || groups.includes("ADMIN");
}

/**
 * Normalizes Sri Lankan & international phone numbers to E.164 format
 * (e.g., "077 123 4567" -> "+94771234567") for Cognito compatibility.
 */
export function normalizeE164Phone(input: string): string | undefined {
  const stripped = input.replace(/[\s\-().]/g, "");
  if (!stripped) return undefined;

  let candidate = stripped;
  if (/^0\d{9}$/.test(stripped)) {
    candidate = `+94${stripped.slice(1)}`;
  }

  return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : undefined;
}

export function sanitizeFileName(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase();
  const safe = trimmed.replace(/[^a-z0-9._-]+/g, "-").replace(/-+/g, "-");
  return safe.length > 0 ? safe.slice(0, 120) : "credential-document";
}
