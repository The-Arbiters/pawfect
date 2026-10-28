"use client";

import { useState } from "react";
import Image from "next/image";
import { AlertTriangle, CheckCircle, Trash2, Eye } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { petPhotos } from "@/lib/data/common";

export default function AdminLostFoundPage() {
    const [reports, setReports] = useState([
        { id: "LF-01", type: "LOST", name: "Milo (Golden Retriever)", reporter: "Lochana", contact: "+94 77 123 4567", status: "Active", date: "Today" },
        { id: "LF-02", type: "FOUND", name: "Young Tabby Cat", reporter: "Dehiwala Vet Care", contact: "+94 11 276 5432", status: "Active", date: "Yesterday" },
        { id: "LF-03", type: "LOST", name: "Coco (Pomeranian)", reporter: "Dilshan", contact: "+94 71 987 6543", status: "Resolved", date: "3 Days ago" },
    ]);

    const updateStatus = (id: string, status: string) => {
        setReports(reports.map((r) => (r.id === id ? { ...r, status } : r)));
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
                    Lost & Found Community Moderation
                </h2>
                <p className="text-muted text-sm mt-1">
                    Verify and audit community missing animal alerts, prevent false alarms, and mark found reunions.
                </p>
            </div>

            <div className="space-y-4">
                {reports.map((r) => (
                    <div key={r.id} className="bg-white rounded-3xl p-6 border border-line shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <Pill color={r.type === "LOST" ? "red" : "green"} size="sm">{r.type}</Pill>
                                <Badge color={r.status === "Active" ? "warning" : "success"}>{r.status}</Badge>
                                <span className="text-xs text-muted font-mono">{r.id}</span>
                            </div>
                            <h4 className="font-heading font-bold text-oxford text-base">{r.name}</h4>
                            <p className="text-xs text-muted mt-0.5">
                                Reporter: {r.reporter} ({r.contact}) • {r.date}
                            </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {r.status === "Active" ? (
                                <Button variant="primary" size="sm" onClick={() => updateStatus(r.id, "Reunited / Resolved")}>
                                    Mark Reunited
                                </Button>
                            ) : (
                                <span className="text-xs text-emerald-600 font-bold">Closed Case</span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
