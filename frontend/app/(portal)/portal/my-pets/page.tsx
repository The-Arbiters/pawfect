"use client";

import { useEffect, useState } from "react";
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
import Skeleton from "@/components/ui/Skeleton";
import { initialPrescriptions, Prescription } from "@/lib/data/pets";
import { useToast } from "@/lib/context/ToastContext";
import {
  type Pet,
  type PetInput,
  type Species,
  type Gender,
  listMyPets,
  createPet,
  updatePet,
  archivePet,
  restorePet,
} from "@/lib/api/pets";

/** Age from a YYYY-MM-DD date of birth, using today's date. */
export function petAge(dob: string) {
  const birth = new Date(dob);
  if (!dob || isNaN(birth.getTime())) return "Age unknown";
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  const beforeBirthday =
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) years -= 1;
  return years <= 0 ? "Under 1 year" : `${years} ${years === 1 ? "year" : "years"}`;
}

const todayIso = () => new Date().toISOString().slice(0, 10);
const splitList = (value: string) =>
  value.split(",").map((s) => s.trim()).filter(Boolean);

// Signed S3 URLs aren't in next.config remotePatterns, so skip Next's optimiser for them.
const isS3Url = (url: string) => url.includes(".amazonaws.com");

type MockPrescription = Omit<Prescription, "petId"> & { petId: string | number };

