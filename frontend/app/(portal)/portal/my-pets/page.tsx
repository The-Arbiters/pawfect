"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  PawPrint,
  Plus,
  Search,
  Filter,
  Calendar,
  FileText,
  Upload,
  Heart,
  AlertTriangle,
  ArrowRight,
  Shield,
  Edit,
  Trash2,
  Share2,
  CheckCircle,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { initialPets, PetRecord, initialPrescriptions, Prescription } from "@/lib/data/pets";
import { petPhotos } from "@/lib/data/common";

export function petAge(dob: string) {
  try {
    const parts = dob.split("-");
    const birthYear = parseInt(parts[0], 10);
    if (isNaN(birthYear)) return "2 years";
    const currentYear = 2026;
    const years = currentYear - birthYear;
    return years <= 0 ? "Under 1 year" : `${years} ${years === 1 ? "year" : "years"}`;
  } catch {
    return "Adult";
  }
}

export default function MyPetsPage() {
  const [pets, setPets] = useState<PetRecord[]>(initialPets);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(initialPrescriptions);
  const [activeTab, setActiveTab] = useState<"active" | "archived">("active");
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("All");

  // Selected pet for detailed profile view
  const [selectedPet, setSelectedPet] = useState<PetRecord | null>(null);

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);

  // New Pet Form State
  const [newName, setNewName] = useState("");
  const [newSpecies, setNewSpecies] = useState<"Dog" | "Cat" | "Other">("Dog");
  const [newBreed, setNewBreed] = useState("");
  const [newDob, setNewDob] = useState("2023-01-15");
  const [newGender, setNewGender] = useState("Male");
  const [newMarks, setNewMarks] = useState("");
  const [newNotes, setNewNotes] = useState("");

  // Prescription Upload State
  const [rxPetId, setRxPetId] = useState(1);
  const [rxClinic, setRxClinic] = useState("Pawfect Veterinary Clinic");
  const [rxDate, setRxDate] = useState("2025-06-20");
  const [rxNotes, setRxNotes] = useState("");

  const handleAddPet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newBreed.trim()) return;

    const newPet: PetRecord = {
      id: Date.now(),
      name: newName,
      species: newSpecies,
      breed: newBreed,
      dob: newDob,
      gender: newGender,
      marks: newMarks || "No special marks recorded",
      notes: newNotes,
      image: newSpecies === "Dog" ? petPhotos.dog : petPhotos.cat,
      status: "Active",
    };

    setPets([newPet, ...pets]);
    setAddModalOpen(false);
    setNewName("");
    setNewBreed("");
    setNewMarks("");
    setNewNotes("");
  };

  const handleUploadRx = (e: React.FormEvent) => {
    e.preventDefault();
    const newRx: Prescription = {
      id: Date.now(),
      petId: rxPetId,
      clinic: rxClinic,
      prescriptionDate: rxDate,
      uploadDate: "Today",
      notes: rxNotes || "Prescription uploaded via mobile scan",
      image: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=400&q=80",
    };

    setPrescriptions([newRx, ...prescriptions]);
    setUploadModalOpen(false);
    setRxNotes("");
  };

  const visiblePets = pets.filter((pet) => {
    const isArchived = pet.status !== "Active";
    const matchesTab = activeTab === "active" ? !isArchived : isArchived;
    const matchesSearch =
      pet.name.toLowerCase().includes(search.toLowerCase()) ||
      pet.breed.toLowerCase().includes(search.toLowerCase());
    const matchesSpecies = speciesFilter === "All" || pet.species === speciesFilter;
    return matchesTab && matchesSearch && matchesSpecies;
  });

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            My Pets Family
          </h2>
          <p className="text-muted text-sm mt-1">
            Registered companion animal profiles, identification, and verified care history.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setUploadModalOpen(true)}
            leftIcon={<Upload size={16} />}
          >
            Upload Rx
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setAddModalOpen(true)}
            leftIcon={<Plus size={16} />}
          >
            Add New Pet
          </Button>
        </div>
      </div>

      {/* Filter and View Toggle */}
      <div className="bg-white p-4 rounded-2xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        {/* Active vs Archived */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("active")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeTab === "active"
                ? "bg-oxford text-white shadow-sm"
                : "text-muted hover:text-oxford hover:bg-soft-white"
            }`}
          >
            Active Pets ({pets.filter((p) => p.status === "Active").length})
          </button>
          <button
            onClick={() => setActiveTab("archived")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeTab === "archived"
                ? "bg-oxford text-white shadow-sm"
                : "text-muted hover:text-oxford hover:bg-soft-white"
            }`}
          >
            Archived & Transferred ({pets.filter((p) => p.status !== "Active").length})
          </button>
        </div>

        {/* Search & Species */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-oxford/40" />
            <input
              type="text"
              placeholder="Search by name or breed..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-1.5 rounded-xl border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <select
            value={speciesFilter}
            onChange={(e) => setSpeciesFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-line text-xs sm:text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
          >
            <option value="All">All Species</option>
            <option value="Dog">Dogs</option>
            <option value="Cat">Cats</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>

      {/* Pets Grid */}
      {visiblePets.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-line">
          <PawPrint className="w-12 h-12 text-muted mx-auto mb-3 opacity-30" />
          <h3 className="text-lg font-bold text-oxford">No companion animal profiles found</h3>
          <p className="text-sm text-muted mt-1">Register a new pet to unlock health vault tracking</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visiblePets.map((pet) => (
            <div
              key={pet.id}
              className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group"
            >
              {/* Pet Photo Header */}
              <div className="relative h-56 w-full bg-soft-white overflow-hidden">
                <Image
                  src={pet.image}
                  alt={pet.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-4 left-4">
                  <Pill color={pet.status === "Active" ? "green" : "yellow"} size="sm">
                    {pet.status}
                  </Pill>
                </div>
                <div className="absolute top-4 right-4">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/95 text-oxford shadow-sm">
                    {petAge(pet.dob)}
                  </span>
                </div>
              </div>

              {/* Pet Info Body */}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-heading font-black text-oxford text-2xl group-hover:text-deep-sky transition-colors">
                      {pet.name}
                    </h3>
                    <Badge color="oxford" variant="outline">{pet.gender}</Badge>
                  </div>
                  <p className="text-sm font-semibold text-deep-sky mb-3">
                    {pet.species} • {pet.breed}
                  </p>

                  <div className="space-y-2 text-xs text-muted bg-soft-white p-3.5 rounded-2xl border border-line">
                    <p>
                      <strong className="text-oxford">Distinctive Marks:</strong> {pet.marks}
                    </p>
                    {pet.notes && (
                      <p>
                        <strong className="text-oxford">Care Notes:</strong> {pet.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 pt-4 border-t border-line flex items-center justify-between gap-2">
                  <Link href="/portal/medical-records" className="flex-1">
                    <Button variant="secondary" size="sm" fullWidth className="flex items-center justify-center gap-1.5">
                      <FileText size={14} /> Medical Vault
                    </Button>
                  </Link>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setSelectedPet(pet)}
                  >
                    View Card
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add New Pet Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Register New Companion Animal"
        size="md"
      >
        <form onSubmit={handleAddPet} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Pet Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Milo"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Species *</label>
              <select
                value={newSpecies}
                onChange={(e) => setNewSpecies(e.target.value as "Dog" | "Cat" | "Other")}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
              >
                <option value="Dog">Dog</option>
                <option value="Cat">Cat</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Breed *</label>
              <input
                type="text"
                required
                placeholder="e.g. Golden Retriever"
                value={newBreed}
                onChange={(e) => setNewBreed(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Gender *</label>
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Date of Birth (or approximate) *</label>
            <input
              type="date"
              required
              value={newDob}
              onChange={(e) => setNewDob(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Color & Identifying Marks</label>
            <input
              type="text"
              placeholder="e.g. Honey-gold coat, white chest patch, blue microchip tag"
              value={newMarks}
              onChange={(e) => setNewMarks(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Special Dietary / Medical Notes</label>
            <textarea
              rows={3}
              placeholder="Allergies, sensitive stomach, routine medications, personality..."
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Register Pet
            </Button>
          </div>
        </form>
      </Modal>

      {/* Prescription Upload Modal */}
      <Modal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Veterinary Prescription (S3 Vault)"
        size="md"
      >
        <form onSubmit={handleUploadRx} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Select Patient *</label>
            <select
              value={rxPetId}
              onChange={(e) => setRxPetId(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
            >
              {pets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.species} · {p.breed})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Issuing Clinic / Vet Surgeon *</label>
            <input
              type="text"
              required
              value={rxClinic}
              onChange={(e) => setRxClinic(e.target.value)}
              placeholder="Pawfect Veterinary Clinic / Dr. Raneth Perera"
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Prescription Date *</label>
            <input
              type="date"
              required
              value={rxDate}
              onChange={(e) => setRxDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          {/* S3 Dropzone simulation */}
          <div className="border-2 border-dashed border-deep-sky/40 bg-deep-sky/5 rounded-2xl p-6 text-center">
            <Upload className="w-8 h-8 text-deep-sky mx-auto mb-2" />
            <p className="text-xs font-bold text-oxford">Drag & drop prescription photo / PDF</p>
            <p className="text-[11px] text-muted mt-1">Direct upload via AWS S3 Pre-signed URL</p>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Instructions & Dosage Notes</label>
            <textarea
              rows={2}
              value={rxNotes}
              onChange={(e) => setRxNotes(e.target.value)}
              placeholder="e.g. Cetirizine 10mg once daily with food for 7 days"
              className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setUploadModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Save to Medical Vault
            </Button>
          </div>
        </form>
      </Modal>

      {/* Pet Card View Modal */}
      {selectedPet && (
        <Modal
          open={!!selectedPet}
          onClose={() => setSelectedPet(null)}
          title={`${selectedPet.name}'s Official Pet Card`}
          size="md"
        >
          <div className="space-y-4">
            <div className="relative h-48 w-full rounded-2xl overflow-hidden">
              <Image src={selectedPet.image} alt={selectedPet.name} fill className="object-cover" />
            </div>

            <div className="bg-cream/50 p-4 rounded-2xl border border-cream space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Registered Name:</span>
                <span className="font-bold text-oxford">{selectedPet.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Species & Breed:</span>
                <span className="font-bold text-oxford">{selectedPet.species} · {selectedPet.breed}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Birth Date / Age:</span>
                <span className="font-bold text-oxford">{selectedPet.dob} ({petAge(selectedPet.dob)})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Gender:</span>
                <span className="font-bold text-oxford">{selectedPet.gender}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Identification:</span>
                <span className="font-bold text-oxford">{selectedPet.marks}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Status:</span>
                <Badge color="success">{selectedPet.status}</Badge>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                onClick={() => {
                  alert(`Ownership transfer workflow initiated for ${selectedPet.name}`);
                  setSelectedPet(null);
                }}
                className="text-xs font-bold text-red-600 hover:underline"
              >
                Transfer Ownership
              </button>
              <Button variant="primary" size="sm" onClick={() => setSelectedPet(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
