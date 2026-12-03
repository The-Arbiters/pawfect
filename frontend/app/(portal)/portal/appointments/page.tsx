"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  RefreshCw,
  Star,
  ChevronRight,
  User,
  Shield,
  FileText,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import {
  serviceProviders,
  initialAppointments,
  AppointmentRecord,
  AppointmentStatus,
} from "@/lib/data/appointments";
import { initialPets } from "@/lib/data/pets";

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>(initialAppointments);
  const [activeTab, setActiveTab] = useState<"Upcoming" | "Completed" | "Cancelled">("Upcoming");
  const [search, setSearch] = useState("");

  // Booking Wizard Modal
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingStep, setBookingStep] = useState(1);
  const [selectedProviderId, setSelectedProviderId] = useState(serviceProviders[0].id);
  const [selectedService, setSelectedService] = useState(serviceProviders[0].services[0].name);
  const [selectedPetId, setSelectedPetId] = useState(initialPets[0].id);
  const [selectedDate, setSelectedDate] = useState("2025-07-10");
  const [selectedTime, setSelectedTime] = useState("10:00 AM");
  const [bookingReason, setBookingReason] = useState("");
  const [bookingNotes, setBookingNotes] = useState("");

  // Reschedule & Review Modal
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [activeApt, setActiveApt] = useState<AppointmentRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("2025-07-15");
  const [rescheduleTime, setRescheduleTime] = useState("02:30 PM");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  const handleCreateBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const provider = serviceProviders.find((p) => p.id === selectedProviderId)!;
    const newApt: AppointmentRecord = {
      id: Date.now(),
      reference: `PAW-${Date.now().toString().slice(-6)}`,
      petId: selectedPetId,
      providerId: selectedProviderId,
      service: selectedService,
      date: selectedDate,
      time: selectedTime,
      location: `${provider.town}, ${provider.district}`,
      status: "Confirmed",
      reason: bookingReason || "Routine consultation",
      notes: bookingNotes,
      created: "Today",
    };

    setAppointments([newApt, ...appointments]);
    setBookingModalOpen(false);
    setBookingStep(1);
    setBookingReason("");
    setBookingNotes("");
  };

  const handleRescheduleSubmit = () => {
    if (!activeApt) return;
    setAppointments(
      appointments.map((a) =>
        a.id === activeApt.id
          ? { ...a, date: rescheduleDate, time: rescheduleTime, status: "Confirmed" }
          : a
      )
    );
    setRescheduleModalOpen(false);
  };

  const handleCancelApt = (id: number) => {
    if (confirm("Are you sure you want to cancel this appointment?")) {
      setAppointments(
        appointments.map((a) => (a.id === id ? { ...a, status: "Cancelled" } : a))
      );
    }
  };

  const filteredAppointments = appointments.filter((apt) => {
    const isUpcoming = apt.status === "Confirmed" || apt.status === "Pending";
    const isCompleted = apt.status === "Completed";
    const isCancelled = apt.status === "Cancelled" || apt.status === "Rejected";

    const matchesTab =
      activeTab === "Upcoming" ? isUpcoming : activeTab === "Completed" ? isCompleted : isCancelled;

    const provider = serviceProviders.find((p) => p.id === apt.providerId);
    const pet = initialPets.find((p) => p.id === apt.petId);

    const matchesSearch =
      apt.service.toLowerCase().includes(search.toLowerCase()) ||
      (provider && provider.name.toLowerCase().includes(search.toLowerCase())) ||
      (pet && pet.name.toLowerCase().includes(search.toLowerCase()));

    return matchesTab && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Appointments & Care Visits
          </h2>
          <p className="text-muted text-sm mt-1">
            Schedule conflict-free appointments with verified vets, groomers, sitters, and trainers.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setBookingStep(1);
            setBookingModalOpen(true);
          }}
          leftIcon={<Plus size={16} />}
        >
          Book New Appointment
        </Button>
      </div>

      {/* Tabs and Search */}
      <div className="bg-white p-4 rounded-2xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-2">
          {(["Upcoming", "Completed", "Cancelled"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                activeTab === tab
                  ? "bg-oxford text-white shadow-sm"
                  : "text-muted hover:text-oxford hover:bg-soft-white"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-oxford/40" />
          <input
            type="text"
            placeholder="Search provider, service, pet..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 rounded-xl border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>
      </div>

      {/* Appointments List */}
      {filteredAppointments.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-line">
          <Calendar className="w-12 h-12 text-muted mx-auto mb-3 opacity-30" />
          <h3 className="text-lg font-bold text-oxford">No appointments in this view</h3>
          <p className="text-sm text-muted mt-1">Ready to schedule a health visit or grooming session?</p>
          <Button
            variant="primary"
            size="sm"
            className="mt-4"
            onClick={() => setBookingModalOpen(true)}
          >
            Book Appointment
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAppointments.map((apt) => {
            const provider = serviceProviders.find((p) => p.id === apt.providerId) || serviceProviders[0];
            const pet = initialPets.find((p) => p.id === apt.petId) || initialPets[0];

            return (
              <div
                key={apt.id}
                className="bg-white rounded-3xl p-6 border border-line shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                {/* Left Info */}
                <div className="flex items-start gap-4">
                  <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-line">
                    <Image src={provider.image} alt={provider.name} fill className="object-cover" />
                  </div>

                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-deep-sky uppercase tracking-wider">
                        {provider.category}
                      </span>
                      <span>•</span>
                      <span className="text-xs text-muted font-mono">{apt.reference}</span>
                      <Pill
                        color={
                          apt.status === "Confirmed"
                            ? "green"
                            : apt.status === "Pending"
                            ? "yellow"
                            : apt.status === "Completed"
                            ? "blue"
                            : "red"
                        }
                        size="sm"
                      >
                        {apt.status}
                      </Pill>
                    </div>

                    <h3 className="font-heading font-bold text-oxford text-lg leading-tight">
                      {apt.service} with {provider.name}
                    </h3>

                    <p className="text-xs text-muted mt-1">
                      Patient: <strong className="text-oxford">{pet.name}</strong> ({pet.species} · {pet.breed})
                    </p>

                    <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted">
                      <span className="flex items-center gap-1 font-semibold text-oxford">
                        <Calendar size={14} className="text-deep-sky" />
                        {apt.date}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-oxford">
                        <Clock size={14} className="text-deep-sky" />
                        {apt.time}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={14} className="text-muted" />
                        {apt.location}
                      </span>
                    </div>

                    {apt.notes && (
                      <p className="text-xs text-muted bg-soft-white px-3 py-1.5 rounded-xl border border-line mt-3">
                        <strong>Notes:</strong> {apt.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-4 md:pt-0">
                  {apt.status === "Confirmed" || apt.status === "Pending" ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActiveApt(apt);
                          setRescheduleModalOpen(true);
                        }}
                      >
                        Reschedule
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => handleCancelApt(apt.id)}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : apt.status === "Completed" ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Star size={14} />}
                      onClick={() => {
                        setActiveApt(apt);
                        setReviewModalOpen(true);
                      }}
                    >
                      Leave Review
                    </Button>
                  ) : (
                    <span className="text-xs font-semibold text-red-500">Booking Inactive</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking Wizard Modal */}
      <Modal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        title="Schedule Care Appointment"
        size="lg"
      >
        <form onSubmit={handleCreateBooking} className="space-y-4">
          {/* Step 1: Provider selection */}
          {bookingStep === 1 && (
            <div className="space-y-3">
              <p className="text-xs text-muted">Step 1 of 3: Select certified professional</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                {serviceProviders.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedProviderId(p.id);
                      setSelectedService(p.services[0].name);
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      selectedProviderId === p.id
                        ? "border-deep-sky bg-deep-sky/5 shadow-sm"
                        : "border-line hover:border-deep-sky/50 bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className="relative w-10 h-10 rounded-full overflow-hidden shrink-0">
                        <Image src={p.image} alt={p.name} fill className="object-cover" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-oxford leading-tight">{p.name}</p>
                        <p className="text-xs text-deep-sky">{p.category}</p>
                      </div>
                    </div>
                    <p className="text-xs text-muted line-clamp-1">{p.town}, {p.district}</p>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="primary" size="sm" type="button" onClick={() => setBookingStep(2)}>
                  Next: Select Service <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Service & Pet */}
          {bookingStep === 2 && (
            <div className="space-y-4">
              <p className="text-xs text-muted">Step 2 of 3: Service & Companion Patient</p>

              <div>
                <label className="text-xs font-bold text-oxford block mb-1">Select Service</label>
                <div className="space-y-2">
                  {serviceProviders
                    .find((p) => p.id === selectedProviderId)
                    ?.services.map((s) => (
                      <div
                        key={s.name}
                        onClick={() => setSelectedService(s.name)}
                        className={`p-3 rounded-2xl border cursor-pointer flex justify-between items-center ${
                          selectedService === s.name
                            ? "border-deep-sky bg-deep-sky/5 shadow-sm"
                            : "border-line bg-white"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold text-oxford">{s.name}</p>
                          <p className="text-xs text-muted">{s.description} • {s.duration}</p>
                        </div>
                        <span className="font-bold text-oxford text-sm">LKR {s.price.toLocaleString()}</span>
                      </div>
                    ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-oxford block mb-1">Select Pet *</label>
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

              <div className="flex justify-between pt-2">
                <Button variant="ghost" size="sm" type="button" onClick={() => setBookingStep(1)}>
                  Back
                </Button>
                <Button variant="primary" size="sm" type="button" onClick={() => setBookingStep(3)}>
                  Next: Schedule Time <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Date, Time & Reason */}
          {bookingStep === 3 && (
            <div className="space-y-4">
              <p className="text-xs text-muted">Step 3 of 3: Date, Time & Clinical Reason</p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-oxford block mb-1">Appointment Date *</label>
                  <input
                    type="date"
                    required
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-oxford block mb-1">Time Slot *</label>
                  <select
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white focus:outline-none focus:ring-2 focus:ring-deep-sky"
                  >
                    <option value="09:00 AM">09:00 AM</option>
                    <option value="10:30 AM">10:30 AM</option>
                    <option value="02:00 PM">02:00 PM</option>
                    <option value="03:30 PM">03:30 PM</option>
                    <option value="05:00 PM">05:00 PM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-oxford block mb-1">Reason for Visit *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annual vaccination booster / skin allergy check"
                  value={bookingReason}
                  onChange={(e) => setBookingReason(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-oxford block mb-1">Special Instructions / Symptoms</label>
                <textarea
                  rows={2}
                  placeholder="Any behavioral quirks, medications currently taken, or specific questions..."
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                />
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="ghost" size="sm" type="button" onClick={() => setBookingStep(2)}>
                  Back
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Confirm & Lock Booking
                </Button>
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* Reschedule Modal */}
      {activeApt && (
        <Modal
          open={rescheduleModalOpen}
          onClose={() => setRescheduleModalOpen(false)}
          title={`Reschedule ${activeApt.service}`}
          size="md"
        >
          <div className="space-y-4">
            <p className="text-xs text-muted">
              Choose a new available slot with the care provider. Existing slot will be freed.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-oxford block mb-1">New Date</label>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-oxford block mb-1">New Time</label>
                <select
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white"
                >
                  <option value="09:30 AM">09:30 AM</option>
                  <option value="11:00 AM">11:00 AM</option>
                  <option value="02:30 PM">02:30 PM</option>
                  <option value="04:00 PM">04:00 PM</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setRescheduleModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleRescheduleSubmit}>
                Confirm Reschedule
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Immutable Review Modal */}
      {activeApt && (
        <Modal
          open={reviewModalOpen}
          onClose={() => setReviewModalOpen(false)}
          title="Submit Verified Client Review"
          size="md"
        >
          <div className="space-y-4">
            <div className="p-3 rounded-2xl bg-cream/60 border border-cream text-xs text-oxford">
              🛡️ <strong>Tamper-Proof Review:</strong> Verified appointment review permanently linked to provider ledger.
            </div>

            <div>
              <label className="text-xs font-bold text-oxford block mb-1.5">Rating (1 to 5 Stars)</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1"
                  >
                    <Star
                      size={24}
                      className={star <= reviewRating ? "fill-amber-400 text-amber-400" : "text-line"}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Your Detailed Feedback</label>
              <textarea
                rows={3}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="How was the handling, punctuality, and diagnosis advice?..."
                className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setReviewModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  alert("Review submitted successfully to provider public ledger!");
                  setReviewModalOpen(false);
                }}
              >
                Submit Immutable Review
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
