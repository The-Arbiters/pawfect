"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  Search,
  User,
  FileText,
  Stethoscope,
  ChevronRight,
  Filter,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { initialPets } from "@/lib/data/pets";

interface VetAppointment {
  id: string;
  patientName: string;
  species: string;
  breed: string;
  ownerName: string;
  time: string;
  date: string;
  type: string;
  status: "Waiting" | "In Consultation" | "Completed" | "Cancelled";
  image: string;
  reason: string;
}

const initialQueue: VetAppointment[] = [
  {
    id: "v-01",
    patientName: "Milo",
    species: "Dog",
    breed: "Golden Retriever",
    ownerName: "Lochana Perera",
    time: "09:30 AM",
    date: "Today",
    type: "Wellness Checkup & Dermatology",
    status: "In Consultation",
    image: initialPets[0].image,
    reason: "Mild seasonal dermatitis and itching on paws.",
  },
  {
    id: "v-02",
    patientName: "Coco",
    species: "Dog",
    breed: "Pomeranian",
    ownerName: "Dilshan Silva",
    time: "11:00 AM",
    date: "Today",
    type: "Core Vaccination Booster",
    status: "Waiting",
    image: initialPets[1].image,
    reason: "Annual DHPPi vaccination booster due.",
  },
  {
    id: "v-03",
    patientName: "Bean",
    species: "Cat",
    breed: "Domestic Shorthair",
    ownerName: "Amaya Bandara",
    time: "02:30 PM",
    date: "Today",
    type: "Dental Health Review",
    status: "Waiting",
    image: initialPets[2].image,
    reason: "Routine oral check and tartar evaluation.",
  },
  {
    id: "v-04",
    patientName: "Rocky",
    species: "Dog",
    breed: "German Shepherd",
    ownerName: "Kavinda Fernando",
    time: "04:00 PM",
    date: "Tomorrow",
    type: "Post-Surgery Follow-up",
    status: "Waiting",
    image: initialPets[0].image,
    reason: "Suture check and wound healing verification.",
  },
];

export default function VetAppointmentsPage() {
  const [queue, setQueue] = useState<VetAppointment[]>(initialQueue);
  const [filter, setFilter] = useState<string>("All");
  const [search, setSearch] = useState("");

  const updateStatus = (id: string, status: VetAppointment["status"]) => {
    setQueue((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
  };

  const filteredQueue = queue.filter((a) => {
    const matchesFilter = filter === "All" || a.status === filter;
    const matchesSearch =
      a.patientName.toLowerCase().includes(search.toLowerCase()) ||
      a.ownerName.toLowerCase().includes(search.toLowerCase()) ||
      a.type.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Clinical Patient Queue & Appointments
          </h2>
          <p className="text-muted text-sm mt-1">
            Real-time consultation triage for Dr. Raneth Perera · Pawfect Veterinary Clinic
          </p>
        </div>

        <Link href="/portal/vet/prescriptions">
          <Button variant="primary" size="sm" leftIcon={<FileText size={16} />}>
            Issue Digital Prescription
          </Button>
        </Link>
      </div>

      {/* Filter bar */}
      <div className="bg-white p-4 rounded-2xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {["All", "In Consultation", "Waiting", "Completed"].map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                filter === st
                  ? "bg-oxford text-white shadow-sm"
                  : "text-muted hover:text-oxford hover:bg-soft-white"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-oxford/40" />
          <input
            type="text"
            placeholder="Search patient or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 rounded-xl border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>
      </div>

      {/* Patients Queue Cards */}
      <div className="space-y-4">
        {filteredQueue.map((apt) => (
          <div
            key={apt.id}
            className="bg-white rounded-3xl p-6 border border-line shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="flex items-start gap-4">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-line">
                <Image src={apt.image} alt={apt.patientName} fill className="object-cover" />
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-heading font-black text-oxford text-xl">{apt.patientName}</h3>
                  <Badge color="oxford" variant="outline">{apt.species}</Badge>
                  <Pill
                    color={
                      apt.status === "In Consultation"
                        ? "sky"
                        : apt.status === "Waiting"
                        ? "yellow"
                        : "green"
                    }
                    size="sm"
                  >
                    {apt.status}
                  </Pill>
                </div>

                <p className="text-xs text-muted">
                  {apt.breed} • Owner: <strong className="text-oxford">{apt.ownerName}</strong>
                </p>

                <p className="text-sm font-semibold text-oxford mt-2">
                  {apt.type}
                </p>

                <p className="text-xs text-muted mt-1 bg-soft-white p-2.5 rounded-xl border border-line">
                  {apt.reason}
                </p>

                <div className="flex items-center gap-4 mt-3 text-xs text-muted">
                  <span className="flex items-center gap-1 font-semibold text-oxford">
                    <Clock size={13} className="text-deep-sky" /> {apt.time} ({apt.date})
                  </span>
                </div>
              </div>
            </div>

            {/* Status Change Buttons */}
            <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
              {apt.status === "Waiting" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateStatus(apt.id, "In Consultation")}
                >
                  Start Consultation
                </Button>
              )}

              {apt.status === "In Consultation" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateStatus(apt.id, "Completed")}
                >
                  Mark Completed
                </Button>
              )}

              <Link href="/portal/vet/patient-records">
                <Button variant="outline" size="sm">
                  History
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
