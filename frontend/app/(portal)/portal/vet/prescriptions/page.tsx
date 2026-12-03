"use client";

import { useState } from "react";
import Image from "next/image";
import {
  FileText,
  Plus,
  Trash2,
  Printer,
  CheckCircle,
  Share2,
  Calendar,
  Clock,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { initialPets } from "@/lib/data/pets";

interface PrescriptionItem {
  drug: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export default function VetPrescriptionsPage() {
  const [selectedPetId, setSelectedPetId] = useState(1);
  const [diagnosis, setDiagnosis] = useState("Seasonal Canine Atopic Dermatitis");
  const [items, setItems] = useState<PrescriptionItem[]>([
    { drug: "Cetirizine 10mg", dosage: "1 tablet", frequency: "Once daily with food", duration: "7 days" },
    { drug: "Chlorhexidine 2% Topical Spray", dosage: "2 sprays", frequency: "Twice daily to paws", duration: "10 days" },
  ]);
  const [instructions, setInstructions] = useState("Keep paws dry after walks. Schedule recheck in 2 weeks if pruritus persists.");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [issuedSuccess, setIssuedSuccess] = useState(false);

  const currentPet = initialPets.find((p) => p.id === selectedPetId) || initialPets[0];

  const addItem = () => {
    setItems([...items, { drug: "", dosage: "", frequency: "", duration: "" }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: keyof PrescriptionItem, val: string) => {
    setItems(items.map((item, i) => (i === index ? { ...item, [field]: val } : item)));
  };

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    setIssuedSuccess(true);
    setTimeout(() => {
      setIssuedSuccess(false);
      setPreviewOpen(true);
    }, 600);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Digital E-Prescription Studio
          </h2>
          <p className="text-muted text-sm mt-1">
            Generate authenticated, tamper-proof veterinary prescriptions linked directly to pet owner vaults.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setPreviewOpen(true)}
          leftIcon={<Printer size={16} />}
        >
          Preview Rx Form
        </Button>
      </div>

      {issuedSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-semibold">
          <CheckCircle size={18} className="text-emerald-600" />
          E-Prescription issued and dispatched to pet parent mobile app!
        </div>
      )}

      {/* Main Prescription Form */}
      <form onSubmit={handleIssue} className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-line">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Select Patient *</label>
            <select
              value={selectedPetId}
              onChange={(e) => setSelectedPetId(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
            >
              {initialPets.map((pet) => (
                <option key={pet.id} value={pet.id}>
                  {pet.name} ({pet.species} · {pet.breed})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Clinical Diagnosis *</label>
            <input
              type="text"
              required
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>
        </div>

        {/* Medications Table */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading font-bold text-oxford text-base">Prescribed Medications</h3>
            <Button variant="outline" size="xs" type="button" onClick={addItem} leftIcon={<Plus size={14} />}>
              Add Drug
            </Button>
          </div>

          <div className="space-y-3">
            {items.map((item, index) => (
              <div
                key={index}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-soft-white border border-line items-center"
              >
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    required
                    placeholder="Medication name..."
                    value={item.drug}
                    onChange={(e) => updateItem(index, "drug", e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-line text-xs font-semibold text-oxford"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    required
                    placeholder="Dosage (e.g. 1 tab)"
                    value={item.dosage}
                    onChange={(e) => updateItem(index, "dosage", e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-line text-xs text-oxford"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    required
                    placeholder="Frequency (e.g. 2x daily)"
                    value={item.frequency}
                    onChange={(e) => updateItem(index, "frequency", e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-line text-xs text-oxford"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    required
                    placeholder="Duration"
                    value={item.duration}
                    onChange={(e) => updateItem(index, "duration", e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-line text-xs text-oxford"
                  />
                </div>
                <div className="sm:col-span-1 text-center">
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="p-1 text-muted hover:text-red-500 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Special Instructions */}
        <div>
          <label className="text-xs font-bold text-oxford block mb-1">Administration Instructions & Diet Notes</label>
          <textarea
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>

        {/* Issue Button */}
        <div className="pt-2 flex items-center justify-between border-t border-line">
          <div className="flex items-center gap-2 text-xs text-muted">
            <ShieldCheck size={16} className="text-deep-sky" />
            <span>Cryptographically sealed under Dr. Raneth Perera (BVSc)</span>
          </div>

          <Button variant="primary" size="md" type="submit">
            Sign & Issue E-Prescription
          </Button>
        </div>
      </form>

      {/* Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Official Veterinary Prescription Document"
        size="md"
      >
        <div className="space-y-4 p-4 border border-line rounded-2xl bg-white">
          <div className="flex justify-between items-start border-b border-line pb-4">
            <div>
              <h3 className="font-heading font-black text-xl text-oxford">Pawfect Veterinary Clinic</h3>
              <p className="text-xs text-muted">Dr. Raneth Perera · Licensed Veterinary Surgeon</p>
              <p className="text-xs text-muted">Colombo 07, Sri Lanka · +94 11 234 5678</p>
            </div>
            <Badge color="success">Certified Rx</Badge>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs py-2 bg-soft-white p-3 rounded-xl">
            <div><strong>Patient:</strong> {currentPet.name} ({currentPet.species})</div>
            <div><strong>Date:</strong> 25 June 2025</div>
            <div><strong>Breed:</strong> {currentPet.breed}</div>
            <div><strong>Diagnosis:</strong> {diagnosis}</div>
          </div>

          <div className="space-y-2 text-xs">
            <h4 className="font-bold text-oxford text-sm">Rx Medications:</h4>
            {items.map((it, i) => (
              <div key={i} className="flex justify-between py-1 border-b border-line/60">
                <span className="font-semibold text-oxford">{it.drug} — {it.dosage}</span>
                <span className="text-muted">{it.frequency} ({it.duration})</span>
              </div>
            ))}
          </div>

          <div className="text-xs text-muted pt-2">
            <strong>Instructions:</strong> {instructions}
          </div>

          <div className="pt-4 flex justify-between items-end border-t border-line text-xs">
            <div className="font-mono text-muted text-[10px]">RX-HASH: 7f89d02e4c...</div>
            <div className="text-right">
              <p className="font-serif italic text-sm text-oxford">Dr. Raneth Perera</p>
              <span className="text-[10px] text-muted">Digital Signature Verified</span>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button variant="primary" size="sm" onClick={() => setPreviewOpen(false)}>
              Close Document
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
