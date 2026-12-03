"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FileText,
  Search,
  Plus,
  Calendar,
  Clock,
  Shield,
  Stethoscope,
  ChevronRight,
  User,
  Heart,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { initialPets } from "@/lib/data/pets";
import { initialMedicalRecords, MedicalRecord } from "@/lib/data/medical";

export default function VetPatientRecordsPage() {
  const [patients] = useState(initialPets);
  const [selectedPatientId, setSelectedPatientId] = useState(1);
  const [records, setRecords] = useState<MedicalRecord[]>(initialMedicalRecords);
  const [search, setSearch] = useState("");
  const [addRecordModalOpen, setAddRecordModalOpen] = useState(false);

  // Form
  const [diagTitle, setDiagTitle] = useState("");
  const [diagSummary, setDiagSummary] = useState("");
  const [diagCategory, setDiagCategory] = useState<"Vet visit" | "Vaccination" | "Lab test">("Vet visit");

  const currentPatient = patients.find((p) => p.id === selectedPatientId) || patients[0];
  const patientRecords = records.filter((r) => r.petId === selectedPatientId);

  const handleAddDiagnosis = (e: React.FormEvent) => {
    e.preventDefault();
    const newEntry: MedicalRecord = {
      id: Date.now(),
      petId: selectedPatientId,
      category: diagCategory,
      title: diagTitle,
      date: "2025-06-25",
      clinic: "Pawfect Veterinary Clinic",
      veterinarian: "Dr. Raneth Perera",
      summary: diagSummary,
      details: "Clinical diagnosis authenticated on the veterinary blockchain ledger.",
      provenance: "Veterinarian-verified",
      privacy: "Shared with care team",
      status: "Completed",
    };

    setRecords([newEntry, ...records]);
    setAddRecordModalOpen(false);
    setDiagTitle("");
    setDiagSummary("");
  };

  const filteredPatients = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.breed.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Patient Medical Records & Clinical History
          </h2>
          <p className="text-muted text-sm mt-1">
            Access multi-tenant patient health vaults, previous clinical interventions, and verified vaccines.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setAddRecordModalOpen(true)}
          leftIcon={<Plus size={16} />}
        >
          Add Clinical Finding
        </Button>
      </div>

      {/* Main Grid: Left Patients list, Right selected patient history */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column: Patients Search & List */}
        <div className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-oxford/40" />
            <input
              type="text"
              placeholder="Search patient name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-2xl border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="space-y-2">
            {filteredPatients.map((patient) => {
              const isSelected = patient.id === selectedPatientId;
              return (
                <div
                  key={patient.id}
                  onClick={() => setSelectedPatientId(patient.id)}
                  className={`p-3.5 rounded-2xl border cursor-pointer flex items-center gap-3 transition-all ${
                    isSelected
                      ? "border-deep-sky bg-deep-sky/5 shadow-sm ring-1 ring-deep-sky"
                      : "border-line bg-soft-white hover:bg-white"
                  }`}
                >
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-line">
                    <Image src={patient.image} alt={patient.name} fill className="object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-heading font-bold text-oxford text-sm">{patient.name}</h4>
                      <Badge color="oxford" variant="outline">{patient.species}</Badge>
                    </div>
                    <p className="text-xs text-muted truncate">{patient.breed}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Selected Patient Details & Clinical Log */}
        <div className="lg:col-span-2 space-y-6">
          {/* Patient Overview Card */}
          <div className="bg-white rounded-3xl p-6 border border-line shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden border border-line shrink-0">
                <Image src={currentPatient.image} alt={currentPatient.name} fill className="object-cover" />
              </div>
              <div>
                <h3 className="font-heading font-black text-oxford text-2xl">{currentPatient.name}</h3>
                <p className="text-xs text-muted">
                  {currentPatient.species} · {currentPatient.breed} · DOB: {currentPatient.dob}
                </p>
                <p className="text-xs text-oxford/70 mt-1">
                  <strong>Notes:</strong> {currentPatient.notes || "None"}
                </p>
              </div>
            </div>

            <Link href="/portal/vet/prescriptions">
              <Button variant="secondary" size="sm">
                Write Prescription
              </Button>
            </Link>
          </div>

          {/* Historical Entries */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-oxford uppercase tracking-wider">
              Clinical Entries & Interventions ({patientRecords.length})
            </h4>

            {patientRecords.map((r) => (
              <div key={r.id} className="bg-white rounded-3xl p-5 border border-line shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-deep-sky uppercase tracking-wider">
                      {r.category}
                    </span>
                    <span>•</span>
                    <span className="text-xs text-muted">{r.date}</span>
                  </div>
                  <Badge color="success">{r.provenance}</Badge>
                </div>

                <h5 className="font-heading font-bold text-oxford text-base">{r.title}</h5>
                <p className="text-xs text-muted leading-relaxed">{r.summary}</p>

                <div className="pt-2 flex items-center justify-between text-[11px] text-oxford/60 border-t border-line/60">
                  <span>Practitioner: <strong>{r.veterinarian || "Clinical Staff"}</strong></span>
                  <span>{r.clinic}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add Diagnosis Modal */}
      <Modal
        open={addRecordModalOpen}
        onClose={() => setAddRecordModalOpen(false)}
        title={`Add Clinical Entry for ${currentPatient.name}`}
        size="md"
      >
        <form onSubmit={handleAddDiagnosis} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Entry Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Skin Allergy Consultation / Cytology Test"
              value={diagTitle}
              onChange={(e) => setDiagTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Category</label>
            <select
              value={diagCategory}
              onChange={(e) => setDiagCategory(e.target.value as any)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
            >
              <option value="Vet visit">Veterinary Consultation</option>
              <option value="Vaccination">Vaccination</option>
              <option value="Lab test">Laboratory Diagnostic</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Diagnosis & Clinical Observation *</label>
            <textarea
              rows={3}
              required
              placeholder="Physical findings, temperature, auscultation, clinical recommendation..."
              value={diagSummary}
              onChange={(e) => setDiagSummary(e.target.value)}
              className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setAddRecordModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Commit Entry to Vault
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
