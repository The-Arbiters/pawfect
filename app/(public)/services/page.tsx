"use client";

import { useState } from "react";
import Image from "next/image";
import { Search, MapPin, Star, Clock, ChevronRight, Filter } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";

type ProviderType = "All" | "Veterinarians" | "Groomers" | "Sitters" | "Trainers";

interface ServiceProvider {
  id: string;
  name: string;
  type: ProviderType;
  specialty: string;
  location: string;
  rating: number;
  reviewCount: number;
  fee: number;
  feeUnit: string;
  image: string;
  available: boolean;
  experience: string;
  tags: string[];
}

const providers: ServiceProvider[] = [
  {
    id: "p1",
    name: "Dr. Amara Silva",
    type: "Veterinarians",
    specialty: "Small Animal Surgeon",
    location: "Colombo 03",
    rating: 4.9,
    reviewCount: 312,
    fee: 2500,
    feeUnit: "consultation",
    image: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=400&q=80",
    available: true,
    experience: "14 yrs exp",
    tags: ["Dogs", "Cats", "Surgery"],
  },
  {
    id: "p2",
    name: "Dr. Raneth Perera",
    type: "Veterinarians",
    specialty: "General Veterinarian",
    location: "Nugegoda",
    rating: 4.8,
    reviewCount: 198,
    fee: 1800,
    feeUnit: "consultation",
    image: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=400&q=80",
    available: true,
    experience: "9 yrs exp",
    tags: ["Dogs", "Cats", "Vaccinations"],
  },
  {
    id: "p3",
    name: "Nethu's Grooming Studio",
    type: "Groomers",
    specialty: "Fear-Free Certified Groomer",
    location: "Dehiwala",
    rating: 4.9,
    reviewCount: 245,
    fee: 2200,
    feeUnit: "session",
    image: "https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=400&q=80",
    available: true,
    experience: "7 yrs exp",
    tags: ["Bath & Trim", "Nail Clipping", "Styling"],
  },
  {
    id: "p4",
    name: "Priya's PawSpa",
    type: "Groomers",
    specialty: "Mobile Pet Groomer",
    location: "Colombo 05",
    rating: 4.7,
    reviewCount: 134,
    fee: 2800,
    feeUnit: "session",
    image: "https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=400&q=80",
    available: false,
    experience: "5 yrs exp",
    tags: ["Mobile", "All Breeds", "De-shedding"],
  },
  {
    id: "p5",
    name: "Kasun Jayawardena",
    type: "Sitters",
    specialty: "Professional Pet Sitter",
    location: "Rajagiriya",
    rating: 5.0,
    reviewCount: 89,
    fee: 1500,
    feeUnit: "day",
    image: "https://images.unsplash.com/photo-1583511655826-05700442d10d?auto=format&fit=crop&w=400&q=80",
    available: true,
    experience: "4 yrs exp",
    tags: ["Home Sitting", "Dog Walking", "Overnight"],
  },
  {
    id: "p6",
    name: "Yasindu Bandara",
    type: "Trainers",
    specialty: "Canine Behavior Specialist",
    location: "Colombo 07",
    rating: 5.0,
    reviewCount: 167,
    fee: 3500,
    feeUnit: "session",
    image: "https://images.unsplash.com/photo-1601758003122-53c40e686a19?auto=format&fit=crop&w=400&q=80",
    available: true,
    experience: "10 yrs exp",
    tags: ["Obedience", "Aggression", "Puppy Classes"],
  },
  {
    id: "p7",
    name: "Shalini Fernando",
    type: "Trainers",
    specialty: "Positive Reinforcement Trainer",
    location: "Battaramulla",
    rating: 4.8,
    reviewCount: 112,
    fee: 2800,
    feeUnit: "session",
    image: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80",
    available: true,
    experience: "6 yrs exp",
    tags: ["Tricks", "Leash Training", "Socialization"],
  },
  {
    id: "p8",
    name: "Nimal Wickramasinghe",
    type: "Sitters",
    specialty: "Experienced Pet Boarder",
    location: "Mount Lavinia",
    rating: 4.6,
    reviewCount: 73,
    fee: 1200,
    feeUnit: "day",
    image: "https://images.unsplash.com/photo-1450778869180-41d0601e046e?auto=format&fit=crop&w=400&q=80",
    available: true,
    experience: "3 yrs exp",
    tags: ["Boarding", "Cats Welcome", "Medication Admin"],
  },
];

const tabs: ProviderType[] = ["All", "Veterinarians", "Groomers", "Sitters", "Trainers"];

