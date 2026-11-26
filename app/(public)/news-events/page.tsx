"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Calendar, Bell, MapPin, AlertTriangle, CheckCircle, Search, Plus, Filter, Share2 } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { petPhotos } from "@/lib/data/common";

type TabType = "all" | "news" | "events" | "lost-found";

interface PostItem {
  id: string;
  type: "news" | "event" | "lost" | "found";
  title: string;
  description: string;
  date: string;
  location?: string;
  image: string;
  contact?: string;
  status?: string;
}

const initialPosts: PostItem[] = [
  {
    id: "n1",
    type: "news",
    title: "Free rabies vaccinations & wellness checks return this month",
    description: "Pawfect partners with 12 licensed veterinary clinics across Western Province for community vaccination month.",
    date: "June 25, 2025",
    location: "Colombo & Gampaha Clinics",
    image: petPhotos.hero,
  },
  {
    id: "e1",
    type: "event",
    title: "Paws in the Viharamahadevi Park — Family Pet Day",
    description: "Join us this Saturday for canine agility demos, pet nutrition booths, free health checks, and adoption showcases.",
    date: "July 5, 2025 · 8:30 AM",
    location: "Viharamahadevi Park, Colombo 07",
    image: petPhotos.dog,
  },
  {
    id: "l1",
    type: "lost",
    title: "LOST: Milo — Golden Retriever (Male)",
    description: "Wearing a blue reflective collar with Pawfect QR tag. Sighted near Nawala wetland park. Very gentle, responds to whistling.",
    date: "Reported 2 hours ago",
    location: "Nawala / Rajagiriya",
    image: petPhotos.dog,
    contact: "+94 77 123 4567",
    status: "Active Alert",
  },
  {
    id: "f1",
    type: "found",
    title: "FOUND: Young Tabby Cat with white paws",
    description: "Found seeking shelter near Dehiwala junction during rain. Safe and fed at Dehiwala Vet Care. Microchip scan pending.",
    date: "Reported Yesterday",
    location: "Dehiwala Junction",
    image: petPhotos.cat,
    contact: "+94 11 276 5432",
    status: "Safe at Shelter",
  },
  {
    id: "l2",
    type: "lost",
    title: "LOST: Coco — Pomeranian (Female)",
    description: "Warm brown fur, small pink harness. Last seen near Independence Square during morning walk. Needs daily eye drops.",
    date: "Reported yesterday",
    location: "Colombo 07",
    image: petPhotos.puppy,
    contact: "+94 71 987 6543",
    status: "Active Alert",
  },
  {
    id: "n2",
    type: "news",
    title: "New verified multi-tenant features launched for veterinary clinics",
    description: "Clinics can now manage shared patient histories, e-prescriptions, and time slots directly in their dedicated portal.",
    date: "June 18, 2025",
    location: "Platform Update",
    image: petPhotos.hero,
  },
];

