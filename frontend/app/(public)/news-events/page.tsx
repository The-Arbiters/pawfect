"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bell, Calendar, CheckCircle, MapPin, Plus, Search } from "lucide-react";
import ReportForm from "@/components/features/community/ReportForm";
import ReportPhoto from "@/components/features/community/ReportPhoto";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Pill from "@/components/ui/Pill";
import { useAuth } from "@/context/AuthContext";
import { errorMessage } from "@/lib/api/client";
import {
  listMyReports,
  listNews,
  listPublishedReports,
  resolveReport,
  type LostFoundReport,
  type NewsItem,
  type PublicReport,
} from "@/lib/api/community";
import { useToast } from "@/lib/context/ToastContext";
import { formatDate, formatDateTime } from "@/lib/utils";

type Tab = "all" | "news" | "events" | "lost-found" | "mine";

const STATUS_PILL = {
  PENDING: { color: "yellow", label: "Waiting for review" },
  PUBLISHED: { color: "green", label: "Published" },
  REJECTED: { color: "red", label: "Not published" },
  RESOLVED: { color: "gray", label: "Closed" },
} as const;

function ReportCard({ report, children }: { report: PublicReport; children?: React.ReactNode }) {
  const isLost = report.type === "LOST";
  return (
    <article
      className={`bg-white rounded-3xl overflow-hidden border shadow-sm flex flex-col ${
        isLost ? "border-red-200" : "border-emerald-200"
      }`}
    >
      <div className="relative h-48 w-full">
        <ReportPhoto path={report.photoPath} alt={report.petName} />
        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black text-white ${
            isLost ? "bg-red-600" : "bg-emerald-700"
          }`}
        >
          {isLost ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
          {isLost ? "LOST" : "FOUND"}
        </span>
      </div>
      <div className="p-6 flex-1 flex flex-col">
        <p className="flex items-center gap-1.5 text-xs text-muted mb-2">
          <Calendar className="w-3.5 h-3.5" /> {formatDate(report.createdAt)}
          <MapPin className="w-3.5 h-3.5 ml-1" /> {report.location}
        </p>
        <h3 className="font-heading font-bold text-oxford text-lg leading-snug mb-2">
          {report.petName}
        </h3>
        <p className="text-sm text-muted leading-relaxed whitespace-pre-line">{report.description}</p>
        <div className="mt-auto pt-4 text-xs">
          <span className="text-muted block">Contact</span>
          <a href={`tel:${report.contact}`} className="font-bold text-oxford hover:underline">
            {report.contact}
          </a>
        </div>
        {children}
      </div>
    </article>
  );
}

function NewsCard({ item }: { item: NewsItem }) {
  return (
    <article className="bg-white rounded-3xl border border-line shadow-sm p-6">
      <div className="flex gap-2 mb-3">
        <Pill color={item.type === "EVENT" ? "yellow" : "blue"} size="sm">
          {item.type === "EVENT" ? "Event" : "News"}
        </Pill>
        <Pill color="gray" size="sm">
          {item.scope === "LOCAL" ? "Sri Lanka" : "Global"}
        </Pill>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted mb-2">
        <Calendar className="w-3.5 h-3.5" />
        {item.eventDate ? formatDateTime(item.eventDate) : formatDate(item.createdAt)}
        {item.location && (
          <>
            <MapPin className="w-3.5 h-3.5 ml-1" /> {item.location}
          </>
        )}
      </p>
      <h3 className="font-heading font-bold text-oxford text-lg leading-snug mb-2">{item.title}</h3>
      <p className="text-sm text-muted leading-relaxed whitespace-pre-line">{item.description}</p>
    </article>
  );
}

export default function NewsEventsPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [news, setNews] = useState<NewsItem[]>([]);
  const [reports, setReports] = useState<PublicReport[]>([]);
  const [mine, setMine] = useState<LostFoundReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([listNews(), listPublishedReports()])
      .then(([nextNews, nextReports]) => {
        if (!active) return;
        setNews(nextNews);
        setReports(nextReports);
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
  }, []);

  useEffect(() => {
    let active = true;
    if (isAuthenticated) {
      listMyReports()
        .then((items) => {
          if (active) setMine(items);
        })
        .catch((err) => {
          if (active) addToast(`Could not load your reports. ${errorMessage(err)}`, "error");
        });
    }
    return () => {
      active = false;
    };
  }, [isAuthenticated, addToast]);

  const handleClose = async (reportId: string) => {
    setClosingId(reportId);
    try {
      await resolveReport(reportId);
      setMine((items) =>
        items.map((r) => (r.reportId === reportId ? { ...r, status: "RESOLVED" } : r)),
      );
      setReports((items) => items.filter((r) => r.reportId !== reportId));
      addToast("Report closed.", "success");
    } catch (err) {
      addToast(errorMessage(err), "error");
    } finally {
      setClosingId(null);
    }
  };

  const matches = (...fields: (string | undefined)[]) =>
    fields.join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const matchesReport = (r: PublicReport) => matches(r.petName, r.location, r.description);

  const visibleNews = news.filter(
    (n) =>
      (tab === "all" || tab === (n.type === "EVENT" ? "events" : "news")) &&
      matches(n.title, n.location, n.description),
  );
  const visibleReports = tab === "all" || tab === "lost-found" ? reports.filter(matchesReport) : [];
  const visibleMine = tab === "mine" && isAuthenticated ? mine.filter(matchesReport) : [];
  const isEmpty = visibleNews.length + visibleReports.length + visibleMine.length === 0;

  const tabs: { id: Tab; label: string }[] = [
    { id: "all", label: "All updates" },
    { id: "news", label: "News" },
    { id: "events", label: "Events" },
    { id: "lost-found", label: `Lost & Found (${reports.length})` },
    ...(isAuthenticated ? [{ id: "mine" as const, label: "My reports" }] : []),
  ];

  return (
    <div className="min-h-screen bg-soft-white py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cream text-oxford text-xs font-bold mb-3 border border-line">
              <Bell className="w-4 h-4 text-deep-sky" />
              Community Board
            </div>
            <h1 className="text-3xl sm:text-5xl font-black font-heading text-oxford tracking-tight">
              News, Events & <span className="text-deep-sky">Lost & Found</span>
            </h1>
            <p className="text-muted text-base sm:text-lg mt-2 max-w-2xl leading-relaxed">
              Pet news, community events, and alerts about lost and found pets.
            </p>
          </div>
          <Button
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => (isAuthenticated ? setFormOpen(true) : router.push("/login"))}
          >
            {isAuthenticated ? "Report lost or found pet" : "Sign in to report a pet"}
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8 bg-white p-3 rounded-3xl border border-line shadow-sm">
          <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto scrollbar-none">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                aria-pressed={tab === t.id}
                className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                  tab === t.id ? "bg-oxford text-white shadow-sm" : "text-muted hover:text-oxford"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-oxford/40 w-4 h-4" />
            <input
              type="search"
              aria-label="Filter by keyword or area"
              placeholder="Filter by keyword or area..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-2xl bg-soft-white border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-6 text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-4">
            {error}
          </p>
        )}
        {loading ? (
          <p className="text-sm text-muted">Loading the board...</p>
        ) : (
          isEmpty && !error && <p className="text-sm text-muted">Nothing here yet.</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleReports.map((r) => (
            <ReportCard key={r.reportId} report={r} />
          ))}
          {visibleNews.map((n) => (
            <NewsCard key={n.newsId} item={n} />
          ))}
          {visibleMine.map((r) => (
            <ReportCard key={r.reportId} report={r}>
              <div className="mt-4 pt-4 border-t border-line flex items-center justify-between gap-3">
                <Pill color={STATUS_PILL[r.status].color} size="sm">
                  {STATUS_PILL[r.status].label}
                </Pill>
                {(r.status === "PENDING" || r.status === "PUBLISHED") && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={closingId === r.reportId}
                    onClick={() => handleClose(r.reportId)}
                  >
                    Mark as reunited
                  </Button>
                )}
              </div>
              {r.rejectionReason && (
                <p className="text-xs text-red-700 mt-2">Reason: {r.rejectionReason}</p>
              )}
            </ReportCard>
          ))}
        </div>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Report a lost or found pet">
        <ReportForm
          onCancel={() => setFormOpen(false)}
          onSubmitted={(report) => {
            setMine((items) => [report, ...items]);
            setFormOpen(false);
            setTab("mine");
            addToast("Report sent. It appears publicly after an admin checks it.", "success");
          }}
        />
      </Modal>
    </div>
  );
}
