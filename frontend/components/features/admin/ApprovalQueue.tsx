"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Pill from "@/components/ui/Pill";
import { errorMessage } from "@/lib/api/client";
import {
  approveApplication,
  getCredentialUrl,
  listApprovals,
  rejectApplication,
  type ApprovalRecord,
  type ApprovalStatus,
} from "@/lib/api/onboarding";
import { useToast } from "@/lib/context/ToastContext";
import { mapCognitoGroupToUiRole } from "@/lib/types/governance";
import { formatDate } from "@/lib/utils";

const STATUSES: { id: ApprovalStatus; label: string; color: "yellow" | "green" | "red" }[] = [
  { id: "PENDING", label: "Pending", color: "yellow" },
  { id: "APPROVED", label: "Approved", color: "green" },
  { id: "REJECTED", label: "Rejected", color: "red" },
];

interface ApprovalQueueProps {
  title: string;
  description: string;
  /** Merchants are reviewed on their own page. */
  merchants: boolean;
}

export default function ApprovalQueue({ title, description, merchants }: ApprovalQueueProps) {
  const { addToast } = useToast();
  const [status, setStatus] = useState<ApprovalStatus>("PENDING");
  const [items, setItems] = useState<ApprovalRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState<ApprovalRecord | null>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    let active = true;
    listApprovals(status)
      .then((all) => {
        if (active) setItems(all.filter((a) => (a.requestedRole === "MERCHANT") === merchants));
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [status, merchants]);

  const changeStatus = (next: ApprovalStatus) => {
    if (next === status) return;
    setItems(null);
    setError(null);
    setStatus(next);
  };

  const viewDocument = async (item: ApprovalRecord) => {
    // Opened before the request: browsers block windows opened after waiting.
    const tab = window.open("", "_blank");
    try {
      const url = await getCredentialUrl(item);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      }
    } catch (err) {
      tab?.close();
      addToast(`Could not open the document. ${errorMessage(err)}`, "error");
    }
  };

  const decide = async (item: ApprovalRecord, action: () => Promise<void>, message: string) => {
    setBusy(true);
    try {
      await action();
      setItems((current) => current?.filter((a) => a !== item) ?? null);
      setRejecting(null);
      addToast(message, "success");
    } catch (err) {
      addToast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">{title}</h2>
        <p className="text-muted text-sm mt-1">{description}</p>
      </div>

      <div className="flex gap-2">
        {STATUSES.map((s) => (
          <Button
            key={s.id}
            size="sm"
            variant={s.id === status ? "primary" : "ghost"}
            aria-pressed={s.id === status}
            onClick={() => changeStatus(s.id)}
          >
            {s.label}
          </Button>
        ))}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-4">
          {error}
        </p>
      ) : items === null ? (
        <p className="text-sm text-muted">Loading applications...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted bg-white rounded-3xl border border-line p-8 text-center">
          No {status.toLowerCase()} applications.
        </p>
      ) : (
        items.map((item) => (
          <div
            key={`${item.userId}-${item.requestedRole}`}
            className="bg-white rounded-3xl p-6 border border-line shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs text-muted">{formatDate(item.createdAt)}</span>
                <Pill color={STATUSES.find((s) => s.id === item.status)?.color} size="sm">
                  {item.status}
                </Pill>
              </div>
              <h4 className="font-heading font-bold text-oxford text-lg">{item.applicantName}</h4>
              <p className="text-sm font-semibold text-oxford/70">
                {mapCognitoGroupToUiRole(item.requestedRole)}
                {item.businessOrClinicName && ` · ${item.businessOrClinicName}`}
              </p>
              <p className="text-xs text-muted mt-1">
                {item.applicantEmail}
                {item.applicantPhone && ` · ${item.applicantPhone}`} · Reg:{" "}
                {item.licenseOrRegNumber ?? "not given"}
              </p>
              {item.rejectionReason && (
                <p className="text-xs text-red-700 mt-1">Reason: {item.rejectionReason}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ExternalLink size={14} />}
                onClick={() => viewDocument(item)}
              >
                View document
              </Button>
              {item.status === "PENDING" && (
                <>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      decide(item, () => approveApplication(item), `${item.applicantName} is approved.`)
                    }
                  >
                    Approve
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      setReason("");
                      setRejecting(item);
                    }}
                  >
                    Reject
                  </Button>
                </>
              )}
            </div>
          </div>
        ))
      )}

      <Modal open={rejecting !== null} onClose={() => setRejecting(null)} title="Reject application">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!rejecting) return;
            decide(
              rejecting,
              () => rejectApplication(rejecting, reason.trim()),
              `${rejecting.applicantName} is rejected.`,
            );
          }}
        >
          <label htmlFor="reject-reason" className="text-xs font-bold text-oxford block">
            Reason * (the applicant will see this)
          </label>
          <textarea
            id="reject-reason"
            required
            rows={4}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
          />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" size="sm" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" disabled={busy || !reason.trim()}>
              Reject application
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
