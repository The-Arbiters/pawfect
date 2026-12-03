"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Bot,
  Sparkles,
  Trophy,
  Play,
  Pause,
  RotateCcw,
  Send,
  CheckCircle2,
  BookOpen,
  Target,
  ArrowRight,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { initialPets } from "@/lib/data/pets";

const trainingGoals = [
  "Loose-Leash Walking",
  "Recall & Come When Called",
  "Basic Obedience (Sit, Stay, Down)",
  "Calm Greetings (No Jumping)",
  "Crate & Quiet Time Training",
  "Separation Anxiety Support",
];

export default function AITrainingCoachPage() {
  const activePets = initialPets.filter((p) => p.status === "Active");
  const [selectedPetId, setSelectedPetId] = useState(activePets[0].id);
  const [selectedGoal, setSelectedGoal] = useState("Loose-Leash Walking");

  // Timer simulation
  const [timerSeconds, setTimerSeconds] = useState(180);
  const [timerActive, setTimerActive] = useState(false);

  // Chat
  const currentPet = activePets.find((p) => p.id === selectedPetId) || activePets[0];

  const [messages, setMessages] = useState([
    {
      id: "t0",
      sender: "ai",
      text: `Hello! I am your Pawfect AI Positive Training Coach. Today we can focus on "${selectedGoal}" tailored for ${currentPet.name} (${currentPet.species} · ${currentPet.breed}). How can I assist your session today?`,
    },
  ]);
  const [inputMsg, setInputMsg] = useState("");

  const handleSendCoach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;

    const userText = inputMsg;
    setMessages((prev) => [...prev, { id: String(Date.now()), sender: "user", text: userText }]);
    setInputMsg("");

    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: "ai",
          text: `Great question regarding ${currentPet.name}! For ${currentPet.breed}s practicing ${selectedGoal}: Always mark the exact second ${currentPet.name} looks at you with a verbal "Yes!" followed immediately by a pea-sized high-value treat. Keep training sessions under 5 minutes to maintain peak enthusiasm!`,
        },
      ]);
    }, 700);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cream text-oxford text-xs font-bold mb-2 border border-line">
          <Sparkles size={14} className="text-deep-sky" />
          Positive Reinforcement & Behavior Coaching
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          AI Breed & Training Coach
        </h2>
        <p className="text-muted text-sm mt-1">
          Bite-sized, humane training sessions adapted to your pet&apos;s breed instinct and cognitive age.
        </p>
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column: Pet & Program Setup */}
        <div className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-6">
          <div>
            <label className="text-xs font-bold text-oxford uppercase tracking-wider block mb-2">
              Select Trainee Companion
            </label>
            <div className="space-y-2">
              {activePets.map((p) => {
                const isSelected = p.id === selectedPetId;
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedPetId(p.id);
                      setMessages([
                        {
                          id: String(Date.now()),
                          sender: "ai",
                          text: `Switched trainee to ${p.name}! Ready to practice positive training routines tailored for ${p.breed}.`,
                        },
                      ]);
                    }}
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
                      <p className="text-xs text-muted">{p.breed}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford uppercase tracking-wider block mb-2">
              Focus Behavior Goal
            </label>
            <div className="space-y-1.5">
              {trainingGoals.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => setSelectedGoal(goal)}
                  className={`w-full text-left p-3 rounded-2xl text-xs font-bold border transition-all ${
                    selectedGoal === goal
                      ? "bg-oxford text-white border-oxford shadow-sm"
                      : "bg-soft-white text-oxford/70 border-line hover:border-oxford/30"
                  }`}
                >
                  {goal}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Timer Widget */}
          <div className="bg-cream/50 p-5 rounded-3xl border border-cream text-center">
            <span className="text-xs uppercase font-bold text-muted tracking-wider block mb-1">
              Micro-Session Timer
            </span>
            <div className="text-3xl font-black font-heading text-oxford my-2">
              {Math.floor(timerSeconds / 60)}:
              {String(timerSeconds % 60).padStart(2, "0")}
            </div>
            <div className="flex justify-center gap-2">
              <Button
                variant={timerActive ? "secondary" : "primary"}
                size="sm"
                onClick={() => setTimerActive(!timerActive)}
              >
                {timerActive ? <Pause size={14} /> : <Play size={14} />}{" "}
                {timerActive ? "Pause" : "Start"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTimerActive(false);
                  setTimerSeconds(180);
                }}
              >
                <RotateCcw size={14} />
              </Button>
            </div>
          </div>
        </div>

        {/* Right Column: AI Coach Conversation */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-line shadow-sm flex flex-col h-[600px] overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-line bg-soft-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-oxford text-white flex items-center justify-center">
                <Bot size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-oxford">Coach: {selectedGoal}</p>
                <p className="text-[11px] text-muted">
                  Companion: {currentPet.name} • Certified Positive Method
                </p>
              </div>
            </div>
            <Link href="/portal/trainer/bookings">
              <Button variant="outline" size="sm" className="text-xs">
                Book Live Certified Trainer
              </Button>
            </Link>
          </div>

          {/* Chat Stream */}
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
                </div>
              </div>
            ))}
          </div>

          {/* Input Form */}
          <form onSubmit={handleSendCoach} className="p-4 border-t border-line bg-white flex gap-2">
            <input
              type="text"
              placeholder={`Ask coach about ${currentPet.name}'s behavior or body language...`}
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              className="flex-1 px-4 py-3 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky bg-soft-white"
            />
            <Button type="submit" variant="primary" size="md" className="px-5 rounded-2xl">
              <Send size={16} />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
