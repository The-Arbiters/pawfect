"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Scissors,
  Star,
  ShieldCheck,
  MapPin,
  Phone,
  Camera,
  CheckCircle,
  Save,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { petPhotos } from "@/lib/data/common";

export default function GroomerProfilePage() {
  const [bio, setBio] = useState(
    "Nethu Grooming uses patient, low-stress handling techniques and organic, pet-safe coat formulas. Specializing in fearful dogs, scissor styling, and feline waterless spa treatments."
  );
  const [saved, setSaved] = useState(false);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Groomer Studio & Professional Portfolio
        </h2>
        <p className="text-muted text-sm mt-1">
          Showcase verified certifications, fear-free credentials, and before-and-after styling results.
        </p>
      </div>

      {saved && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-semibold">
          <CheckCircle size={18} className="text-emerald-600" />
          Studio profile updated successfully!
        </div>
      )}

      {/* Main Studio Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-6 border-b border-line">
          <div className="relative w-24 h-24 rounded-3xl overflow-hidden border-2 border-deep-sky shrink-0">
            <Image src={petPhotos.puppy} alt="Studio" fill className="object-cover" />
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="font-heading font-black text-oxford text-2xl">Nethu Grooming Studio</h3>
              <Badge color="success">Verified Salon</Badge>
            </div>

            <p className="text-sm font-semibold text-deep-sky mt-0.5">
              Fear-Free Certified Pet Groomer · 7 Years Experience
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 mt-3 text-xs text-muted">
              <span className="flex items-center gap-1 font-bold text-oxford">
                <Star size={14} className="fill-amber-400 text-amber-400" /> 4.8 (94 reviews)
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin size={14} className="text-muted" /> Nugegoda, Colombo
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Phone size={14} className="text-muted" /> +94 77 334 2098
              </span>
            </div>
          </div>
        </div>

        {/* Bio Edit */}
        <div>
          <label className="text-xs font-bold text-oxford block mb-1">Studio Bio & Philosophy</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>

        {/* Before and After Portfolio Showcase */}
        <div>
          <h4 className="font-heading font-bold text-oxford text-base mb-3">
            Recent Styling Showcase (Before & After)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { title: "Coco (Pomeranian)", sub: "Teddy Bear Trim", img: petPhotos.puppy },
              { title: "Milo (Golden)", sub: "Summer De-Shed", img: petPhotos.dog },
              { title: "Luna (Labrador)", sub: "Bath & Coat Buff", img: petPhotos.hero },
              { title: "Bean (Tabby)", sub: "Nail Care & Ear Hygiene", img: petPhotos.cat },
            ].map((item, idx) => (
              <div key={idx} className="rounded-2xl overflow-hidden border border-line bg-soft-white group">
                <div className="relative h-32 w-full overflow-hidden">
                  <Image src={item.img} alt={item.title} fill className="object-cover group-hover:scale-105 transition-transform" />
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-bold text-oxford leading-tight">{item.title}</p>
                  <p className="text-[11px] text-muted">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setSaved(true);
              setTimeout(() => setSaved(false), 3000);
            }}
          >
            Save Studio Profile
          </Button>
        </div>
      </div>
    </div>
  );
}
