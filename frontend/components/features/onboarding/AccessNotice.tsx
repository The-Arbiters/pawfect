"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock } from "lucide-react";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { errorMessage } from "@/lib/api/client";
import { listMyApprovalApplications, type ApprovalRecord } from "@/lib/api/onboarding";
import type { CognitoGroup } from "@/lib/types/governance";

const TITLES: Record<ApprovalRecord["status"], string> = {
  PENDING: "Verification Pending",
  REJECTED: "Application Not Approved",
  APPROVED: "You Are Approved",
};

/** Shown instead of a provider or merchant portal the user cannot open yet. */
export default function AccessNotice({ requiredGroup }: { requiredGroup: CognitoGroup }) {
  const { dashboardPath, refreshAuth } = useAuth();
  const [application, setApplication] = useState<ApprovalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listMyApprovalApplications()
      .then((items) => {
        if (active) setApplication(items.find((a) => a.requestedRole === requiredGroup) ?? null);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requiredGroup]);

  if (loading) {
    return <p className="text-sm text-muted text-center py-24">Checking your access...</p>;
  }

  const status = application?.status;
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-line shadow-sm p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200">
          <Clock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-black font-heading text-oxford">
          {status ? TITLES[status] : "Verified Providers Only"}
        </h2>
        <p className="text-sm text-muted leading-relaxed">
          {error ??
            (status === "PENDING"
              ? "An administrator is reviewing your documents. This portal unlocks once you are approved."
              : status === "APPROVED"
                ? "Refresh your access to open this portal."
                : status === "REJECTED"
                  ? "You can correct the problem below and apply again."
                  : `This portal is for verified ${requiredGroup.toLowerCase()} accounts. Apply to get access.`)}
        </p>
        {application?.rejectionReason && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-3">
            Reason: {application.rejectionReason}
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {status === "APPROVED" && (
            <Button onClick={() => refreshAuth(true)}>Refresh access</Button>
          )}
          {!error && (!status || status === "REJECTED") && (
            <Link href="/portal/apply">
              <Button>{status ? "Apply again" : "Apply now"}</Button>
            </Link>
          )}
          <Link href={dashboardPath}>
            <Button variant="ghost" leftIcon={<ArrowLeft size={16} />}>
              Return to My Portal
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
