"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, ShieldAlert } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import { listApprovals, type ApprovalRecord } from "@/lib/api/onboarding";
import { mapCognitoGroupToUiRole } from "@/lib/types/governance";
import { formatDate } from "@/lib/utils";

const TOOLS = [
  { label: "Product Approvals", href: "/portal/admin/product-approvals" },
  { label: "User Access & Roles", href: "/portal/admin/users" },
  { label: "Education Content", href: "/portal/admin/education-content" },
  { label: "News & Events", href: "/portal/admin/news-events" },
  { label: "Lost & Found Moderation", href: "/portal/admin/lost-found" },
  { label: "Review Governance", href: "/portal/admin/reviews" },
];

export default function AdminOverviewPage() {
  const [pending, setPending] = useState<ApprovalRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listApprovals("PENDING")
      .then((items) => {
        if (active) setPending(items);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const merchantCount = pending?.filter((a) => a.requestedRole === "MERCHANT").length;
  const queues = [
    {
      label: "Pending provider applications",
      href: "/portal/admin/provider-approvals",
      count: pending && merchantCount !== undefined ? pending.length - merchantCount : undefined,
    },
    {
      label: "Pending merchant applications",
      href: "/portal/admin/merchant-approvals",
      count: merchantCount,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cream text-oxford text-xs font-bold mb-2 border border-line">
          <ShieldAlert size={14} />
          Admin Governance
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Pawfect Platform Overview
        </h2>
        <p className="text-muted text-sm mt-1">Applications waiting for your decision.</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-4">
          {error}
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {queues.map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="bg-white p-5 rounded-3xl border border-line shadow-sm hover:shadow-md transition-shadow"
          >
            <p className="text-3xl font-black text-oxford font-heading">{q.count ?? "–"}</p>
            <p className="text-xs text-muted mt-1 font-medium">{q.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-line shadow-sm space-y-3">
          <h3 className="font-heading font-bold text-oxford text-lg border-b border-line pb-3">
            Waiting longest
          </h3>
          {pending?.length === 0 && (
            <p className="text-sm text-muted">Nothing to review right now.</p>
          )}
          {pending?.slice(0, 5).map((a) => (
            <div
              key={`${a.userId}-${a.requestedRole}`}
              className="p-4 rounded-2xl bg-soft-white border border-line flex items-center justify-between gap-4"
            >
              <p className="font-bold text-oxford text-sm">
                {a.applicantName}
                <span className="block text-xs font-normal text-muted">
                  {mapCognitoGroupToUiRole(a.requestedRole)}
                </span>
              </p>
              <span className="text-xs text-muted">{formatDate(a.createdAt)}</span>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-2">
          <h3 className="font-heading font-bold text-oxford text-lg border-b border-line pb-3">
            Administration Tools
          </h3>
          {TOOLS.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="p-3 rounded-2xl bg-soft-white hover:bg-cream/40 border border-line flex items-center justify-between text-xs font-bold text-oxford"
            >
              {tool.label}
              <ChevronRight size={14} className="text-muted" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
