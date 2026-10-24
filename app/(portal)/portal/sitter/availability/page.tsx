"use client";

import { useState } from "react";
import { Calendar, Clock, Check, Save } from "lucide-react";
import Button from "@/components/ui/Button";

export default function SitterAvailabilityPage() {
  const [houseSitting, setHouseSitting] = useState(true);
  const [dropInVisits, setDropInVisits] = useState(true);
  const [dogWalking, setDogWalking] = useState(true);
  const [maxPets, setMaxPets] = useState(3);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Pet Sitter Availability & Capacity Controls
        </h2>
        <p className="text-muted text-sm mt-1">
          Set service boundaries, accepted pet categories, and maximum concurrent companion animals.
        </p>
      </div>

      {saved && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-semibold">
          <Check size={18} className="text-emerald-600" />
          Sitting capacity and booking days saved!
        </div>
      )}

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm space-y-6">
        <h3 className="font-heading font-bold text-oxford text-lg border-b border-line pb-3">
          Available Service Types
        </h3>

        <div className="space-y-3">
          {[
            { label: "Overnight In-Home Sitting", desc: "Stay at client's home overnight", state: houseSitting, set: setHouseSitting },
            { label: "Daily Drop-In Care (1-2 Hours)", desc: "Feed, medicate, clean litter & play session", state: dropInVisits, set: setDropInVisits },
            { label: "Dog Walking & Park Exercise", desc: "Structured positive leash walks in neighborhood", state: dogWalking, set: setDogWalking },
          ].map((item) => (
            <label key={item.label} className="flex items-center justify-between p-4 rounded-2xl bg-soft-white border border-line cursor-pointer">
              <div>
                <span className="text-sm font-bold text-oxford block">{item.label}</span>
                <span className="text-xs text-muted">{item.desc}</span>
              </div>
              <input
                type="checkbox"
                checked={item.state}
                onChange={(e) => item.set(e.target.checked)}
                className="w-5 h-5 rounded text-oxford focus:ring-deep-sky"
              />
            </label>
          ))}
        </div>

        <div>
          <label className="text-xs font-bold text-oxford block mb-1">
            Max Concurrent Pets Per Day:
          </label>
          <input
            type="number"
            min={1}
            max={8}
            value={maxPets}
            onChange={(e) => setMaxPets(Number(e.target.value))}
            className="w-32 px-4 py-2 rounded-2xl border border-line text-sm text-oxford"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <Button variant="primary" size="md" onClick={handleSave} leftIcon={<Save size={16} />}>
            Save Availability
          </Button>
        </div>
      </div>
    </div>
  );
}
