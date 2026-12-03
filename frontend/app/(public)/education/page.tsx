"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, Search, Clock, ArrowRight, Sparkles, AlertCircle, Heart } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { petPhotos } from "@/lib/data/common";

interface Article {
  id: string;
  category: "Wellness" | "Nutrition" | "Emergency" | "Training" | "Senior Care";
  title: string;
  excerpt: string;
  readTime: string;
  author: string;
  authorRole: string;
  image: string;
  badgeTone: "blue" | "sky" | "yellow" | "green" | "purple";
}

const articles: Article[] = [
  {
    id: "1",
    category: "Wellness",
    title: "Your puppy's first year: a complete medical & care guide",
    excerpt: "Vaccinations schedule, dental checks, socialization windows, and nutritional milestones made clear for new pet parents.",
    readTime: "6 min read",
    author: "Dr. Raneth Perera",
    authorRole: "Veterinary Surgeon",
    image: petPhotos.puppy,
    badgeTone: "blue",
  },
  {
    id: "2",
    category: "Nutrition",
    title: "Building a bowl that is balanced, wholesome, and joyful",
    excerpt: "Practical advice from Sri Lankan veterinary nutritionists on whole proteins, essential fats, and avoiding toxic local foods.",
    readTime: "4 min read",
    author: "Dr. Shalini Fernando",
    authorRole: "Animal Nutritionist",
    image: petPhotos.dog,
    badgeTone: "yellow",
  },
  {
    id: "3",
    category: "Emergency",
    title: "Know the urgent signs: when your pet needs immediate hospital care",
    excerpt: "Calm, rapid checklist for heatstroke, toxic ingestion, bloat symptoms, and breathing distress in tropical climates.",
    readTime: "5 min read",
    author: "Emergency Care Unit",
    authorRole: "Pawfect Clinical Board",
    image: petPhotos.cat,
    badgeTone: "purple",
  },
  {
    id: "4",
    category: "Training",
    title: "Positive reinforcement foundations for urban dogs in Sri Lanka",
    excerpt: "How to safely leash-train and socialize your dog around tropical city noises, traffic, and street dogs.",
    readTime: "8 min read",
    author: "Yasindu Bandara",
    authorRole: "Behavior Specialist",
    image: petPhotos.hero,
    badgeTone: "green",
  },
  {
    id: "5",
    category: "Senior Care",
    title: "Caring for your senior companion: joint comfort & cognitive health",
    excerpt: "Gentle adjustments for dogs and cats aged 7+: orthopedic bedding, low-impact exercise, and early kidney care.",
    readTime: "5 min read",
    author: "Dr. Amara Silva",
    authorRole: "Senior Vet Consultant",
    image: petPhotos.dog,
    badgeTone: "sky",
  },
  {
    id: "6",
    category: "Wellness",
    title: "Preventative tick and parasite management in tropical weather",
    excerpt: "Demystifying tick fever, spot-on treatments, flea collars, and routine blood screenings for Sri Lankan breeds.",
    readTime: "7 min read",
    author: "Dr. Raneth Perera",
    authorRole: "Veterinary Surgeon",
    image: petPhotos.puppy,
    badgeTone: "blue",
  },
];

const categories = ["All Topics", "Wellness", "Nutrition", "Emergency", "Training", "Senior Care"];

export default function EducationPage() {
  const [selectedCategory, setSelectedCategory] = useState("All Topics");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredArticles = articles.filter((a) => {
    const matchesCat = selectedCategory === "All Topics" || a.category === selectedCategory;
    const matchesSearch =
      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.author.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-soft-white py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cream text-oxford text-xs font-bold mb-4 border border-line">
            <Sparkles className="w-4 h-4 text-deep-sky" />
            Pawfect Education & Pet Health Hub
          </div>
          <h1 className="text-3xl sm:text-5xl font-black font-heading text-oxford tracking-tight mb-4">
            Better care starts with <span className="text-deep-sky">knowing more</span>.
          </h1>
          <p className="text-muted text-base sm:text-lg leading-relaxed">
            Evidence-backed guides, veterinary insights, and positive training techniques written by certified professionals.
          </p>

          {/* Search Bar */}
          <div className="mt-8 max-w-xl mx-auto relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40 w-5 h-5" />
            <input
              type="text"
              placeholder="Search topics: vaccines, diet, tick fever, puppies..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 rounded-2xl bg-white text-oxford placeholder-oxford/40 border border-line focus:outline-none focus:ring-2 focus:ring-deep-sky shadow-sm text-sm"
            />
          </div>
        </div>

        {/* Categories Pills */}
        <div className="flex items-center justify-center gap-2 overflow-x-auto pb-4 mb-10 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-5 py-2.5 rounded-2xl text-sm font-semibold transition-all whitespace-nowrap ${
                selectedCategory === cat
                  ? "bg-oxford text-white shadow-md shadow-oxford/20"
                  : "bg-white text-text hover:bg-cream/40 border border-line"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Articles Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredArticles.map((article) => (
            <article
              key={article.id}
              className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group"
            >
              {/* Image Banner */}
              <div className="relative h-52 w-full bg-soft-white overflow-hidden">
                <Image
                  src={article.image}
                  alt={article.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-4 left-4">
                  <Pill color={article.badgeTone} size="sm">
                    {article.category}
                  </Pill>
                </div>
              </div>

              {/* Content */}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-muted mb-2 font-medium">
                    <Clock className="w-3.5 h-3.5 text-deep-sky" />
                    <span>{article.readTime}</span>
                    <span>•</span>
                    <span className="text-oxford font-semibold">{article.author}</span>
                  </div>
                  <h3 className="font-heading font-bold text-oxford text-xl leading-snug group-hover:text-deep-sky transition-colors mb-3">
                    {article.title}
                  </h3>
                  <p className="text-sm text-muted leading-relaxed line-clamp-3">
                    {article.excerpt}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-line flex items-center justify-between">
                  <span className="text-xs text-muted font-medium">{article.authorRole}</span>
                  <button className="text-deep-sky font-bold text-sm flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    Read article <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Clinical Disclaimer Guardrail */}
        <div className="mt-16 bg-cream/70 rounded-3xl p-6 sm:p-8 border border-cream flex items-start gap-4 max-w-4xl mx-auto">
          <AlertCircle className="w-6 h-6 text-oxford shrink-0 mt-0.5" />
          <div className="text-sm text-text leading-relaxed">
            <h4 className="font-bold text-oxford mb-1">Clinical Information Disclaimer</h4>
            <p>
              Educational content published on Pawfect is intended solely for pet parent knowledge and preventive wellness awareness. It should never replace individual diagnostic judgment or treatment prescribed by a licensed, in-person veterinary practitioner.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
