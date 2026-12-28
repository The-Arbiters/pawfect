// ─── Formatting ──────────────────────────────────────────────────────────────

export function formatCurrency(value: number, currency = "LKR"): string {
  return new Intl.NumberFormat("en-LK", { style: "currency", currency }).format(value);
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-LK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" });
}

export function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  return formatDate(dateStr);
}

// ─── Strings ─────────────────────────────────────────────────────────────────

export function slugify(str: string): string {
  return str.toLowerCase().replace(/\s+/g, "-").replace(/[^\w-]/g, "");
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 1) + "…";
}

export function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// ─── Arrays ──────────────────────────────────────────────────────────────────

export function groupBy<T>(arr: T[], key: keyof T): Record<string, T[]> {
  return arr.reduce(
    (acc, item) => {
      const k = String(item[key]);
      if (!acc[k]) acc[k] = [];
      acc[k].push(item);
      return acc;
    },
    {} as Record<string, T[]>,
  );
}

// ─── Misc ────────────────────────────────────────────────────────────────────

export function clsx(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function randomId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function getStatusColor(status: string): string {
  switch (status) {
    case "active":
    case "approved":
    case "completed":
    case "delivered":
      return "text-success bg-success/10";
    case "pending":
    case "processing":
    case "scheduled":
      return "text-warning bg-warning/10";
    case "cancelled":
    case "rejected":
    case "suspended":
      return "text-danger bg-danger/10";
    case "shipped":
      return "text-deep-sky bg-deep-sky/10";
    default:
      return "text-muted bg-muted/10";
  }
}

export function getRatingStars(rating: number): string {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  return "★".repeat(full) + (half ? "½" : "") + "☆".repeat(empty);
}
