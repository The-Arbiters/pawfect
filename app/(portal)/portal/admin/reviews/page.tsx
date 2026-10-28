"use client";

import { useState } from "react";
import { Star, ShieldAlert, Flag, Check } from "lucide-react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";

export default function AdminReviewsPage() {
    const [reviews, setReviews] = useState([
        { id: "REV-101", provider: "Dr. Raneth Perera", author: "Lochana", rating: 5, flagged: false, text: "Excellent clinical care and clear instructions for Milo's skin allergy." },
        { id: "REV-102", provider: "Nethu Grooming", author: "Dilshan", rating: 5, flagged: false, text: "Fear-free grooming studio, very gentle handling." },
        { id: "REV-103", provider: "Kasun Dog Training", author: "Anonymous", rating: 1, flagged: true, text: "Flagged by automated moderation: abusive language in feedback." },
    ]);

    const dismissFlag = (id: string) => {
        setReviews(reviews.map((r) => (r.id === id ? { ...r, flagged: false } : r)));
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
                    Immutable Review Governance & Flagged Audits
                </h2>
                <p className="text-muted text-sm mt-1">
                    Reviews cannot be arbitrarily deleted by providers; administrators audit flagged complaints under strict terms.
                </p>
            </div>

            <div className="space-y-4">
                {reviews.map((r) => (
                    <div key={r.id} className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="font-heading font-bold text-oxford text-sm">{r.provider}</span>
                                <span className="text-xs text-muted">by {r.author}</span>
                                {r.flagged ? (
                                    <Badge color="danger">Flagged by Filter</Badge>
                                ) : (
                                    <Badge color="success">Verified Audit</Badge>
                                )}
                            </div>
                            <div className="flex items-center text-amber-400">
                                {Array.from({ length: r.rating }).map((_, i) => (
                                    <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
                                ))}
                            </div>
                        </div>

                        <p className="text-xs text-muted bg-soft-white p-3 rounded-2xl border border-line">
                            &ldquo;{r.text}&rdquo;
                        </p>

                        {r.flagged && (
                            <div className="pt-2 flex justify-end gap-2">
                                <Button variant="outline" size="xs" onClick={() => dismissFlag(r.id)}>
                                    Dismiss Flag (Keep Public)
                                </Button>
                                <Button variant="ghost" size="xs" className="text-red-500">
                                    Quarantine Entry
                                </Button>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
