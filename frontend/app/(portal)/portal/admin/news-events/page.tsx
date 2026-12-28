"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Pill from "@/components/ui/Pill";
import { errorMessage } from "@/lib/api/client";
import {
  deleteNews,
  listNews,
  saveNews,
  type NewsDraft,
  type NewsItem,
} from "@/lib/api/community";
import { useToast } from "@/lib/context/ToastContext";
import { formatDate, formatDateTime } from "@/lib/utils";

const EMPTY: NewsDraft = {
  type: "NEWS",
  scope: "LOCAL",
  title: "",
  description: "",
  location: "",
  eventDate: "",
};
const INPUT = "w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white";
const LABEL = "text-xs font-bold text-oxford block mb-1";

/** ISO (UTC) to the local "YYYY-MM-DDTHH:mm" that datetime-local inputs need. */
function toLocalInput(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function AdminNewsEventsPage() {
  const { addToast } = useToast();
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The open form: `newsId` is missing for a new post. `eventDate` holds local input text. */
  const [editing, setEditing] = useState<{ newsId?: string; draft: NewsDraft } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    listNews()
      .then((news) => {
        if (active) setItems(news);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const change = (fields: Partial<NewsDraft>) =>
    setEditing((current) => current && { ...current, draft: { ...current.draft, ...fields } });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { newsId, draft } = editing;
    setBusy(true);
    try {
      const eventDate =
        draft.type === "EVENT" && draft.eventDate ? new Date(draft.eventDate).toISOString() : "";
      const saved = await saveNews({ ...draft, eventDate }, newsId);
      setItems((current) =>
        newsId
          ? (current?.map((i) => (i.newsId === newsId ? saved : i)) ?? null)
          : [saved, ...(current ?? [])],
      );
      setEditing(null);
      addToast(newsId ? "Post updated." : "Post published.", "success");
    } catch (err) {
      addToast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: NewsItem) => {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await deleteNews(item.newsId);
      setItems((current) => current?.filter((i) => i.newsId !== item.newsId) ?? null);
      addToast("Post deleted.", "success");
    } catch (err) {
      addToast(errorMessage(err), "error");
    }
  };

  const draft = editing?.draft;
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">News & Events</h2>
          <p className="text-muted text-sm mt-1">Posts are public as soon as you publish them.</p>
        </div>
        <Button size="sm" onClick={() => setEditing({ draft: EMPTY })} leftIcon={<Plus size={16} />}>
          New post
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-4">
          {error}
        </p>
      ) : items === null ? (
        <p className="text-sm text-muted">Loading posts...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted bg-white rounded-3xl border border-line p-8 text-center">
          No posts yet.
        </p>
      ) : (
        <div className="bg-white rounded-3xl border border-line shadow-sm divide-y divide-line">
          {items.map((i) => (
            <div key={i.newsId} className="p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex gap-2">
                  <Pill color={i.type === "EVENT" ? "yellow" : "blue"} size="sm">{i.type}</Pill>
                  <Pill color="gray" size="sm">{i.scope}</Pill>
                </div>
                <h4 className="font-heading font-bold text-oxford text-base mt-1">{i.title}</h4>
                <p className="text-xs text-muted mt-0.5">
                  {i.eventDate
                    ? `Takes place ${formatDateTime(i.eventDate)}`
                    : `Posted ${formatDate(i.createdAt)}`}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setEditing({
                      newsId: i.newsId,
                      draft: {
                        type: i.type,
                        scope: i.scope,
                        title: i.title,
                        description: i.description,
                        location: i.location,
                        eventDate: toLocalInput(i.eventDate),
                      },
                    })
                  }
                >
                  Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => handleDelete(i)}>
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.newsId ? "Edit post" : "New post"}
      >
        {draft && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="news-type" className={LABEL}>Type</label>
                <select
                  id="news-type"
                  value={draft.type}
                  onChange={(e) => change({ type: e.target.value as NewsDraft["type"] })}
                  className={INPUT}
                >
                  <option value="NEWS">News</option>
                  <option value="EVENT">Event</option>
                </select>
              </div>
              <div>
                <label htmlFor="news-scope" className={LABEL}>Scope</label>
                <select
                  id="news-scope"
                  value={draft.scope}
                  onChange={(e) => change({ scope: e.target.value as NewsDraft["scope"] })}
                  className={INPUT}
                >
                  <option value="LOCAL">Local (Sri Lanka)</option>
                  <option value="GLOBAL">Global</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="news-title" className={LABEL}>Title *</label>
              <input
                id="news-title"
                required
                maxLength={200}
                value={draft.title}
                onChange={(e) => change({ title: e.target.value })}
                className={INPUT}
              />
            </div>
            <div>
              <label htmlFor="news-description" className={LABEL}>Description *</label>
              <textarea
                id="news-description"
                required
                rows={5}
                maxLength={5000}
                value={draft.description}
                onChange={(e) => change({ description: e.target.value })}
                className={INPUT}
              />
            </div>
            {draft.type === "EVENT" && (
              <div>
                <label htmlFor="news-date" className={LABEL}>Date and time *</label>
                <input
                  id="news-date"
                  type="datetime-local"
                  required
                  value={draft.eventDate}
                  onChange={(e) => change({ eventDate: e.target.value })}
                  className={INPUT}
                />
              </div>
            )}
            <div>
              <label htmlFor="news-location" className={LABEL}>Location</label>
              <input
                id="news-location"
                maxLength={200}
                value={draft.location}
                onChange={(e) => change({ location: e.target.value })}
                className={INPUT}
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="ghost" size="sm" type="button" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button size="sm" type="submit" loading={busy}>
                {editing?.newsId ? "Save changes" : "Publish"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
