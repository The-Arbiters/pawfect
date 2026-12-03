"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle,
  Phone,
  Home,
  MessageSquare,
  AlertCircle,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { initialPets } from "@/lib/data/pets";

interface SitterBooking {
  id: string;
  petName: string;
  species: string;
  breed: string;
  ownerName: string;
  ownerPhone: string;
  service: string;
  dates: string;
  status: "Confirmed" | "Ongoing" | "Completed";
  location: string;
  feedingSchedule: string;
  image: string;
}

const initialBookings: SitterBooking[] = [
  {
    id: "SIT-401",
    petName: "Milo",
    species: "Dog",
    breed: "Golden Retriever",
    ownerName: "Lochana Perera",
    ownerPhone: "+94 77 123 4567",
    service: "Overnight Home Sitting (2 Days)",
    dates: "28 June – 30 June 2025",
    status: "Confirmed",
    location: "Flower Road, Colombo 07",
    feedingSchedule: "Twice daily: 8:00 AM & 6:30 PM with kibble & steamed pumpkin.",
    image: initialPets[0].image,
  },
  {
    id: "SIT-402",
    petName: "Bean",
    species: "Cat",
    breed: "Domestic Shorthair",
    ownerName: "Amaya Bandara",
    ownerPhone: "+94 71 456 7890",
    service: "Daily Cat Drop-in Visit (1 hr)",
    dates: "Today at 04:00 PM",
    status: "Ongoing",
    location: "Rajagiriya, Colombo",
    feedingSchedule: "Clean litter box, fresh water fountain refill, wet food pouch at 4:30 PM.",
    image: initialPets[2].image,
  },
];

export default function SitterBookingsPage() {
  const [bookings, setBookings] = useState<SitterBooking[]>(initialBookings);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Pet Sitting & Boarding Schedule
          </h2>
          <p className="text-muted text-sm mt-1">
            Yasindu Bandara · Certified Professional Pet Sitter & Companion Caregiver
          </p>
        </div>

        <Link href="/portal/sitter/availability">
          <Button variant="outline" size="sm" leftIcon={<Calendar size={16} />}>
            Manage Sitting Availability
          </Button>
        </Link>
      </div>

      {/* Bookings List */}
      <div className="space-y-4">
        {bookings.map((b) => (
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
                  <Badge color="oxford" variant="outline">{b.species}</Badge>
                  <Pill color={b.status === "Ongoing" ? "sky" : "green"} size="sm">
                    {b.status}
                  </Pill>
                </div>

                <p className="text-sm font-bold text-deep-sky">{b.service}</p>
                <p className="text-xs text-muted mt-0.5">
                  Parent: <strong className="text-oxford">{b.ownerName}</strong> ({b.ownerPhone})
                </p>

                <div className="bg-soft-white p-3 rounded-2xl border border-line text-xs text-oxford/80 mt-2 space-y-1">
                  <p><strong>📍 Residence:</strong> {b.location}</p>
                  <p><strong>🥣 Care Protocol:</strong> {b.feedingSchedule}</p>
                </div>

                <div className="flex items-center gap-2 mt-3 text-xs font-semibold text-oxford">
                  <Calendar size={13} className="text-deep-sky" /> {b.dates}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
              <a href={`tel:${b.ownerPhone}`}>
                <Button variant="outline" size="sm" leftIcon={<Phone size={14} />}>
                  Call Owner
                </Button>
              </a>
              <Button
                variant="primary"
                size="sm"
                onClick={() => alert(`Photo & meal update dispatched to ${b.ownerName}!`)}
              >
                Send Care Log
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