export default function MyPetsPage() {
  const { addToast } = useToast();
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [prescriptions, setPrescriptions] = useState<MockPrescription[]>(initialPrescriptions);
  const [activeTab, setActiveTab] = useState<"active" | "archived">("active");
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("All");

  // Selected pet for detailed profile view
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Pet | null>(null);

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // Add / Edit Pet Form State (editingId = null means "add")
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newSpecies, setNewSpecies] = useState<Species>("Dog");
  const [newBreed, setNewBreed] = useState("");
  const [newDob, setNewDob] = useState("");
  const [newGender, setNewGender] = useState<Gender>("Male");
  const [newWeight, setNewWeight] = useState("");
  const [newColour, setNewColour] = useState("");
  const [newMarks, setNewMarks] = useState("");
  const [newMicrochip, setNewMicrochip] = useState("");
  const [newAllergies, setNewAllergies] = useState("");
  const [newConditions, setNewConditions] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newPhoto, setNewPhoto] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Prescription Upload State (mock until the prescription part is built)
  const [rxPetId, setRxPetId] = useState("");
  const [rxClinic, setRxClinic] = useState("Pawfect Veterinary Clinic");
  const [rxDate, setRxDate] = useState("2025-06-20");
  const [rxNotes, setRxNotes] = useState("");

  const loadPets = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setPets(await listMyPets());
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load your pets");
    } finally {
      setLoading(false);
    }
  };

  // First load: `loading` already starts as true, so only set state when the request finishes.
  useEffect(() => {
    let cancelled = false;
    listMyPets()
      .then((data) => !cancelled && setPets(data))
      .catch((err) => !cancelled && setLoadError(err instanceof Error ? err.message : "Could not load your pets"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setNewName("");
    setNewSpecies("Dog");
    setNewBreed("");
    setNewDob("");
    setNewGender("Male");
    setNewWeight("");
    setNewColour("");
    setNewMarks("");
    setNewMicrochip("");
    setNewAllergies("");
    setNewConditions("");
    setNewNotes("");
    setNewPhoto(null);
    setFormError(null);
  };

  const openAddModal = () => {
    resetForm();
    setAddModalOpen(true);
  };

  const openEditModal = (pet: Pet) => {
    resetForm();
    setEditingId(pet.id);
    setNewName(pet.name);
    setNewSpecies(pet.species);
    setNewBreed(pet.breed);
    setNewDob(pet.dob);
    setNewGender(pet.gender);
    setNewWeight(pet.weightKg != null ? String(pet.weightKg) : "");
    setNewColour(pet.colour);
    setNewMarks(pet.marks);
    setNewMicrochip(pet.microchipId);
    setNewAllergies(pet.allergies.join(", "));
    setNewConditions(pet.conditions.join(", "));
    setNewNotes(pet.notes);
    setSelectedPet(null);
    setAddModalOpen(true);
  };

  const replacePet = (updated: Pet) =>
    setPets((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));

  const handleSavePet = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newName.trim() || !newBreed.trim()) {
      setFormError("Name and breed are required.");
      return;
    }
    if (newDob && newDob > todayIso()) {
      setFormError("Date of birth can't be in the future.");
      return;
    }
    const weight = newWeight.trim() ? Number(newWeight) : undefined;
    if (weight !== undefined && (isNaN(weight) || weight <= 0 || weight > 200)) {
      setFormError("Weight must be a number between 0 and 200 kg.");
      return;
    }

    const input: PetInput = {
      name: newName,
      species: newSpecies,
      breed: newBreed,
      dob: newDob,
      gender: newGender,
      weightKg: weight,
      colour: newColour,
      marks: newMarks,
      microchipId: newMicrochip,
      allergies: splitList(newAllergies),
      conditions: splitList(newConditions),
      notes: newNotes,
    };

    setSaving(true);
    try {
      if (editingId) {
        replacePet(await updatePet(editingId, input, newPhoto));
        addToast(`${input.name}'s profile was updated`, "success");
      } else {
        const created = await createPet(input, newPhoto);
        setPets((prev) => [created, ...prev]);
        addToast(`${created.name} was registered`, "success");
      }
      setAddModalOpen(false);
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save the pet");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      replacePet(await archivePet(archiveTarget.id));
      addToast(`${archiveTarget.name} was moved to Archived`, "info");
      setArchiveTarget(null);
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Could not archive the pet", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (pet: Pet) => {
    try {
      replacePet(await restorePet(pet.id));
      addToast(`${pet.name} is active again`, "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Could not restore the pet", "error");
    }
  };

  const handleUploadRx = (e: React.FormEvent) => {
    e.preventDefault();
    const newRx: MockPrescription = {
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
            onClick={openAddModal}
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
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-white rounded-3xl overflow-hidden border border-line p-0">
              <Skeleton className="h-56 w-full rounded-none" />
              <div className="p-6">
                <Skeleton variant="text" lines={3} />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-line">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-oxford">Couldn&apos;t load your pets</h3>
          <p className="text-sm text-muted mt-1">{loadError}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={loadPets}>
            Try again
          </Button>
        </div>
      ) : visiblePets.length === 0 ? (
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
                  unoptimized={isS3Url(pet.image)}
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
                <div className="absolute bottom-4 right-4 flex gap-2">
                  <button
                    type="button"
                    aria-label={`Edit ${pet.name}`}
                    onClick={() => openEditModal(pet)}
                    className="p-2 rounded-full bg-white/95 text-oxford shadow-sm hover:text-deep-sky"
                  >
                    <Edit size={14} />
                  </button>
                  {pet.status === "Active" ? (
                    <button
                      type="button"
                      aria-label={`Archive ${pet.name}`}
                      onClick={() => setArchiveTarget(pet)}
                      className="p-2 rounded-full bg-white/95 text-red-600 shadow-sm hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : pet.status === "Archived" ? (
                    <button
                      type="button"
                      aria-label={`Restore ${pet.name}`}
                      onClick={() => handleRestore(pet)}
                      className="p-2 rounded-full bg-white/95 text-green-700 shadow-sm hover:bg-green-50"
                    >
                      <CheckCircle size={14} />
                    </button>
                  ) : null}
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
                      <strong className="text-oxford">Distinctive Marks:</strong>{" "}
                      {pet.marks || "No special marks recorded"}
                    </p>
                    {pet.allergies.length > 0 && (
                      <p>
                        <strong className="text-oxford">Allergies:</strong> {pet.allergies.join(", ")}
                      </p>
                    )}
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
        onClose={() => !saving && setAddModalOpen(false)}
        title={editingId ? "Edit Pet Profile" : "Register New Companion Animal"}
        size="md"
      >
        <form onSubmit={handleSavePet} className="space-y-4">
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
                onChange={(e) => setNewSpecies(e.target.value as Species)}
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
                onChange={(e) => setNewGender(e.target.value as Gender)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Unknown">Unknown</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Date of Birth (or approximate)</label>
              <input
                type="date"
                max={todayIso()}
                value={newDob}
                onChange={(e) => setNewDob(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="e.g. 28.5"
                value={newWeight}
                onChange={(e) => setNewWeight(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Colour</label>
              <input
                type="text"
                placeholder="e.g. Golden"
                value={newColour}
                onChange={(e) => setNewColour(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Microchip ID</label>
              <input
                type="text"
                placeholder="e.g. MC-001234567"
                value={newMicrochip}
                onChange={(e) => setNewMicrochip(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Identifying Marks</label>
            <input
              type="text"
              placeholder="e.g. White chest patch, blue collar"
              value={newMarks}
              onChange={(e) => setNewMarks(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Allergies (comma separated)</label>
              <input
                type="text"
                placeholder="e.g. Chicken, Corn"
                value={newAllergies}
                onChange={(e) => setNewAllergies(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Conditions (comma separated)</label>
              <input
                type="text"
                placeholder="e.g. Hip dysplasia"
                value={newConditions}
                onChange={(e) => setNewConditions(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">
              Photo {editingId && "(leave empty to keep the current one)"}
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setNewPhoto(e.target.files?.[0] ?? null)}
              className="w-full text-sm text-oxford file:mr-3 file:px-4 file:py-2 file:rounded-xl file:border-0 file:bg-soft-white file:text-oxford file:font-bold"
            />
            <p className="text-[11px] text-muted mt-1">JPG or PNG, up to 5 MB. Stored privately in your vault.</p>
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

          {formError && (
            <p role="alert" className="text-sm font-semibold text-red-600">
              {formError}
            </p>
          )}

          <div className="pt-2 flex justify-end gap-3">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              disabled={saving}
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Register Pet"}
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
              required
              onChange={(e) => setRxPetId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
            >
              <option value="" disabled>
                Choose a pet
              </option>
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
              <Image
                src={selectedPet.image}
                alt={selectedPet.name}
                fill
                unoptimized={isS3Url(selectedPet.image)}
                className="object-cover"
              />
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
                <span className="font-bold text-oxford">
                  {selectedPet.dob ? `${selectedPet.dob} (${petAge(selectedPet.dob)})` : "Not recorded"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Gender:</span>
                <span className="font-bold text-oxford">{selectedPet.gender}</span>
              </div>
              {selectedPet.weightKg != null && (
                <div className="flex justify-between">
                  <span className="text-muted">Weight:</span>
                  <span className="font-bold text-oxford">{selectedPet.weightKg} kg</span>
                </div>
              )}
              {selectedPet.colour && (
                <div className="flex justify-between">
                  <span className="text-muted">Colour:</span>
                  <span className="font-bold text-oxford">{selectedPet.colour}</span>
                </div>
              )}
              {selectedPet.microchipId && (
                <div className="flex justify-between">
                  <span className="text-muted">Microchip ID:</span>
                  <span className="font-bold text-oxford">{selectedPet.microchipId}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted">Identification:</span>
                <span className="font-bold text-oxford">{selectedPet.marks || "Not recorded"}</span>
              </div>
              {selectedPet.conditions.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Conditions:</span>
                  <span className="font-bold text-oxford">{selectedPet.conditions.join(", ")}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted">Status:</span>
                <Badge color={selectedPet.status === "Active" ? "success" : "warning"}>
                  {selectedPet.status}
                </Badge>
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
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => openEditModal(selectedPet)}>
                  Edit
                </Button>
                <Button variant="primary" size="sm" onClick={() => setSelectedPet(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Archive Confirmation */}
      <Modal
        open={!!archiveTarget}
        onClose={() => !saving && setArchiveTarget(null)}
        title="Archive this pet?"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {archiveTarget?.name} will move to <strong>Archived &amp; Transferred</strong>. Their
            profile and records are kept, and you can restore them at any time.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" size="sm" disabled={saving} onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" disabled={saving} onClick={handleArchive}>
              {saving ? "Archiving..." : "Archive"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
