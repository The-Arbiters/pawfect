"use client";

import { useState } from "react";
import { Trophy, Plus, Check, Save, Target } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";

interface Program {
  title: string;
  duration: string;
  sessions: number;
  price: number;
  level: string;
  description: string;
}

const initialPrograms: Program[] = [
  {
    title: "Puppy Foundations & Socialization",
    duration: "3 Weeks",
    sessions: 3,
    price: 15000,
    level: "Beginner (2-6 Months)",
    description: "Crate habituation, bite inhibition, early recall and veterinary handling preparation.",
  },
  {
    title: "Urban Loose-Leash Walking & Recall",
    duration: "4 Weeks",
    sessions: 4,
    price: 22000,
    level: "All Ages",
    description: "Mastering walking without pulling and emergency recall away from distractions.",
  },
  {
    title: "Reactivity & Calm Focus Program",
    duration: "6 Weeks",
    sessions: 6,
    price: 35000,
    level: "Intermediate",
    description: "Desensitization and counter-conditioning for dogs reactive to other dogs, bikes, or strangers.",
  },
];

export default function TrainerProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>(initialPrograms);
  const [addModal, setAddModal] = useState(false);

  // Form
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("4 Weeks");
  const [sessions, setSessions] = useState(4);
  const [price, setPrice] = useState(20000);
  const [level, setLevel] = useState("Beginner");
  const [desc, setDesc] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setPrograms([...programs, { title, duration, sessions, price, level, description: desc }]);
    setAddModal(false);
    setTitle("");
    setDesc("");
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Positive Training Programs & Curriculums
          </h2>
          <p className="text-muted text-sm mt-1">
            Structured courses, syllabus details, and client pricing packages.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setAddModal(true)} leftIcon={<Plus size={16} />}>
          New Course Program
        </Button>
      </div>

      <div className="space-y-4">
        {programs.map((p, idx) => (
          <div key={idx} className="bg-white rounded-3xl p-6 border border-line shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-heading font-bold text-oxford text-lg">{p.title}</h3>
                <Pill color="sky" size="sm">{p.level}</Pill>
              </div>
              <p className="text-xs text-muted leading-relaxed max-w-xl">{p.description}</p>
              <div className="flex items-center gap-3 mt-3 text-xs font-semibold text-oxford/70">
                <span>Duration: {p.duration}</span>
                <span>•</span>
                <span>{p.sessions} Private 1-on-1 Sessions</span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="font-black text-oxford text-lg block">LKR {p.price.toLocaleString()}</span>
              <span className="text-[11px] text-muted">Complete Course Fee</span>
            </div>
          </div>
        ))}
      </div>

      <Modal open={addModal} onClose={() => setAddModal(false)} title="Create Training Program" size="md">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Program Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Course Price (LKR)</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Course Syllabus & Description</label>
            <textarea
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" size="sm" type="button" onClick={() => setAddModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Publish Program
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
