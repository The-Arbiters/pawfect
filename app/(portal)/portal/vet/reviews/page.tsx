"use client";

import { useState } from "react";
import { Star, ShieldCheck, MessageSquare, ThumbsUp, CheckCircle, Reply } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";

interface ReviewItem {
  id: string;
  clientName: string;
  petName: string;
  rating: number;
  date: string;
  service: string;
  comment: string;
  reply?: string;
}

const initialReviews: ReviewItem[] = [
  {
    id: "r1",
    clientName: "Lochana Perera",
    petName: "Milo (Golden Retriever)",
    rating: 5,
    date: "12 May 2025",
    service: "Wellness Checkup & Dermatology",
    comment:
      "Dr. Raneth was exceptionally gentle and calm with Milo's skin allergy. Clear treatment plan and explained the prescribed dosage thoroughly. Highly recommended!",
    reply: "Thank you Lochana! Glad Milo is feeling more comfortable. Don't hesitate to check in if symptoms flare up.",
  },
  {
    id: "r2",
    clientName: "Dilshan Silva",
    petName: "Coco (Pomeranian)",
    rating: 5,
    date: "3 April 2025",
    service: "Vaccination Appointment",
    comment:
      "Very fast and completely fear-free vaccination visit. No long waiting time at the clinic and the digital certificate synced to my app immediately.",
  },
  {
    id: "r3",
    clientName: "Amaya Bandara",
    petName: "Bean (Tabby Cat)",
    rating: 4,
    date: "18 Feb 2025",
    service: "Dental Scaling Consultation",
    comment:
      "Professional diagnosis and great advice on feline dental hygiene. Friendly clinic staff.",
  },
];

export default function VetReviewsPage() {
  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [replyText, setReplyText] = useState("");
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);

  const handleSendReply = (id: string) => {
    if (!replyText.trim()) return;
    setReviews(
      reviews.map((r) => (r.id === id ? { ...r, reply: replyText.trim() } : r))
    );
    setActiveReplyId(null);
    setReplyText("");
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Verified Reviews & Reputation Ledger
        </h2>
        <p className="text-muted text-sm mt-1">
          Cryptographically authenticated, tamper-proof client reviews linked to completed appointment bookings.
        </p>
      </div>

      {/* Aggregate Score Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm grid sm:grid-cols-3 gap-6 items-center">
        <div className="text-center sm:text-left border-b sm:border-b-0 sm:border-r border-line pb-4 sm:pb-0 sm:pr-6">
          <div className="text-5xl font-black font-heading text-oxford leading-none">4.9</div>
          <div className="flex items-center justify-center sm:justify-start gap-1 my-2 text-amber-400">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} size={18} className="fill-amber-400 text-amber-400" />
            ))}
          </div>
          <p className="text-xs text-muted">Overall rating from 128 verified bookings</p>
        </div>

        <div className="sm:col-span-2 space-y-2 text-xs">
          {[
            { stars: "5 Stars", pct: "92%" },
            { stars: "4 Stars", pct: "6%" },
            { stars: "3 Stars", pct: "2%" },
            { stars: "2 Stars", pct: "0%" },
            { stars: "1 Star", pct: "0%" },
          ].map((row) => (
            <div key={row.stars} className="flex items-center gap-3">
              <span className="w-14 font-medium text-oxford">{row.stars}</span>
              <div className="flex-1 h-2 rounded-full bg-soft-white overflow-hidden border border-line">
                <div className="h-full bg-amber-400 rounded-full" style={{ width: row.pct }} />
              </div>
              <span className="w-8 text-right text-muted font-bold">{row.pct}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews.map((r) => (
          <div key={r.id} className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-heading font-bold text-oxford text-base">{r.clientName}</h4>
                  <Badge color="success">Verified Booking</Badge>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Patient: {r.petName} • Service: {r.service}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center text-amber-400">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-xs text-muted">• {r.date}</span>
              </div>
            </div>

            <p className="text-sm text-text leading-relaxed bg-soft-white/60 p-4 rounded-2xl border border-line">
              &ldquo;{r.comment}&rdquo;
            </p>

            {/* Provider Reply */}
            {r.reply ? (
              <div className="bg-cream/40 p-4 rounded-2xl border border-cream space-y-1 text-xs">
                <span className="font-bold text-oxford flex items-center gap-1.5">
                  <Reply size={13} className="text-deep-sky" /> Response from Dr. Raneth Perera:
                </span>
                <p className="text-text leading-relaxed">{r.reply}</p>
              </div>
            ) : activeReplyId === r.id ? (
              <div className="space-y-2 pt-2">
                <textarea
                  rows={2}
                  placeholder="Write a professional response to this client feedback..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full px-4 py-2 rounded-2xl border border-line text-xs text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="xs" onClick={() => setActiveReplyId(null)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="xs" onClick={() => handleSendReply(r.id)}>
                    Publish Response
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end pt-1">
                <Button
                  variant="ghost"
                  size="xs"
                  leftIcon={<Reply size={12} />}
                  onClick={() => setActiveReplyId(r.id)}
                >
                  Reply to Client
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
