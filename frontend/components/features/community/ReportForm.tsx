"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { errorMessage } from "@/lib/api/client";
import { submitReport, type LostFoundReport, type NewReport } from "@/lib/api/community";

const EMPTY: NewReport = { type: "LOST", petName: "", location: "", contact: "", description: "" };
const INPUT =
  "w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky";
const LABEL = "text-xs font-bold text-oxford block mb-1.5";

interface ReportFormProps {
  onSubmitted: (report: LostFoundReport) => void;
  onCancel: () => void;
}

export default function ReportForm({ onSubmitted, onCancel }: ReportFormProps) {
  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setField =
    (field: keyof NewReport) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      onSubmitted(await submitReport(form, photo));
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-3">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {(["LOST", "FOUND"] as const).map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={form.type === type}
            onClick={() => setForm({ ...form, type })}
            className={`py-3 rounded-2xl text-sm font-bold border transition-all ${
              form.type !== type
                ? "border-line text-muted hover:bg-soft-white"
                : type === "LOST"
                  ? "bg-red-50 text-red-600 border-red-500"
                  : "bg-emerald-50 text-emerald-700 border-emerald-500"
            }`}
          >
            {type === "LOST" ? "I lost my pet" : "I found a pet"}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="report-name" className={LABEL}>Pet name or breed *</label>
        <input
          id="report-name"
          required
          maxLength={120}
          placeholder="e.g. Milo (Golden Retriever)"
          value={form.petName}
          onChange={setField("petName")}
          className={INPUT}
        />
      </div>
      <div>
        <label htmlFor="report-location" className={LABEL}>Last seen or found at *</label>
        <input
          id="report-location"
          required
          maxLength={200}
          placeholder="e.g. Near Nawala Wetland Park, Rajagiriya"
          value={form.location}
          onChange={setField("location")}
          className={INPUT}
        />
      </div>
      <div>
        <label htmlFor="report-contact" className={LABEL}>
          Phone number * (shown publicly once published)
        </label>
        <input
          id="report-contact"
          type="tel"
          required
          placeholder="e.g. +94 77 000 0000"
          value={form.contact}
          onChange={setField("contact")}
          className={INPUT}
        />
      </div>
      <div>
        <label htmlFor="report-details" className={LABEL}>Details</label>
        <textarea
          id="report-details"
          rows={3}
          maxLength={1000}
          placeholder="Collar colour, microchip, temperament, medical needs..."
          value={form.description}
          onChange={setField("description")}
          className={INPUT}
        />
      </div>
      <div>
        <label htmlFor="report-photo" className={LABEL}>Photo (JPEG, PNG or WebP, up to 5 MB)</label>
        <input
          id="report-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          className="text-sm text-oxford"
        />
      </div>
      <div className="pt-2 flex justify-end gap-3">
        <Button variant="ghost" size="sm" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" type="submit" loading={submitting}>
          Send for review
        </Button>
      </div>
    </form>
  );
}
