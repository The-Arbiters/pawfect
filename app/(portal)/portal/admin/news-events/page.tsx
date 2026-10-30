"use client";

import { useState } from "react";
import { Bell, Calendar, Plus, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";

export default function AdminNewsEventsPage() {
    const [items, setItems] = useState([
        { id: "1", title: "Free rabies vaccinations & wellness checks return this month", type: "News", date: "June 2025" },
        { id: "2", title: "Paws in the Viharamahadevi Park — Family Pet Day", type: "Event", date: "July 2025" },
    ]);
    const [addModal, setAddModal] = useState(false);
    const [title, setTitle] = useState("");
    const [type, setType] = useState<"News" | "Event">("News");

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        setItems([...items, { id: String(Date.now()), title, type, date: "Just now" }]);
        setAddModal(false);
        setTitle("");
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
                        News, Press & Community Events Editor
                    </h2>
                    <p className="text-muted text-sm mt-1">
                        Publish public announcements, charity veterinary drives, and meetup notifications.
                    </p>
                </div>

                <Button variant="primary" size="sm" onClick={() => setAddModal(true)} leftIcon={<Plus size={16} />}>
                    Post Announcement
                </Button>
            </div>

            <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden divide-y divide-line">
                {items.map((i) => (
                    <div key={i.id} className="p-5 flex items-center justify-between gap-4">
                        <div>
                            <Badge color={i.type === "Event" ? "warning" : "oxford"}>{i.type}</Badge>
                            <h4 className="font-heading font-bold text-oxford text-base mt-1">{i.title}</h4>
                            <p className="text-xs text-muted mt-0.5">{i.date}</p>
                        </div>
                        <button
                            onClick={() => setItems(items.filter((x) => x.id !== i.id))}
                            className="text-xs text-red-500 hover:underline"
                        >
                            Delete
                        </button>
                    </div>
                ))}
            </div>

            <Modal open={addModal} onClose={() => setAddModal(false)} title="New Announcement or Event" size="md">
                <form onSubmit={handleAdd} className="space-y-4">
                    <div>
                        <label className="text-xs font-bold text-oxford block mb-1">Title *</label>
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
                        />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-oxford block mb-1">Post Type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value as any)}
                            className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white"
                        >
                            <option value="News">News Announcement</option>
                            <option value="Event">Community Event</option>
                        </select>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                        <Button variant="ghost" size="sm" type="button" onClick={() => setAddModal(false)}>
                            Cancel
                        </Button>
                        <Button variant="primary" size="sm" type="submit">
                            Publish
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
