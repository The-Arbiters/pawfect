"use client";

import { useState } from "react";
import Link from "next/link";
import {
    Users,
    ShieldCheck,
    Package,
    TrendingUp,
    UserCheck,
    Store,
    FileCheck,
    AlertTriangle,
    ChevronRight,
    ShieldAlert,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";

const metrics = [
    { label: "Active Platform Users", value: "12,840", change: "+8.4%", icon: Users, color: "text-oxford bg-oxford/10" },
    { label: "Pending Provider Applications", value: "24", change: "Action required", icon: UserCheck, color: "text-amber-600 bg-amber-50" },
    { label: "Product Approvals In Queue", value: "16", change: "4 new today", icon: Package, color: "text-deep-sky bg-deep-sky/10" },
    { label: "Platform Health & Uptime", value: "99.98%", change: "Healthy (AWS Serverless)", icon: ShieldCheck, color: "text-emerald-600 bg-emerald-50" },
];

const pendingProviders = [
    { id: "PV-101", name: "Dr. Sanduni Wickramasinghe", type: "Veterinary Surgeon", submitted: "Today, 09:20 AM", doc: "BVSc Degree + SLVA License" },
    { id: "PV-102", name: "PawShine Luxury Grooming", type: "Grooming Salon", submitted: "Today, 11:45 AM", doc: "Business Registration + Cert" },
    { id: "PV-103", name: "Rohan Bandara", type: "Canine Trainer", submitted: "Yesterday", doc: "Behavior Coach Certification" },
];

export default function AdminOverviewPage() {
    return (
        <div className="space-y-8">
            {/* Header */}
            <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cream text-oxford text-xs font-bold mb-2 border border-line">
                    <ShieldAlert size={14} className="text-oxford" />
                    Administrative Master Control & Governance
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
                    Pawfect Platform Overview
                </h2>
                <p className="text-muted text-sm mt-1">
                    System-wide oversight, provider credential vetting, multi-tenant moderation, and audit compliance.
                </p>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {metrics.map((m) => (
                    <div key={m.label} className="bg-white p-5 rounded-3xl border border-line shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${m.color}`}>
                                <m.icon size={20} />
                            </div>
                            <span className="text-xs font-bold text-muted">{m.change}</span>
                        </div>
                        <p className="text-3xl font-black text-oxford font-heading">{m.value}</p>
                        <p className="text-xs text-muted mt-1 font-medium">{m.label}</p>
                    </div>
                ))}
            </div>

            {/* Main Grid: Pending Approvals & Quick Governance Shortcuts */}
            <div className="grid lg:grid-cols-3 gap-6">
                {/* Left Column: Pending Provider Verifications */}
                <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-line shadow-sm space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-line">
                        <div>
                            <h3 className="font-heading font-bold text-oxford text-lg">
                                Provider Verification Applications ({pendingProviders.length})
                            </h3>
                            <p className="text-xs text-muted">Mandatory verification before appearing in search directory</p>
                        </div>
                        <Link href="/portal/admin/provider-approvals">
                            <Button variant="ghost" size="xs">
                                View All Queue <ChevronRight size={14} />
                            </Button>
                        </Link>
                    </div>

                    <div className="space-y-3">
                        {pendingProviders.map((p) => (
                            <div key={p.id} className="p-4 rounded-2xl bg-soft-white border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-heading font-bold text-oxford text-sm">{p.name}</h4>
                                        <Pill color="sky" size="sm">{p.type}</Pill>
                                    </div>
                                    <p className="text-xs text-muted mt-0.5">
                                        Docs: <strong className="text-oxford">{p.doc}</strong> • Received: {p.submitted}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Link href="/portal/admin/provider-approvals">
                                        <Button variant="primary" size="xs">
                                            Review Credentials
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Column: Governance Shortcuts */}
                <div className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-4">
                    <h3 className="font-heading font-bold text-oxford text-lg border-b border-line pb-3">
                        Administration Tools
                    </h3>

                    <div className="space-y-2">
                        {[
                            { label: "Provider Approvals", href: "/portal/admin/provider-approvals", desc: "Vet licenses & groomer studios" },
                            { label: "Merchant Approvals", href: "/portal/admin/merchant-approvals", desc: "Vendor store verifications" },
                            { label: "Product Approvals", href: "/portal/admin/product-approvals", desc: "16 items pending safety check" },
                            { label: "User Access & Roles", href: "/portal/admin/users", desc: "Cognito RBAC user permissions" },
                            { label: "Lost & Found Moderation", href: "/portal/admin/lost-found", desc: "Audit missing companion reports" },
                            { label: "Review Governance", href: "/portal/admin/reviews", desc: "Tamper-proof audit logs" },
                        ].map((tool) => (
                            <Link
                                key={tool.label}
                                href={tool.href}
                                className="p-3 rounded-2xl bg-soft-white hover:bg-cream/40 border border-line flex items-center justify-between transition-colors block"
                            >
                                <div>
                                    <p className="text-xs font-bold text-oxford">{tool.label}</p>
                                    <p className="text-[11px] text-muted">{tool.desc}</p>
                                </div>
                                <ChevronRight size={14} className="text-muted" />
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
