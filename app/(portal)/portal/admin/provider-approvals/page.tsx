"use client";

import { useState } from "react";
import Image from "next/image";
import {
    ShieldCheck,
    CheckCircle,
    XCircle,
    FileText,
    AlertCircle,
    Search,
    ExternalLink,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { petPhotos } from "@/lib/data/common";

interface ProviderApplication {
    id: string;
    name: string;
    role: "Veterinary Surgeon" | "Pet Groomer" | "Pet Sitter" | "Pet Trainer";
    clinicName: string;
    regNumber: string;
    degreeDoc: string;
    submitted: string;
    status: "Pending Review" | "Approved" | "Rejected";
}

const initialApps: ProviderApplication[] = [
    {
        id: "APP-01",
        name: "Dr. Sanduni Wickramasinghe",
        role: "Veterinary Surgeon",
        clinicName: "Colombo Pet Care Centre",
        regNumber: "SLVA-2019-9481",
        degreeDoc: "BVSc (Peradeniya) + SLVA Good Standing Certificate",
        submitted: "25 June 2025",
        status: "Pending Review",
    },
    {
        id: "APP-02",
        name: "Nethu Grooming Studio",
        role: "Pet Groomer",
        clinicName: "Nethu Grooming Pvt Ltd",
        regNumber: "PV-881204",
        degreeDoc: "Fear-Free Pet Handling Certificate + BR Certificate",
        submitted: "24 June 2025",
        status: "Approved",
    },
    {
        id: "APP-03",
        name: "Rohan Bandara",
        role: "Pet Trainer",
        clinicName: "Positive Paws Academy",
        regNumber: "TRAIN-LK-309",
        degreeDoc: "Canine Behavior Specialist Accreditation",
        submitted: "23 June 2025",
        status: "Pending Review",
    },
];

export default function AdminProviderApprovalsPage() {
    const [applications, setApplications] = useState<ProviderApplication[]>(initialApps);
    const [selectedApp, setSelectedApp] = useState<ProviderApplication | null>(null);

    const handleDecision = (id: string, status: "Approved" | "Rejected") => {
        setApplications(applications.map((a) => (a.id === id ? { ...a, status } : a)));
        setSelectedApp(null);
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
                    Service Provider Credential Verification
                </h2>
                <p className="text-muted text-sm mt-1">
                    Review educational degrees, professional body licenses, and police background verifications.
                </p>
            </div>

            <div className="space-y-4">
                {applications.map((app) => (
                    <div
                        key={app.id}
                        className="bg-white rounded-3xl p-6 border border-line shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
                    >
                        <div>
                            <div className="flex items-center gap-2 mb-1.5">
                                <span className="font-mono text-xs text-muted">{app.id}</span>
                                <span>•</span>
                                <span className="text-xs text-muted">{app.submitted}</span>
                                <Pill
                                    color={
                                        app.status === "Approved"
                                            ? "green"
                                            : app.status === "Pending Review"
                                                ? "yellow"
                                                : "red"
                                    }
                                    size="sm"
                                >
                                    {app.status}
                                </Pill>
                            </div>

                            <h4 className="font-heading font-bold text-oxford text-lg">{app.name}</h4>
                            <p className="text-sm font-semibold text-deep-sky">{app.role} · {app.clinicName}</p>

                            <p className="text-xs text-oxford/70 bg-soft-white p-2.5 rounded-xl border border-line mt-2">
                                📄 <strong>Submitted Verification Dossier:</strong> {app.degreeDoc} (Reg: {app.regNumber})
                            </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
                            {app.status === "Pending Review" ? (
                                <>
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => handleDecision(app.id, "Approved")}
                                    >
                                        Grant Verification
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-red-600 hover:bg-red-50"
                                        onClick={() => handleDecision(app.id, "Rejected")}
                                    >
                                        Reject
                                    </Button>
                                </>
                            ) : (
                                <span className="text-xs font-bold text-oxford">Audit Complete</span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
