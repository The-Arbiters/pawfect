"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Scissors,
  Calendar,
  Clock,
  CheckCircle,
  Search,
  Sparkles,
  AlertCircle,
  Phone,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { initialPets } from "@/lib/data/pets";

interface GroomingBooking {
  id: string;
  petName: string;
  species: string;
  breed: string;
  ownerName: string;
  ownerPhone: string;
  service: string;
  time: string;
  date: string;
  status: "Scheduled" | "In Bath & Styling" | "Ready for Pickup" | "Completed";
  notes: string;
  image: string;
  price: number;
}

const initialGroomings: GroomingBooking[] = [
  {
    id: "GRM-101",
    petName: "Coco",
    species: "Dog",
    breed: "Pomeranian",
    ownerName: "Dilshan Silva",
    ownerPhone: "+94 77 987 6543",
    service: "Full Spa & Teddy Bear Scissor Cut",
    time: "10:00 AM",
    date: "Today",
    status: "In Bath & Styling",
    notes: "Nervous around high-velocity blow dryers. Fear-free gentle handling requested.",
    image: initialPets[1].image,
    price: 6500,
  },
  {
    id: "GRM-102",
    petName: "Milo",
    species: "Dog",
    breed: "Golden Retriever",
    ownerName: "Lochana Perera",
    ownerPhone: "+94 77 123 4567",
    service: "De-Shedding Bath & Nail Grinding",
    time: "01:30 PM",
    date: "Today",
    status: "Scheduled",
    notes: "Sensitive skin. Use hypoallergenic oatmeal shampoo.",
    image: initialPets[0].image,
    price: 8500,
  },
  {
    id: "GRM-103",
    petName: "Bean",
    species: "Cat",
    breed: "Domestic Shorthair",
    ownerName: "Amaya Bandara",
    ownerPhone: "+94 71 456 7890",
    service: "Feline Waterless Bath & Brush",
    time: "03:30 PM",
    date: "Today",
    status: "Scheduled",
    notes: "Indoor cat. Calm handling in quiet cat room.",
    image: initialPets[2].image,
    price: 4500,
  },
];

export default function GroomerAppointmentsPage() {
  const [bookings, setBookings] = useState<GroomingBooking[]>(initialGroomings);
  const [filter, setFilter] = useState("All");

  const updateStatus = (id: string, status: GroomingBooking["status"]) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
  };

  const filtered = bookings.filter((b) => filter === "All" || b.status === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Grooming Salon Appointments & Session Queue
          </h2>
          <p className="text-muted text-sm mt-1">
            Nethu Grooming Studio · Certified Fear-Free Professional Pet Groomer
          </p>
        </div>

        <Link href="/portal/groomer/professional-profile">
          <Button variant="outline" size="sm">
            View Studio Profile
          </Button>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-line flex items-center gap-2 overflow-x-auto shadow-sm">
        {["All", "In Bath & Styling", "Scheduled", "Ready for Pickup", "Completed"].map((st) => (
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

      {/* Queue Cards */}
      <div className="space-y-4">
        {filtered.map((b) => (
          <div
            key={b.id}
            className="bg-white rounded-3xl p-6 border border-line shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="flex items-start gap-4">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-line">
                <Image src={b.image} alt={b.petName} fill className="object-cover" />
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-heading font-black text-oxford text-xl">{b.petName}</h3>
                  <Badge color="oxford" variant="outline">{b.breed}</Badge>
                  <Pill
                    color={
                      b.status === "In Bath & Styling"
                        ? "sky"
                        : b.status === "Ready for Pickup"
                        ? "green"
                        : "yellow"
                    }
                    size="sm"
                  >
                    {b.status}
                  </Pill>
                </div>

                <p className="text-sm font-bold text-deep-sky">{b.service}</p>

                <p className="text-xs text-muted mt-1">
                  Client: <strong className="text-oxford">{b.ownerName}</strong> ({b.ownerPhone})
                </p>

                <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200 mt-2">
                  🐾 <strong>Handling notes:</strong> {b.notes}
                </p>

                <div className="flex items-center gap-4 mt-3 text-xs text-muted">
                  <span className="flex items-center gap-1 font-semibold text-oxford">
                    <Clock size={13} className="text-deep-sky" /> {b.time} ({b.date})
                  </span>
                  <span>•</span>
                  <span className="font-bold text-oxford">LKR {b.price.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
              {b.status === "Scheduled" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateStatus(b.id, "In Bath & Styling")}
                >
                  Start Session
                </Button>
              )}
              {b.status === "In Bath & Styling" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateStatus(b.id, "Ready for Pickup")}
                >
                  Ready for Pickup
                </Button>
              )}
              {b.status === "Ready for Pickup" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateStatus(b.id, "Completed")}
                >
                  Handover & Complete
                </Button>
              )}
              <a href={`tel:${b.ownerPhone}`}>
                <Button variant="outline" size="sm" leftIcon={<Phone size={14} />}>
                  Call Client
                </Button>
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
