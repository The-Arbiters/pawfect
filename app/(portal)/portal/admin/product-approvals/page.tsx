"use client";

import { useState } from "react";
import Image from "next/image";
import { Package, CheckCircle, XCircle, ShieldCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { products } from "@/lib/data/products";

export default function AdminProductApprovalsPage() {
  const [items, setItems] = useState([
    { id: "P-01", name: "Herbal Flea & Tick Repellent Collar", seller: "Ceylon Pet Essentials", category: "Wellness", price: 3400, status: "Pending" },
    { id: "P-02", name: "Glucosamine Joint Support Bites (60ct)", seller: "PurePaws LK", category: "Wellness Supplement", price: 5800, status: "Pending" },
    { id: "P-03", name: "Dental Enzymatic Toothpaste & Finger Brush", seller: "Dr. Raneth Clinic Pharmacy", category: "Dental", price: 2900, status: "Approved" },
  ]);

  const updateDecision = (id: string, status: string) => {
    setItems(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Product Safety & Clinical Moderation
        </h2>
        <p className="text-muted text-sm mt-1">
          Review pharmaceutical products, supplements, and supplies before granting the verified badge.
        </p>
      </div>

      <div className="space-y-4">
        {items.map((item) => (
          <div key={item.id} className="bg-white rounded-3xl p-6 border border-line shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-xs text-muted">{item.id}</span>
                <Pill color={item.status === "Approved" ? "green" : "yellow"} size="sm">
                  {item.status}
                </Pill>
              </div>

              <h4 className="font-heading font-bold text-oxford text-base">{item.name}</h4>
              <p className="text-xs text-muted mt-0.5">
                Vendor: <strong>{item.seller}</strong> • Category: {item.category}
              </p>
              <span className="font-black text-oxford text-sm mt-2 block">
                LKR {item.price.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {item.status === "Pending" ? (
                <>
                  <Button variant="primary" size="sm" onClick={() => updateDecision(item.id, "Approved")}>
                    Approve Listing
                  </Button>
                  <Button variant="ghost" size="sm" className="text-red-500" onClick={() => updateDecision(item.id, "Flagged")}>
                    Flag Safety
                  </Button>
                </>
              ) : (
                <span className="text-xs font-bold text-emerald-600">Active in Marketplace</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
