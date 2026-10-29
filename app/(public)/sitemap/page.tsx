"use client";

import Link from "next/link";
import {
    Compass,
    ArrowRight,
    Shield,
    Stethoscope,
    Scissors,
    Home,
    Trophy,
    Store,
    Layers,
    CheckCircle2,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { portalMap, Role } from "@/lib/data/common";

const publicSections = [
    {
        title: "Public Website",
        pages: [
            { name: "Home Landing Page", href: "/" },
            { name: "Care & Provider Directory", href: "/services" },
            { name: "Pet Supply Marketplace", href: "/marketplace" },
            { name: "Education & Health Guides", href: "/education" },
            { name: "News, Events & Lost & Found", href: "/news-events" },
        ],
    },
    {
        title: "Authentication & RBAC",
        pages: [
            { name: "Unified User Login", href: "/login" },
            { name: "Pet Parent Registration", href: "/signup?role=parent" },
            { name: "Professional Provider Onboarding", href: "/signup?role=provider" },
            { name: "Merchant Seller Registration", href: "/signup?role=merchant" },
        ],
    },
];

const sharedWorkflows = [
    {
        step: "1",
        title: "Discover → Verify → Book",
        desc: "Pet owners search vetted local clinics or trainers with real-time slot locking, no double-booking, and instant digital confirmations.",
    },
    {
        step: "2",
        title: "Consultation → Digital Rx → Vault",
        desc: "Veterinarians conduct consultations, issue cryptographically signed prescriptions, and push records into the owner's tamper-proof health vault.",
    },
    {
        step: "3",
        title: "Supply Chain → Board Approval → Fulfill",
        desc: "Merchants submit ethical products, clinical administrators verify lab certificates, and buyers receive tracked deliveries in Sri Lanka.",
    },
    {
        step: "4",
        title: "Community Alert → Moderate → Reunite",
        desc: "Lost pet alerts are submitted with collar identification, moderated by platform admins, and circulated across the neighborhood board.",
    },
    {
        step: "5",
        title: "Service Completion → Immutable Review",
        desc: "Only confirmed, fulfilled appointments can submit reviews, preventing fake ratings and building accountable provider reputation.",
    },
];

const roleIcons: Record<Role, any> = {
    "Pet parent": Home,
    Veterinarian: Stethoscope,
    Groomer: Scissors,
    Sitter: Compass,
    Trainer: Trophy,
    Merchant: Store,
    Administrator: Shield,
};

export default function SitemapPage() {
    const roles = Object.keys(portalMap) as Role[];

    return (
        <div className="min-h-screen bg-soft-white py-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                {/* Hero */}
                <div className="text-center max-w-3xl mx-auto">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cream text-oxford text-xs font-bold mb-4 border border-line">
                        <Compass size={14} className="text-deep-sky" />
                        Pawfect End-to-End Architectural Blueprint
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-black font-heading text-oxford tracking-tight mb-4">
                        One platform. <span className="text-deep-sky">Every pet journey.</span>
                    </h1>
                    <p className="text-muted text-base sm:text-lg leading-relaxed">
                        A comprehensive overview of public discovery, role-based multi-tenant workspaces, and connected clinical workflows.
                    </p>
                </div>

                {/* Public & Auth Groups */}
                <div>
                    <h2 className="text-2xl font-bold font-heading text-oxford mb-6">
                        Public Website & Authentication Pathways
                    </h2>
                    <div className="grid sm:grid-cols-2 gap-6">
                        {publicSections.map((sec) => (
                            <div key={sec.title} className="bg-white p-6 sm:p-8 rounded-3xl border border-line shadow-sm">
                                <h3 className="font-heading font-black text-oxford text-xl mb-4">{sec.title}</h3>
                                <div className="space-y-2.5">
                                    {sec.pages.map((p) => (
                                        <Link
                                            key={p.name}
                                            href={p.href}
                                            className="flex items-center justify-between p-3 rounded-2xl bg-soft-white hover:bg-cream/40 border border-line text-sm font-semibold text-oxford transition-colors group"
                                        >
                                            <span>{p.name}</span>
                                            <ArrowRight size={14} className="text-muted group-hover:text-deep-sky transition-colors" />
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* 7 Role Portals Overview */}
                <div>
                    <h2 className="text-2xl font-bold font-heading text-oxford mb-6">
                        Role-Based Multi-Tenant Portals (7 Distinct Workspaces)
                    </h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {roles.map((role) => {
                            const IconComp = roleIcons[role] || Layers;
                            const items = portalMap[role];
                            return (
                                <div
                                    key={role}
                                    className="bg-white p-6 rounded-3xl border border-line shadow-sm flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="w-10 h-10 rounded-2xl bg-oxford text-white flex items-center justify-center mb-3">
                                            <IconComp size={20} />
                                        </div>
                                        <h3 className="font-heading font-bold text-oxford text-lg">{role}</h3>
                                        <p className="text-xs text-muted mb-4 font-medium">{items.length} Modules</p>

                                        <div className="space-y-1.5">
                                            {items.map((it) => (
                                                <Link
                                                    key={it.label}
                                                    href={it.href}
                                                    className="block text-xs font-semibold text-text hover:text-deep-sky truncate py-1"
                                                >
                                                    • {it.label}
                                                </Link>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="pt-4 mt-4 border-t border-line">
                                        <Link href={items[0]?.href || "/portal"}>
                                            <Button variant="outline" size="xs" fullWidth>
                                                Launch Workspace
                                            </Button>
                                        </Link>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Shared Workflows Architecture */}
                <div className="bg-white p-8 sm:p-10 rounded-3xl border border-line shadow-sm space-y-6">
                    <div>
                        <h2 className="text-2xl font-bold font-heading text-oxford">
                            Cross-Platform Shared Lifecycles
                        </h2>
                        <p className="text-muted text-sm mt-1">
                            End-to-end integration patterns as documented in the technical interim report.
                        </p>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {sharedWorkflows.map((wf) => (
                            <div
                                key={wf.step}
                                className="bg-soft-white p-5 rounded-2xl border border-line flex flex-col justify-between"
                            >
                                <div>
                                    <span className="w-7 h-7 rounded-xl bg-oxford text-white text-xs font-black flex items-center justify-center mb-3">
                                        {wf.step}
                                    </span>
                                    <h4 className="font-heading font-bold text-oxford text-sm mb-2">{wf.title}</h4>
                                    <p className="text-xs text-muted leading-relaxed">{wf.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
