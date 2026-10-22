"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FileText,
  Plus,
  Search,
  Filter,
  Calendar,
  Shield,
  Eye,
  Download,
  AlertCircle,
  Clock,
  CheckCircle2,
  Lock,
  Share2,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import {
  initialMedicalRecords,
  MedicalRecord,
  MedicalCategory,
  RecordProvenance,
} from "@/lib/data/medical";
import { initialPets, prescriptionDocument } from "@/lib/data/pets";

export default function MedicalRecordsPage() {
  const [records, setRecords] = useState<MedicalRecord[]>(initialMedicalRecords);
  const [selectedPetId, setSelectedPetId] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [search, setSearch] = useState("");

  // Record modal & view
  const [addRecordModalOpen, setAddRecordModalOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState<MedicalRecord | null>(null);

  // New Record Form State
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<MedicalCategory>("Vaccination");
  const [newDate, setNewDate] = useState("2025-06-25");
  const [newClinic, setNewClinic] = useState("Pawfect Veterinary Clinic");
  const [newVet, setNewVet] = useState("Dr. Raneth Perera");
  const [newSummary, setNewSummary] = useState("");
  const [newDetails, setNewDetails] = useState("");
  const [newNextDue, setNewNextDue] = useState("");

  const handleCreateRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const created: MedicalRecord = {
      id: Date.now(),
      petId: selectedPetId,
      category: newCategory,
      title: newTitle,
      date: newDate,
      clinic: newClinic,
      veterinarian: newVet,
      summary: newSummary || "Clinical visit documented.",
      details: newDetails || "Retained in pet medical vault.",
      provenance: "Owner-entered",
      privacy: "Shared with care team",
      status: newNextDue ? "Upcoming" : "Completed",
      nextDue: newNextDue || undefined,
    };

    setRecords([created, ...records]);
    setAddRecordModalOpen(false);
    setNewTitle("");
    setNewSummary("");
    setNewDetails("");
    setNewNextDue("");
  };

  const categories = ["All", "Vaccination", "Vet visit", "Medication", "Lab test", "Document"];

  const currentPet = initialPets.find((p) => p.id === selectedPetId) || initialPets[0];

  const filteredRecords = records.filter((r) => {
    const matchesPet = r.petId === selectedPetId;
    const matchesCategory = selectedCategory === "All" || r.category === selectedCategory;
    const matchesSearch =
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.clinic.toLowerCase().includes(search.toLowerCase()) ||
      r.summary.toLowerCase().includes(search.toLowerCase());
    return matchesPet && matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Pet Medical Vault & Health Records
          </h2>
          <p className="text-muted text-sm mt-1">
            Tamper-proof medical logs, vaccination dates, diagnostic lab reports, and uploaded prescriptions.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setAddRecordModalOpen(true)}
          leftIcon={<Plus size={16} />}
        >
          Add Medical Entry
        </Button>
      </div>

      {/* Pet Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {initialPets.map((pet) => {
          const isSelected = pet.id === selectedPetId;
          const petRecordCount = records.filter((r) => r.petId === pet.id).length;
          return (
            <div
              key={pet.id}
              onClick={() => setSelectedPetId(pet.id)}
              className={`p-4 rounded-3xl border cursor-pointer transition-all flex items-center gap-4 ${
                isSelected
                  ? "border-deep-sky bg-white shadow-md ring-2 ring-deep-sky/20"
                  : "border-line bg-white/70 hover:bg-white"
              }`}
            >
              <div className="relative w-14 h-14 rounded-2xl overflow-hidden shrink-0 border border-line">
                <Image src={pet.image} alt={pet.name} fill className="object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-bold text-oxford text-base truncate">{pet.name}</h3>
                  {pet.status === "Active" ? (
                    <Pill color="green" size="sm">Active</Pill>
                  ) : (
                    <Pill color="yellow" size="sm">{pet.status}</Pill>
                  )}
                </div>
                <p className="text-xs text-muted truncate mt-0.5">{pet.breed}</p>
                <div className="flex items-center gap-1.5 mt-2 text-[11px] text-deep-sky font-semibold">
                  <FileText size={12} />
                  <span>{petRecordCount} records filed</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-2xl border border-line flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? "bg-oxford text-white shadow-sm"
                  : "text-muted hover:text-oxford hover:bg-soft-white"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-oxford/40" />
          <input
            type="text"
            placeholder={`Search ${currentPet.name}'s records...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 rounded-xl border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>
      </div>

      {/* Records Timeline List */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-line">
          <FileText className="w-12 h-12 text-muted mx-auto mb-3 opacity-30" />
          <h3 className="text-lg font-bold text-oxford">No records found for {currentPet.name}</h3>
          <p className="text-sm text-muted mt-1">Start by adding a vaccination certificate or vet consultation summary</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-3xl p-6 border border-line shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    r.category === "Vaccination"
                      ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                      : r.category === "Medication"
                      ? "bg-amber-50 text-amber-600 border border-amber-100"
                      : r.category === "Lab test"
                      ? "bg-purple-50 text-purple-600 border border-purple-100"
                      : "bg-deep-sky/10 text-deep-sky border border-deep-sky/20"
                  }`}
                >
                  <FileText size={22} />
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-deep-sky uppercase tracking-wider">
                      {r.category}
                    </span>
                    <span>•</span>
                    <span className="text-xs text-muted font-medium">{r.date}</span>
                    <Pill
                      color={
                        r.provenance === "Veterinarian-verified"
                          ? "green"
                          : r.provenance === "Document-supported"
                          ? "blue"
                          : "yellow"
                      }
                      size="sm"
                    >
                      {r.provenance}
                    </Pill>
                  </div>

                  <h3 className="font-heading font-bold text-oxford text-lg leading-tight">
                    {r.title}
                  </h3>

                  <p className="text-xs text-oxford/70 font-medium mt-1">
                    {r.clinic} {r.veterinarian && `· Attending: ${r.veterinarian}`}
                  </p>

                  <p className="text-xs text-muted mt-2 leading-relaxed max-w-2xl">
                    {r.summary}
                  </p>

                  {r.nextDue && (
                    <div className="inline-flex items-center gap-1.5 mt-3 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
                      <Clock size={13} />
                      Next Due / Booster: {r.nextDue}
                    </div>
                  )}
                </div>
              </div>

              {/* View / Download Action */}
              <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Eye size={14} />}
                  onClick={() => setViewRecord(r)}
                >
                  Inspect Entry
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Record Modal */}
      <Modal
        open={addRecordModalOpen}
        onClose={() => setAddRecordModalOpen(false)}
        title={`Add Health Record for ${currentPet.name}`}
        size="md"
      >
        <form onSubmit={handleCreateRecord} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Record Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. DHPPi Booster / Annual Dental Scaling"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Category *</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MedicalCategory)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
              >
                <option value="Vaccination">Vaccination</option>
                <option value="Vet visit">Vet visit</option>
                <option value="Medication">Medication</option>
                <option value="Lab test">Lab test</option>
                <option value="Document">Document</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Date Administered *</label>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Clinic Name</label>
              <input
                type="text"
                value={newClinic}
                onChange={(e) => setNewClinic(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Attending Vet</label>
              <input
                type="text"
                value={newVet}
                onChange={(e) => setNewVet(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Summary & Findings</label>
            <textarea
              rows={2}
              placeholder="Primary observation or treatment reason..."
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Next Booster / Follow-up Due Date</label>
            <input
              type="date"
              value={newNextDue}
              onChange={(e) => setNewNextDue(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setAddRecordModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Save to Health Vault
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Record Detail Modal */}
      {viewRecord && (
        <Modal
          open={!!viewRecord}
          onClose={() => setViewRecord(null)}
          title={`Clinical Record: ${viewRecord.title}`}
          size="md"
        >
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-soft-white border border-line space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted">Category:</span>
                <span className="font-bold text-oxford">{viewRecord.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Date:</span>
                <span className="font-bold text-oxford">{viewRecord.date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Clinic:</span>
                <span className="font-bold text-oxford">{viewRecord.clinic}</span>
              </div>
              {viewRecord.veterinarian && (
                <div className="flex justify-between">
                  <span className="text-muted">Practitioner:</span>
                  <span className="font-bold text-oxford">{viewRecord.veterinarian}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted">Data Provenance:</span>
                <Badge color="success">{viewRecord.provenance}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Privacy Level:</span>
                <span className="font-semibold text-oxford">{viewRecord.privacy}</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-oxford mb-1">Clinical Observation</h4>
              <p className="text-sm text-text leading-relaxed bg-cream/30 p-3 rounded-2xl border border-cream">
                {viewRecord.summary}
              </p>
            </div>

            {viewRecord.attachment && (
              <div>
                <h4 className="text-xs font-bold text-oxford mb-1.5">Attached Digital Prescription / Certificate</h4>
                <div className="border border-line rounded-2xl overflow-hidden p-2 bg-white text-center">
                  <img src={viewRecord.attachment} alt="Prescription" className="max-h-56 mx-auto rounded-lg" />
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="primary" size="sm" onClick={() => setViewRecord(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
