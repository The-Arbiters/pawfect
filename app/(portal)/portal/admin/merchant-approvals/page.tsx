"use client";

import { useState } from "react";
import { Store, ShieldCheck, CheckCircle, XCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";

interface MerchantApp {
    id: string;
    businessName: string;
    brNumber: string;
    productCategories: string;
    submitted: string;
    status: "Pending" | "Approved" | "Rejected";
}

const initialMerchants: MerchantApp[] = [
    {
        id: "MAPP-10",
        businessName: "Ceylon Pet Essentials Pvt Ltd",
        brNumber: "PV-109482",
        productCategories: "Organic Treats, Orthopedic Beds",
        submitted: "24 June 2025",
        status: "Pending",
    },
    {
        id: "MAPP-09",
        businessName: "PurePaws Nutrition LK",
        brNumber: "PV-992143",
        productCategories: "Raw Food Diet, Vitamins",
        submitted: "21 June 2025",
        status: "Approved",
    },
];

export default function AdminMerchantApprovalsPage() {
    const [merchants, setMerchants] = useState<MerchantApp[]>(initialMerchants);

    const decide = (id: string, status: "Approved" | "Rejected") => {
        setMerchants(merchants.map((m) => (m.id === id ? { ...m, status } : m)));
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
                    Merchant Onboarding & Business Approvals
                </h2>
                <p className="text-muted text-sm mt-1">
                    Verify corporate registration (BR), ethical vendor declarations, and bank details.
                </p>
            </div>

            <div className="space-y-4">
                {merchants.map((m) => (
                    <div key={m.id} className="bg-white rounded-3xl p-6 border border-line shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="font-mono text-xs text-muted">{m.id}</span>
                                <Pill color={m.status === "Approved" ? "green" : "yellow"} size="sm">
                                    {m.status}
                                </Pill>
                            </div>

                            <h4 className="font-heading font-bold text-oxford text-lg">{m.businessName}</h4>
                            <p className="text-xs text-muted mt-0.5">
                                BR: <strong>{m.brNumber}</strong> • Categories: {m.productCategories}
                            </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {m.status === "Pending" ? (
                                <>
                                    <Button variant="primary" size="sm" onClick={() => decide(m.id, "Approved")}>
                                        Approve Store
                                    </Button>
                                    <Button variant="ghost" size="sm" className="text-red-500" onClick={() => decide(m.id, "Rejected")}>
                                        Reject
                                    </Button>
                                </>
                            ) : (
                                <span className="text-xs font-bold text-emerald-600">Onboarded & Live</span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
