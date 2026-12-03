"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Trophy,
  Calendar,
  Clock,
  Target,
  CheckCircle,
  Phone,
  User,
  Plus,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { initialPets } from "@/lib/data/pets";

interface TrainingSession {
  id: string;
  petName: string;
  species: string;
  breed: string;
  ownerName: string;
  ownerPhone: string;
  program: string;
  sessionNumber: string;
  time: string;
  date: string;
  status: "Scheduled" | "In Session" | "Completed";
  focalGoal: string;
  image: string;
}

const initialSessions: TrainingSession[] = [
  {
    id: "TRN-201",
    petName: "Milo",
    species: "Dog",
    breed: "Golden Retriever",
    ownerName: "Lochana Perera",
    ownerPhone: "+94 77 123 4567",
    program: "Urban Loose-Leash Mastery (4-Week)",
    sessionNumber: "Session 2 of 4",
    time: "08:30 AM",
    date: "Saturday",
    status: "Scheduled",
    focalGoal: "Heel command under outdoor pedestrian distractions.",
    image: initialPets[0].image,
  },
  {
    id: "TRN-202",
    petName: "Coco",
    species: "Dog",
    breed: "Pomeranian",
    ownerName: "Dilshan Silva",
    ownerPhone: "+94 77 987 6543",
    program: "Puppy Foundations & Calm Greetings",
    sessionNumber: "Session 1 of 3",
    time: "10:30 AM",
    date: "Saturday",
    status: "Scheduled",
    focalGoal: "Preventing jumping on family visitors & impulse control.",
    image: initialPets[1].image,
  },
];

export default function TrainerBookingsPage() {
  const [sessions, setSessions] = useState<TrainingSession[]>(initialSessions);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Canine Behavior & Training Sessions
          </h2>
          <p className="text-muted text-sm mt-1">
            Kasun Dog Training · Positive Reinforcement Certified Specialist
          </p>
        </div>

        <Link href="/portal/trainer/programs">
          <Button variant="primary" size="sm" leftIcon={<Trophy size={16} />}>
            Manage Training Programs
          </Button>
        </Link>
      </div>

      {/* Sessions list */}
      <div className="space-y-4">
        {sessions.map((s) => (
          <div
            key={s.id}
            className="bg-white rounded-3xl p-6 border border-line shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="flex items-start gap-4">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-line">
                <Image src={s.image} alt={s.petName} fill className="object-cover" />
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-heading font-black text-oxford text-xl">{s.petName}</h3>
                  <Badge color="oxford" variant="outline">{s.breed}</Badge>
                  <Pill color="sky" size="sm">{s.sessionNumber}</Pill>
                </div>

                <p className="text-sm font-bold text-deep-sky">{s.program}</p>
                <p className="text-xs text-muted mt-0.5">
                  Client: <strong className="text-oxford">{s.ownerName}</strong> ({s.ownerPhone})
                </p>

                <p className="text-xs text-oxford/80 bg-soft-white p-2.5 rounded-xl border border-line mt-2">
                  🎯 <strong>Target Skill:</strong> {s.focalGoal}
                </p>

                <div className="flex items-center gap-2 mt-3 text-xs font-semibold text-oxford">
                  <Clock size={13} className="text-deep-sky" /> {s.time} ({s.date})
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
              <a href={`tel:${s.ownerPhone}`}>
                <Button variant="outline" size="sm" leftIcon={<Phone size={14} />}>
                  Contact Owner
                </Button>
              </a>
              <Button
                variant="primary"
                size="sm"
                onClick={() => alert(`Marked session progress for ${s.petName}!`)}
              >
                Log Progress
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