export default function NewsEventsPage() {
  const [activeTab, setActiveTab] = useState<TabType>("all");
  const [posts, setPosts] = useState<PostItem[]>(initialPosts);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportType, setReportType] = useState<"lost" | "found">("lost");
  const [reportName, setReportName] = useState("");
  const [reportLocation, setReportLocation] = useState("");
  const [reportContact, setReportContact] = useState("");
  const [reportDesc, setReportDesc] = useState("");
  const [search, setSearch] = useState("");

  const handleCreateReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportName || !reportLocation || !reportContact) return;

    const newPost: PostItem = {
      id: String(Date.now()),
      type: reportType,
      title: `${reportType.toUpperCase()}: ${reportName}`,
      description: reportDesc || `Reported ${reportType} companion animal. Please contact immediately if sighted.`,
      date: "Just now",
      location: reportLocation,
      image: reportType === "lost" ? petPhotos.dog : petPhotos.cat,
      contact: reportContact,
      status: "Active Alert",
    };

    setPosts([newPost, ...posts]);
    setReportModalOpen(false);
    setReportName("");
    setReportLocation("");
    setReportContact("");
    setReportDesc("");
  };

  const filteredPosts = posts.filter((p) => {
    const matchesTab =
      activeTab === "all" ||
      (activeTab === "news" && p.type === "news") ||
      (activeTab === "events" && p.type === "event") ||
      (activeTab === "lost-found" && (p.type === "lost" || p.type === "found"));

    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase()) ||
      (p.location && p.location.toLowerCase().includes(search.toLowerCase()));

    return matchesTab && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-soft-white py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cream text-oxford text-xs font-bold mb-3 border border-line">
              <Bell className="w-4 h-4 text-deep-sky" />
              Community & Governance Newsroom
            </div>
            <h1 className="text-3xl sm:text-5xl font-black font-heading text-oxford tracking-tight">
              News, Events & <span className="text-deep-sky">Lost & Found</span>
            </h1>
            <p className="text-muted text-base sm:text-lg mt-2 max-w-2xl leading-relaxed">
              Stay informed on local veterinary initiatives, pet community meetups, and urgent neighborhood alerts.
            </p>
          </div>

          <div className="flex gap-3">
            <Button
              variant="primary"
              size="md"
              className="flex items-center gap-2"
              onClick={() => setReportModalOpen(true)}
            >
              <Plus className="w-4 h-4" />
              Report Lost/Found Pet
            </Button>
          </div>
        </div>

        {/* Tab & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8 bg-white p-3 rounded-3xl border border-line shadow-sm">
          <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto scrollbar-none">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                activeTab === "all" ? "bg-oxford text-white shadow-sm" : "text-muted hover:text-oxford"
              }`}
            >
              All Updates
            </button>
            <button
              onClick={() => setActiveTab("news")}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                activeTab === "news" ? "bg-oxford text-white shadow-sm" : "text-muted hover:text-oxford"
              }`}
            >
              Announcements
            </button>
            <button
              onClick={() => setActiveTab("events")}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                activeTab === "events" ? "bg-oxford text-white shadow-sm" : "text-muted hover:text-oxford"
              }`}
            >
              Events & Meetups
            </button>
            <button
              onClick={() => setActiveTab("lost-found")}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                activeTab === "lost-found" ? "bg-red-500 text-white shadow-sm" : "text-muted hover:text-oxford"
              }`}
            >
              🚨 Lost & Found ({posts.filter((p) => p.type === "lost" || p.type === "found").length})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-oxford/40 w-4 h-4" />
            <input
              type="text"
              placeholder="Filter by keyword or area..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-2xl bg-soft-white border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => {
            const isLost = post.type === "lost";
            const isFound = post.type === "found";
            const isAlert = isLost || isFound;

            return (
              <div
                key={post.id}
                className={`bg-white rounded-3xl overflow-hidden border transition-all duration-300 flex flex-col group ${
                  isLost
                    ? "border-red-200 shadow-sm hover:shadow-red-100"
                    : isFound
                    ? "border-emerald-200 shadow-sm hover:shadow-emerald-100"
                    : "border-line shadow-sm hover:shadow-xl"
                }`}
              >
                {/* Image */}
                <div className="relative h-48 w-full bg-soft-white overflow-hidden">
                  <Image
                    src={post.image}
                    alt={post.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3">
                    {isLost ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-red-600 text-white shadow-md">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        LOST COMPANION
                      </span>
                    ) : isFound ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-600 text-white shadow-md">
                        <CheckCircle className="w-3.5 h-3.5" />
                        FOUND ANIMAL
                      </span>
                    ) : post.type === "event" ? (
                      <Pill color="yellow" size="sm">Community Event</Pill>
                    ) : (
                      <Pill color="blue" size="sm">Announcement</Pill>
                    )}
                  </div>

                  {post.status && (
                    <div className="absolute top-3 right-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/95 text-oxford shadow-sm">
                        {post.status}
                      </span>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-muted font-medium mb-2">
                      <Calendar className="w-3.5 h-3.5 text-deep-sky" />
                      <span>{post.date}</span>
                      {post.location && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-oxford font-semibold">
                            <MapPin className="w-3 h-3 text-oxford/40" />
                            {post.location}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-heading font-bold text-oxford text-lg leading-snug mb-2 group-hover:text-deep-sky transition-colors">
                      {post.title}
                    </h3>
                    <p className="text-sm text-muted leading-relaxed line-clamp-3">
                      {post.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-line flex items-center justify-between">
                    {post.contact ? (
                      <div className="text-xs">
                        <span className="text-muted block">Direct Contact</span>
                        <a href={`tel:${post.contact}`} className="font-bold text-oxford hover:text-deep-sky">
                          {post.contact}
                        </a>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">Pawfect Community Board</span>
                    )}

                    <button
                      onClick={() => alert(`Shared link for: ${post.title}`)}
                      className="p-2 rounded-xl text-oxford/50 hover:text-deep-sky hover:bg-soft-white transition-colors"
                      aria-label="Share notice"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Report Lost/Found Modal */}
      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Report Lost or Found Pet Notice"
        size="md"
      >
        <form onSubmit={handleCreateReport} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Notice Category *</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setReportType("lost")}
                className={`py-3 rounded-2xl text-sm font-bold border transition-all ${
                  reportType === "lost"
                    ? "bg-red-50 text-red-600 border-red-500 shadow-sm"
                    : "border-line text-muted hover:bg-soft-white"
                }`}
              >
                🚨 Lost My Pet
              </button>
              <button
                type="button"
                onClick={() => setReportType("found")}
                className={`py-3 rounded-2xl text-sm font-bold border transition-all ${
                  reportType === "found"
                    ? "bg-emerald-50 text-emerald-600 border-emerald-500 shadow-sm"
                    : "border-line text-muted hover:bg-soft-white"
                }`}
              >
                🐾 Found a Pet
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Pet Name / Breed Identifier *</label>
            <input
              type="text"
              required
              placeholder="e.g. Milo (Golden Retriever) or White & Black Kitten"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Last Seen / Found Location *</label>
            <input
              type="text"
              required
              placeholder="e.g. Near Nawala Wetland Park, Rajagiriya"
              value={reportLocation}
              onChange={(e) => setReportLocation(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Direct Phone / WhatsApp Contact *</label>
            <input
              type="tel"
              required
              placeholder="e.g. +94 77 000 0000"
              value={reportContact}
              onChange={(e) => setReportContact(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Details & Distinguishing Features</label>
            <textarea
              rows={3}
              placeholder="Collar color, microchip status, temperament, special medical conditions..."
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setReportModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Publish Community Alert
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