const pillColorMap: Record<ProviderType, "blue" | "sky" | "green" | "yellow" | "purple"> = {
  All: "blue",
  Veterinarians: "blue",
  Groomers: "yellow",
  Sitters: "green",
  Trainers: "purple",
};

export default function ServicesPage() {
  const [activeTab, setActiveTab] = useState<ProviderType>("All");
  const [search, setSearch] = useState("");

  const filtered = providers.filter((p) => {
    const matchTab = activeTab === "All" || p.type === activeTab;
    const matchSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.specialty.toLowerCase().includes(search.toLowerCase()) ||
      p.location.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  return (
    <div className="min-h-screen bg-soft-white">
      {/* Hero */}
      <section className="bg-oxford text-white py-16 px-4 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "radial-gradient(circle at 70% 50%, #00BFFE 0%, transparent 60%)" }}
        />
        <div className="max-w-4xl mx-auto relative z-10 text-center">
          <h1 className="text-4xl md:text-5xl font-bold font-heading mb-3 text-white">
            Find Trusted Pet&nbsp;
            <span className="text-deep-sky">Professionals</span>
          </h1>
          <p className="text-light-sky text-lg mb-8 max-w-xl mx-auto">
            Browse verified vets, groomers, sitters and trainers near you.
          </p>
          <div className="relative max-w-2xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-oxford/50 w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name, specialty or location…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-4 rounded-2xl text-oxford placeholder:text-oxford/40 bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky shadow-lg text-base"
            />
          </div>
        </div>
      </section>

      {/* Filter tabs */}
      <div className="bg-white border-b border-gray-100 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center gap-1 overflow-x-auto py-3 no-scrollbar">
            <Filter className="w-4 h-4 text-oxford/50 mr-2 shrink-0" />
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={[
                  "px-4 py-2 rounded-xl font-semibold text-sm whitespace-nowrap transition-all",
                  activeTab === tab
                    ? "bg-oxford text-white shadow-sm"
                    : "text-oxford/60 hover:bg-oxford/5",
                ].join(" ")}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="max-w-7xl mx-auto px-4 py-10">
        <p className="text-oxford/50 text-sm mb-6">
          Showing <span className="font-semibold text-oxford">{filtered.length}</span> providers
          {activeTab !== "All" && <> in <span className="font-semibold text-oxford">{activeTab}</span></>}
        </p>

        {filtered.length === 0 ? (
          <div className="text-center py-24 text-oxford/40">
            <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-lg font-semibold">No providers found</p>
            <p className="text-sm">Try a different search or category</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((provider) => (
              <ProviderCard key={provider.id} provider={provider} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ProviderCard({ provider }: { provider: ServiceProvider }) {
  const color = pillColorMap[provider.type];
  return (
    <div className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden border border-gray-100 flex flex-col group">
      <div className="relative h-48 overflow-hidden">
        <Image
          src={provider.image}
          alt={provider.name}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-300"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
        <div className="absolute top-3 left-3">
          <Pill color={color} size="sm">{provider.type.replace(/s$/, "")}</Pill>
        </div>
        {provider.available ? (
          <div className="absolute top-3 right-3">
            <Badge color="success" variant="solid">Available</Badge>
          </div>
        ) : (
          <div className="absolute top-3 right-3">
            <Badge color="neutral" variant="solid">Busy</Badge>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-bold text-oxford text-base leading-snug">{provider.name}</h3>
        <p className="text-oxford/60 text-sm mt-0.5">{provider.specialty}</p>

        <div className="flex items-center gap-1 mt-2">
          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          <span className="font-semibold text-oxford text-sm">{provider.rating}</span>
          <span className="text-oxford/40 text-xs">({provider.reviewCount})</span>
        </div>

        <div className="flex items-center gap-1 mt-1.5 text-oxford/50 text-xs">
          <MapPin className="w-3.5 h-3.5" />
          {provider.location}
        </div>
        <div className="flex items-center gap-1 mt-1 text-oxford/50 text-xs">
          <Clock className="w-3.5 h-3.5" />
          {provider.experience}
        </div>

        <div className="flex flex-wrap gap-1 mt-3">
          {provider.tags.map((tag) => (
            <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-soft-white text-oxford/60 border border-gray-100">
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between pt-4 border-t border-gray-100">
          <div>
            <span className="text-oxford font-bold text-lg">LKR {provider.fee.toLocaleString()}</span>
            <span className="text-oxford/40 text-xs">/{provider.feeUnit}</span>
          </div>
          <Button size="sm" variant="secondary">
            Book now <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
