"use client";

import { useState } from "react";
import Image from "next/image";
import { ShieldCheck, Clock, AlertTriangle, Plus, FileCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { products } from "@/lib/data/products";

export default function MerchantProductApprovalsPage() {
  const approvals = [
    {
      id: "AP-101",
      name: "Organic Ceylon Moringa Pet Powder",
      category: "Wellness Supplement",
      submitted: "24 June 2025",
      status: "Under Review",
      reviewerNotes: "Veterinary clinical board review in progress (heavy metal certification check).",
      price: 2800,
    },
    {
      id: "AP-102",
      name: "Orthopedic Memory Foam Pet Mattress (Large)",
      category: "Comfort",
      submitted: "21 June 2025",
      status: "Approved",
      reviewerNotes: "Meets hypoallergenic textile and joint support criteria.",
      price: 18500,
    },
    {
      id: "AP-103",
      name: "Dehydrated Beef Liver Jerky Bites",
      category: "Treats",
      submitted: "15 June 2025",
      status: "Approved",
      reviewerNotes: "Free from sodium nitrates and synthetic preservatives.",
      price: 3800,
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Product Clinical Verification & Approvals
        </h2>
        <p className="text-muted text-sm mt-1">
          Every marketplace item undergoes mandatory veterinary board safety checks before public listing.
        </p>
      </div>

      <div className="bg-cream/60 border border-cream rounded-3xl p-5 flex items-start gap-4">
        <ShieldCheck className="w-6 h-6 text-oxford shrink-0 mt-0.5" />
        <div className="text-xs text-oxford leading-relaxed">
          <strong>Pawfect Quality Assurance Standard:</strong> Consumable treats, pharmaceuticals, and supplements require manufacturer lab reports and ingredient disclosures. Approvals are typically completed within 48 hours.
        </div>
      </div>

      <div className="space-y-4">
        {approvals.map((item) => (
          <div key={item.id} className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-heading font-bold text-oxford text-base">{item.name}</h4>
                  <Pill
                    color={
                      item.status === "Approved"
                        ? "green"
                        : item.status === "Under Review"
                        ? "yellow"
                        : "red"
                    }
                    size="sm"
                  >
                    {item.status}
                  </Pill>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Submission ID: {item.id} • Category: {item.category} • Submitted: {item.submitted}
                </p>
              </div>

              <span className="font-black text-oxford text-base">LKR {item.price.toLocaleString()}</span>
            </div>

            <div className="p-3 rounded-2xl bg-soft-white border border-line text-xs text-muted">
              <strong>Clinical Feedback:</strong> {item.reviewerNotes}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
