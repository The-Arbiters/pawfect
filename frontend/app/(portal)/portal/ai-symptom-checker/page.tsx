"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Stethoscope,
  AlertTriangle,
  Send,
  Sparkles,
  ShieldAlert,
  Calendar,
  Clock,
  ChevronRight,
  Info,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { initialPets } from "@/lib/data/pets";

const commonSymptoms = [
  "Excessive Itching",
  "Loss of Appetite",
  "Lethargy & Low Energy",
  "Vomiting / Regurgitation",
  "Limping / Paw Discomfort",
  "Ear Scratching & Shaking",
  "Coughing / Wheezing",
  "Frequent Urination",
];

interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  urgency?: "Emergency" | "Prompt Veterinary Attention" | "Routine Consultation";
  recommendation?: string[];
}

export default function AISymptomCheckerPage() {
  const activePets = initialPets.filter((p) => p.status === "Active");
  const [selectedPetId, setSelectedPetId] = useState(activePets[0].id);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [inputNote, setInputNote] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const currentPet = activePets.find((p) => p.id === selectedPetId) || activePets[0];

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "m0",
      sender: "ai",
      text: `Hello! I am Pawfect AI Clinical Assistant. Tell me what symptoms or behavioral changes you have observed in ${currentPet.name}.`,
    },
  ]);

  const toggleSymptom = (s: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]
    );
  };

  const handleSendAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputNote.trim() && selectedSymptoms.length === 0) return;

    const userText = inputNote.trim()
      ? `${inputNote}. Observed symptoms: ${selectedSymptoms.join(", ") || "None selected"}.`
      : `Observed symptoms: ${selectedSymptoms.join(", ")}.`;

    const userMsg: ChatMessage = {
      id: String(Date.now()),
      sender: "user",
      text: userText,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputNote("");
    setIsAnalyzing(true);

    const isEmergency = /collapse|breath|blood|seizure|choking|pale/i.test(userText);
    const isPrompt = /vomit|lethargy|appetite|limp|diarrhea/i.test(userText);

    setTimeout(() => {
      let aiResponse: ChatMessage;

      if (isEmergency) {
        aiResponse = {
          id: String(Date.now() + 1),
          sender: "ai",
          urgency: "Emergency",
          text: `🚨 URGENT NOTICE for ${currentPet.name}: The signs described suggest potential severe distress requiring immediate clinical triage.`,
          recommendation: [
            "Proceed immediately to the nearest 24/7 veterinary emergency hospital in Colombo/Gampaha.",
            "Keep your pet warm, calm, and minimize movement during transport.",
            "Do NOT administer human pain medications or induce vomiting unless instructed by a vet.",
          ],
        };
      } else if (isPrompt) {
        aiResponse = {
          id: String(Date.now() + 1),
          sender: "ai",
          urgency: "Prompt Veterinary Attention",
          text: `Based on the reported symptoms for ${currentPet.name} (${currentPet.species} · ${currentPet.breed}), veterinary evaluation is recommended within the next 24 to 48 hours.`,
          recommendation: [
            "Monitor hydration by checking gum moisture and skin elasticity.",
            "Keep a fresh bowl of water accessible; withhold rich treats temporarily.",
            "Schedule a clinical consultation with Dr. Raneth Perera or a local practitioner.",
          ],
        };
      } else {
        aiResponse = {
          id: String(Date.now() + 1),
          sender: "ai",
          urgency: "Routine Consultation",
          text: `These signs appear mild or seasonal for ${currentPet.name}. A routine wellness visit can help identify allergen triggers or dietary sensitivities.`,
          recommendation: [
            "Log when the scratching or discomfort happens most frequently.",
            "Check paws and coat for burrs, fleas, or grass seeds.",
            "Book a routine wellness checkup at your convenience.",
          ],
        };
      }

      setMessages((prev) => [...prev, aiResponse]);
      setIsAnalyzing(false);
    }, 900);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cream text-oxford text-xs font-bold mb-2 border border-line">
          <Sparkles size={14} className="text-deep-sky" />
          AI-Powered Clinical Screening & Triage
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          AI Symptom Checker
        </h2>
        <p className="text-muted text-sm mt-1">
          Preliminary symptom analysis and urgency guidance powered by responsible veterinary guardrails.
        </p>
      </div>

      {/* Mandatory Disclaimer Guardrail */}
      <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 flex items-start gap-4 shadow-sm">
        <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-900 leading-relaxed">
          <strong className="font-bold block text-sm mb-0.5 text-amber-950">
            Important Clinical Safety Guardrail
          </strong>
          Pawfect AI provides educational health risk triage only. It is not a licensed diagnostic device and cannot replace in-person physical examinations, stethoscope auscultation, or laboratory diagnostics by a licensed veterinary surgeon. If your pet has pale gums, breathing distress, or seizures, seek immediate hospital care.
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column: Pet Selector & Quick Symptom Chips */}
        <div className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-6">
          <div>
            <label className="text-xs font-bold text-oxford uppercase tracking-wider block mb-2">
              Select Patient Companion
            </label>
            <div className="space-y-2">
              {activePets.map((p) => {
                const isSelected = p.id === selectedPetId;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPetId(p.id)}
                    className={`p-3 rounded-2xl border cursor-pointer flex items-center gap-3 transition-all ${
                      isSelected
                        ? "border-deep-sky bg-deep-sky/5 shadow-sm ring-1 ring-deep-sky"
                        : "border-line bg-soft-white hover:bg-white"
                    }`}
                  >
                    <div className="relative w-11 h-11 rounded-xl overflow-hidden shrink-0">
                      <Image src={p.image} alt={p.name} fill className="object-cover" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-oxford">{p.name}</p>
                      <p className="text-xs text-muted">{p.species} · {p.breed}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford uppercase tracking-wider block mb-2">
              Observed Symptoms
            </label>
            <div className="flex flex-wrap gap-1.5">
              {commonSymptoms.map((s) => {
                const isChecked = selectedSymptoms.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSymptom(s)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                      isChecked
                        ? "bg-oxford text-white border-oxford font-semibold shadow-sm"
                        : "bg-soft-white text-oxford/70 border-line hover:border-oxford/30"
                    }`}
                  >
                    {isChecked ? "✓ " : "+ "}
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-cream/50 border border-cream text-xs text-oxford space-y-2">
            <p className="font-bold flex items-center gap-1.5">
              <Info size={14} className="text-deep-sky" /> Need In-Person Examination?
            </p>
            <p className="text-muted leading-relaxed">
              Book directly with certified clinics across Sri Lanka with real-time slot locking.
            </p>
            <Link href="/portal/appointments" className="block pt-1">
              <Button variant="primary" size="sm" fullWidth>
                Book Veterinary Consultation
              </Button>
            </Link>
          </div>
        </div>

        {/* Right Column: Interactive Chat Stream */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-line shadow-sm flex flex-col h-[600px] overflow-hidden">
          {/* Stream Header */}
          <div className="px-6 py-4 border-b border-line bg-soft-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-deep-sky/20 flex items-center justify-center text-deep-sky">
                <Stethoscope size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-oxford">Triage Stream: {currentPet.name}</p>
                <p className="text-[11px] text-muted">Breed: {currentPet.breed} • Age: 4y</p>
              </div>
            </div>
            <button
              onClick={() =>
                setMessages([
                  {
                    id: String(Date.now()),
                    sender: "ai",
                    text: `Hello! Describe any symptoms observed in ${currentPet.name}.`,
                  },
                ])
              }
              className="p-1.5 rounded-lg text-oxford/40 hover:text-oxford hover:bg-white transition-colors"
              title="Reset conversation"
            >
              <RefreshCw size={16} />
            </button>
          </div>

          {/* Messages list */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-xl rounded-3xl p-5 text-sm leading-relaxed shadow-sm ${
                    m.sender === "user"
                      ? "bg-oxford text-white rounded-tr-none"
                      : "bg-soft-white border border-line text-oxford rounded-tl-none"
                  }`}
                >
                  <p>{m.text}</p>

                  {m.urgency && (
                    <div className="mt-3 pt-3 border-t border-line/60">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted">
                          Triage Urgency:
                        </span>
                        <Pill
                          color={
                            m.urgency === "Emergency"
                              ? "red"
                              : m.urgency === "Prompt Veterinary Attention"
                              ? "yellow"
                              : "green"
                          }
                          size="sm"
                        >
                          {m.urgency}
                        </Pill>
                      </div>

                      {m.recommendation && (
                        <div className="space-y-1.5 mt-2 text-xs bg-white p-3 rounded-2xl border border-line">
                          <strong className="block font-bold text-oxford mb-1">
                            Actionable Guidance:
                          </strong>
                          {m.recommendation.map((rec, i) => (
                            <div key={i} className="flex items-start gap-1.5 text-muted">
                              <span className="text-deep-sky font-bold">•</span>
                              <span>{rec}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-4 pt-2 flex items-center justify-between">
                        <Link href="/portal/appointments">
                          <Button variant="primary" size="sm" className="shadow-sm">
                            Book Vet Appointment Now <ChevronRight size={14} />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isAnalyzing && (
              <div className="flex justify-start">
                <div className="bg-soft-white border border-line rounded-2xl p-4 text-xs text-muted flex items-center gap-2">
                  <Sparkles size={14} className="text-deep-sky animate-spin" />
                  Analyzing clinical literature & breed risks for {currentPet.name}...
                </div>
              </div>
            )}
          </div>

          {/* Chat Input Bar */}
          <form onSubmit={handleSendAssessment} className="p-4 border-t border-line bg-white flex gap-2">
            <input
              type="text"
              placeholder={`Describe ${currentPet.name}'s symptoms in detail (e.g. coughing since morning)...`}
              value={inputNote}
              onChange={(e) => setInputNote(e.target.value)}
              className="flex-1 px-4 py-3 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky bg-soft-white"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isAnalyzing || (!inputNote.trim() && selectedSymptoms.length === 0)}
              className="px-5 rounded-2xl"
            >
              <Send size={16} />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
