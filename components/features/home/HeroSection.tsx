"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Star, Shield, Clock } from "lucide-react";
import Button from "@/components/ui/Button";
import { petPhotos } from "@/lib/data/common";

const stats = [
  { value: "2,400+", label: "Happy Pets" },
  { value: "180+", label: "Trusted Providers" },
  { value: "4.9★", label: "Average Rating" },
  { value: "24/7", label: "Support" },
];

export default function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-oxford via-[#002d5a] to-ink">
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-deep-sky/10 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-light-sky/10 blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left content */}
          <div className="space-y-8">
            {/* Trust badge */}
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur rounded-full px-4 py-2 text-sm text-white/90 border border-white/20">
              <Shield size={14} className="text-deep-sky" />
              <span>Sri Lanka's Most Trusted Pet Care Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white font-heading leading-tight m-0">
              Everything your{" "}
              <span className="text-deep-sky relative">
                pet needs
                <svg className="absolute -bottom-1 left-0 w-full" viewBox="0 0 200 8" fill="none">
                  <path d="M0 6 Q50 0 100 4 Q150 8 200 3" stroke="#00BFFE" strokeWidth="3" strokeLinecap="round" fill="none" />
                </svg>
              </span>
              <br />
              in one place.
            </h1>

            <p className="text-lg text-white/75 leading-relaxed max-w-lg">
              Book trusted vets, groomers, sitters and trainers. Manage health records, shop the
              marketplace, and get AI-powered guidance — all from Pawfect.
            </p>

            <div className="flex flex-wrap gap-4">
              <Link href="/signup">
                <Button size="lg" variant="secondary">
                  Get started free
                  <ArrowRight size={18} />
                </Button>
              </Link>
              <Link href="/services">
                <Button
                  size="lg"
                  variant="ghost"
                  className="text-white border-2 border-white/30 hover:bg-white/10 hover:text-white"
                >
                  Explore services
                </Button>
              </Link>
            </div>

            {/* Stats */}
            <div className="flex flex-wrap gap-6 pt-2">
              {stats.map((s) => (
                <div key={s.label}>
                  <div className="text-2xl font-bold text-white font-heading">{s.value}</div>
                  <div className="text-xs text-white/60 mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right image */}
          <div className="relative hidden lg:block">
            <div className="relative h-[480px] rounded-3xl overflow-hidden shadow-2xl border border-white/10">
              <Image
                src={petPhotos.hero}
                alt="Happy pet with owner"
                fill
                className="object-cover"
                priority
                sizes="(max-width: 1280px) 50vw, 640px"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-oxford/40 via-transparent to-transparent" />

              {/* Floating card */}
              <div className="absolute bottom-6 left-6 right-6 bg-white/95 backdrop-blur rounded-2xl p-4 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-soft-white overflow-hidden relative shrink-0">
                    <Image
                      src={petPhotos.dog}
                      alt="Buddy"
                      fill
                      className="object-cover"
                      sizes="48px"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-oxford text-sm">Buddy's Check-up</p>
                      <span className="text-xs text-success font-medium bg-success/10 px-2 py-0.5 rounded-full">Confirmed</span>
                    </div>
                    <p className="text-xs text-muted mt-0.5">Dr. Raneth Perera · Nov 5, 10:00 AM</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Side badge */}
            <div className="absolute -top-4 -right-4 bg-deep-sky text-oxford rounded-2xl px-4 py-3 shadow-lg">
              <div className="flex items-center gap-1.5">
                <Star size={16} fill="currentColor" />
                <span className="font-bold text-lg leading-none">4.9</span>
              </div>
              <p className="text-xs font-medium opacity-80 mt-0.5">Avg. rating</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
