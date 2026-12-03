"use client";

import { useState } from "react";
import {
  Clock,
  Calendar,
  Plus,
  Check,
  Save,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";

interface DaySchedule {
  day: string;
  active: boolean;
  start: string;
  end: string;
  slots: string[];
}

const initialSchedule: DaySchedule[] = [
  { day: "Monday", active: true, start: "08:30 AM", end: "05:30 PM", slots: ["09:00 AM", "10:30 AM", "02:00 PM", "03:30 PM"] },
  { day: "Tuesday", active: true, start: "08:30 AM", end: "05:30 PM", slots: ["09:00 AM", "10:30 AM", "02:00 PM", "03:30 PM"] },
  { day: "Wednesday", active: true, start: "08:30 AM", end: "01:00 PM", slots: ["09:00 AM", "10:30 AM", "11:30 AM"] },
  { day: "Thursday", active: true, start: "08:30 AM", end: "05:30 PM", slots: ["09:00 AM", "10:30 AM", "02:00 PM", "03:30 PM"] },
  { day: "Friday", active: true, start: "08:30 AM", end: "05:30 PM", slots: ["09:00 AM", "10:30 AM", "02:00 PM", "03:30 PM"] },
  { day: "Saturday", active: true, start: "09:00 AM", end: "02:00 PM", slots: ["09:30 AM", "11:00 AM", "12:30 PM"] },
  { day: "Sunday", active: false, start: "Closed", end: "Closed", slots: [] },
];

export default function VetAvailabilityPage() {
  const [schedule, setSchedule] = useState<DaySchedule[]>(initialSchedule);
  const [saved, setSaved] = useState(false);

  const toggleDay = (dayName: string) => {
    setSchedule((prev) =>
      prev.map((d) => (d.day === dayName ? { ...d, active: !d.active } : d))
    );
  };

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Availability & Consultation Schedule
          </h2>
          <p className="text-muted text-sm mt-1">
            Configure weekly clinic booking hours, slot capacity, and conflict-free booking windows.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={handleSave} leftIcon={<Save size={16} />}>
          Save Clinic Hours
        </Button>
      </div>

      {saved && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-semibold">
          <Check size={18} className="text-emerald-600" />
          Availability schedule synchronized across pet parent booking calendars!
        </div>
      )}

      {/* Days Table */}
      <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden">
        <div className="p-6 border-b border-line flex items-center justify-between">
          <div>
            <h3 className="font-heading font-bold text-oxford text-lg">Weekly Schedule Configuration</h3>
            <p className="text-xs text-muted mt-0.5">Pawfect Veterinary Clinic · Dr. Raneth Perera</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-deep-sky">
            <ShieldCheck size={16} />
            <span>Automatic Conflict Resolution Enabled</span>
          </div>
        </div>

        <div className="divide-y divide-line">
          {schedule.map((day) => (
            <div key={day.day} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-soft-white/60 transition-colors">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => toggleDay(day.day)}
                  className={`w-12 h-7 rounded-full transition-colors relative p-0.5 ${
                    day.active ? "bg-deep-sky" : "bg-gray-300"
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-white shadow-md transform transition-transform ${
                      day.active ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>

                <div>
                  <h4 className="font-heading font-bold text-oxford text-base">{day.day}</h4>
                  <p className="text-xs text-muted">
                    {day.active ? `${day.start} – ${day.end}` : "Not accepting appointments"}
                  </p>
                </div>
              </div>

              {day.active && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {day.slots.map((slot) => (
                    <span
                      key={slot}
                      className="px-2.5 py-1 rounded-xl bg-white border border-line text-xs font-semibold text-oxford shadow-xs"
                    >
                      {slot}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
