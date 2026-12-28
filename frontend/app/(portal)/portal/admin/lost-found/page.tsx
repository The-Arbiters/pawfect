"use client";

import { useEffect, useState } from "react";
import RejectModal from "@/components/features/admin/RejectModal";
import ReportPhoto from "@/components/features/community/ReportPhoto";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { errorMessage } from "@/lib/api/client";
import {
  listReportsByStatus,
  publishReport,
  rejectReport,
  resolveReport,
  type LostFoundReport,
  type ReportStatus,
} from "@/lib/api/community";
import { useToast } from "@/lib/context/ToastContext";
import { formatDate } from "@/lib/utils";

const STATUSES: { id: ReportStatus; label: string }[] = [
  { id: "PENDING", label: "Pending" },
  { id: "PUBLISHED", label: "Published" },
  { id: "RESOLVED", label: "Closed" },
  { id: "REJECTED", label: "Rejected" },
];

export default function AdminLostFoundPage() {
  const { addToast } = useToast();
  const [status, setStatus] = useState<ReportStatus>("PENDING");
  const [items, setItems] = useState<LostFoundReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState<LostFoundReport | null>(null);

  useEffect(() => {
    let active = true;
    listReportsByStatus(status)
      .then((reports) => {
        if (active) setItems(reports);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [status]);

  const changeStatus = (next: ReportStatus) => {
    if (next === status) return;
    setItems(null);
    setError(null);
    setStatus(next);
  };

  const act = async (report: LostFoundReport, action: () => Promise<void>, message: string) => {
    setBusy(true);
    try {
      await action();
      setItems((current) => current?.filter((r) => r !== report) ?? null);
      setRejecting(null);
      addToast(message, "success");
    } catch (err) {
      addToast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Lost & Found Moderation
        </h2>
        <p className="text-muted text-sm mt-1">Reports are public only after you publish them.</p>
      </div>

      <div className="flex flex-wrap gap-2">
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
        <p className="text-sm text-muted">Loading reports...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted bg-white rounded-3xl border border-line p-8 text-center">
          No reports here.
        </p>
      ) : (
        items.map((r) => (
          <div
            key={r.reportId}
            className="bg-white rounded-3xl p-6 border border-line shadow-sm flex flex-col sm:flex-row gap-6"
          >
            <div className="relative w-full sm:w-32 h-32 shrink-0 rounded-2xl overflow-hidden">
              <ReportPhoto path={r.photoPath} alt={r.petName} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Pill color={r.type === "LOST" ? "red" : "green"} size="sm">
                  {r.type}
                </Pill>
                <span className="text-xs text-muted">{formatDate(r.createdAt)}</span>
              </div>
              <h4 className="font-heading font-bold text-oxford text-base">{r.petName}</h4>
              <p className="text-xs text-muted mt-0.5">
                {r.location} · {r.contact}
              </p>
              <p className="text-sm text-oxford/80 mt-2 whitespace-pre-line">{r.description}</p>
              {r.rejectionReason && (
                <p className="text-xs text-red-700 mt-1">Reason: {r.rejectionReason}</p>
              )}
            </div>
            <div className="flex sm:flex-col gap-2 shrink-0">
              {r.status === "PENDING" && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => act(r, () => publishReport(r.reportId), "Report published.")}
                >
                  Publish
                </Button>
              )}
              {r.status === "PUBLISHED" && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => act(r, () => resolveReport(r.reportId), "Report closed.")}
                >
                  Mark reunited
                </Button>
              )}
              {(r.status === "PENDING" || r.status === "PUBLISHED") && (
                <Button variant="danger" size="sm" disabled={busy} onClick={() => setRejecting(r)}>
                  {r.status === "PENDING" ? "Reject" : "Take down"}
                </Button>
              )}
            </div>
          </div>
        ))
      )}

      {rejecting && (
        <RejectModal
          title={rejecting.status === "PENDING" ? "Reject report" : "Take down report"}
          busy={busy}
          onClose={() => setRejecting(null)}
          onReject={(reason) =>
            act(rejecting, () => rejectReport(rejecting.reportId, reason), "Report rejected.")
          }
        />
      )}
    </div>
  );
}
