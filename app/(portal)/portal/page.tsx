"use client";

import Link from "next/link";
import Image from "next/image";
import {
  PawPrint,
  Calendar,
  FileText,
  ShoppingBag,
  Plus,
  ArrowRight,
  Clock,
  Stethoscope,
  TrendingUp,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { pets } from "@/lib/data/pets";
import { appointments } from "@/lib/data/appointments";
import { formatCurrency, formatDate } from "@/lib/utils";

const metrics = [
  {
    label: "Pets Registered",
    value: 3,
    icon: PawPrint,
    color: "bg-oxford/10 text-oxford",
    iconBg: "bg-oxford",
    href: "/portal/my-pets",
  },
  {
    label: "Upcoming Appointments",
    value: 2,
    icon: Calendar,
    color: "bg-deep-sky/10 text-deep-sky",
    iconBg: "bg-deep-sky",
    href: "/portal/appointments",
  },
  {
    label: "Medical Records",
    value: 5,
    icon: FileText,
    color: "bg-emerald-100 text-emerald-700",
    iconBg: "bg-emerald-500",
    href: "/portal/medical-records",
  },
  {
    label: "Total Orders",
    value: 8,
    icon: ShoppingBag,
    color: "bg-amber-100 text-amber-700",
    iconBg: "bg-amber-500",
    href: "/portal/orders-payments",
  },
];

const quickActions = [
  {
    title: "Book Appointment",
    desc: "Schedule a vet visit, grooming or training session",
    icon: Calendar,
    href: "/portal/appointments",
    color: "from-oxford to-ink",
  },
  {
    title: "Add a Pet",
    desc: "Register a new furry family member",
    icon: PawPrint,
    href: "/portal/my-pets",
    color: "from-deep-sky to-[#0096cc]",
  },
  {
    title: "Shop Marketplace",
    desc: "Browse food, toys and accessories",
    icon: ShoppingBag,
    href: "/portal/orders-payments",
    color: "from-emerald-500 to-emerald-700",
  },
  {
    title: "AI Health Check",
    desc: "Check symptoms with our AI tool",
    icon: Stethoscope,
    href: "/portal/ai-symptom-checker",
    color: "from-purple-500 to-purple-700",
  },
];

function getStatusColor(status: string) {
  switch (status) {
    case "scheduled": return "sky";
    case "pending": return "yellow";
    case "completed": return "green";
    case "cancelled": return "red";
    default: return "gray";
  }
}

export default function PortalDashboard() {
  const upcoming = appointments.filter(
    (a) => a.status === "scheduled" || a.status === "pending"
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8">
      {/* Greeting */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading mb-1">
          Good morning, Raneth! 👋
        </h2>
        <p className="text-muted text-sm">
          Here&apos;s what&apos;s happening with your pets today.
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className="bg-white rounded-2xl p-5 shadow-sm border border-line hover:shadow-md transition-shadow group"
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`w-10 h-10 rounded-xl ${m.iconBg} flex items-center justify-center`}>
                <m.icon size={20} className="text-white" />
              </div>
              <TrendingUp size={14} className="text-muted group-hover:text-deep-sky transition-colors" />
            </div>
            <p className="text-3xl font-bold text-oxford font-heading">{m.value}</p>
            <p className="text-sm text-muted mt-1">{m.label}</p>
          </Link>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Upcoming Appointments */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-line overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-line">
            <h3 className="font-semibold text-oxford font-heading">Upcoming Appointments</h3>
            <Link href="/portal/appointments">
              <Button variant="ghost" size="xs" rightIcon={<ArrowRight size={14} />}>
                View all
              </Button>
            </Link>
          </div>
          <div className="divide-y divide-line">
            {upcoming.length === 0 ? (
              <div className="px-6 py-10 text-center text-muted text-sm">
                No upcoming appointments.
              </div>
            ) : (
              upcoming.map((apt) => (
                <div key={apt.id} className="px-6 py-4 flex items-center gap-4 hover:bg-soft-white transition-colors">
                  <div className="w-10 h-10 rounded-xl bg-deep-sky/10 flex items-center justify-center shrink-0">
                    <Calendar size={18} className="text-deep-sky" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-oxford text-sm truncate">{apt.providerName}</p>
                    <p className="text-xs text-muted">{apt.providerType} · {apt.petName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-medium text-oxford">{formatDate(apt.date)}</p>
                    <div className="flex items-center gap-1 justify-end mt-1">
                      <Clock size={11} className="text-muted" />
                      <p className="text-xs text-muted">{apt.time}</p>
                    </div>
                  </div>
                  <Pill color={getStatusColor(apt.status) as "sky" | "yellow" | "green" | "red" | "gray"} size="sm" dot>
                    {apt.status}
                  </Pill>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-2xl shadow-sm border border-line overflow-hidden">
          <div className="px-6 py-4 border-b border-line">
            <h3 className="font-semibold text-oxford font-heading">Quick Actions</h3>
          </div>
          <div className="p-4 space-y-3">
            {quickActions.map((action) => (
              <Link
                key={action.title}
                href={action.href}
                className={`flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r ${action.color} text-white hover:opacity-90 transition-opacity group`}
              >
                <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                  <action.icon size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold leading-tight">{action.title}</p>
                  <p className="text-xs text-white/75 leading-tight mt-0.5 truncate">{action.desc}</p>
                </div>
                <ArrowRight size={14} className="shrink-0 opacity-70 group-hover:opacity-100 transition-opacity" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* My Pets Preview */}
      <div className="bg-white rounded-2xl shadow-sm border border-line overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <h3 className="font-semibold text-oxford font-heading">My Pets</h3>
          <Link href="/portal/my-pets">
            <Button variant="ghost" size="xs" rightIcon={<ArrowRight size={14} />}>
              View all
            </Button>
          </Link>
        </div>
        <div className="p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pets.slice(0, 3).map((pet) => (
            <div key={pet.id} className="border border-line rounded-xl p-4 hover:border-deep-sky transition-colors group">
              <div className="flex items-center gap-3 mb-3">
                {pet.photo ? (
                  <div className="w-12 h-12 rounded-full overflow-hidden shrink-0">
                    <Image
                      src={pet.photo}
                      alt={pet.name}
                      width={48}
                      height={48}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-full bg-oxford/10 flex items-center justify-center shrink-0">
                    <PawPrint size={20} className="text-oxford" />
                  </div>
                )}
                <div>
                  <p className="font-semibold text-oxford">{pet.name}</p>
                  <p className="text-xs text-muted">{pet.breed}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge color="oxford" variant="outline">{pet.species}</Badge>
                <Badge color="sky" variant="outline">{pet.age}y</Badge>
                <Badge color="neutral" variant="outline">{pet.weight}kg</Badge>
              </div>
              {pet.conditions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {pet.conditions.map((c) => (
                    <Pill key={c} color="yellow" size="sm">{c}</Pill>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* Add pet card */}
          <Link
            href="/portal/my-pets"
            className="border-2 border-dashed border-line rounded-xl p-4 flex flex-col items-center justify-center text-center hover:border-deep-sky hover:bg-deep-sky/5 transition-all group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-full bg-deep-sky/10 flex items-center justify-center mb-2 group-hover:bg-deep-sky/20 transition-colors">
              <Plus size={20} className="text-deep-sky" />
            </div>
            <p className="text-sm font-medium text-deep-sky">Add a pet</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
