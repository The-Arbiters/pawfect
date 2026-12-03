"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Building2,
  MapPin,
  Phone,
  Clock,
  ShieldCheck,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  Save,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { serviceProviders } from "@/lib/data/appointments";

export default function VetClinicServicesPage() {
  const provider = serviceProviders[0]; // Dr. Raneth Perera
  const [clinicName, setClinicName] = useState("Pawfect Veterinary Clinic");
  const [regNo, setRegNo] = useState("SLVA-REG-2018-8492");
  const [location, setLocation] = useState("Colombo 07, Western Province");
  const [phone, setPhone] = useState("+94 11 245 6789");
  const [services, setServices] = useState(provider.services);
  const [addServiceModal, setAddServiceModal] = useState(false);
  const [saved, setSaved] = useState(false);

  // New Service
  const [sName, setSName] = useState("");
  const [sDesc, setSDesc] = useState("");
  const [sDuration, setSDuration] = useState("30 min");
  const [sPrice, setSPrice] = useState(4500);

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;
    setServices([...services, { name: sName, description: sDesc, duration: sDuration, price: sPrice }]);
    setAddServiceModal(false);
    setSName("");
    setSDesc("");
  };

  const handleSaveClinic = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Clinic Details & Service Catalog
          </h2>
          <p className="text-muted text-sm mt-1">
            Maintain your practice credentials, public profile, and consultation pricing.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setAddServiceModal(true)}
          leftIcon={<Plus size={16} />}
        >
          Add Service
        </Button>
      </div>

      {saved && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-semibold">
          <CheckCircle size={18} className="text-emerald-600" />
          Clinic profile updated and visible in public directory!
        </div>
      )}

      {/* Verification Banner */}
      <div className="bg-white rounded-3xl p-6 border border-line shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
            <ShieldCheck size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-bold text-oxford text-lg">{clinicName}</h3>
              <Badge color="success">Verified Practice</Badge>
            </div>
            <p className="text-xs text-muted mt-0.5">SLVA Registration: {regNo}</p>
          </div>
        </div>

        <span className="text-xs text-muted hidden sm:block">Status: Active & Inspected</span>
      </div>

      {/* Services List */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm space-y-4">
        <h3 className="font-heading font-bold text-oxford text-lg border-b border-line pb-3">
          Consultation & Procedure Fees
        </h3>

        <div className="divide-y divide-line">
          {services.map((s, idx) => (
            <div key={idx} className="py-4 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-heading font-bold text-oxford text-base">{s.name}</h4>
                  <Pill color="sky" size="sm">{s.duration}</Pill>
                </div>
                <p className="text-xs text-muted mt-1">{s.description}</p>
              </div>

              <div className="text-right shrink-0">
                <span className="font-black text-oxford text-base block">
                  LKR {s.price.toLocaleString()}
                </span>
                <span className="text-[11px] text-muted">Fixed clinical fee</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Clinic Info Form */}
      <form onSubmit={handleSaveClinic} className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm space-y-4">
        <h3 className="font-heading font-bold text-oxford text-lg border-b border-line pb-3">
          Contact & Location Details
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Clinic Name</label>
            <input
              type="text"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Direct Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-oxford block mb-1">Location Address</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Button variant="primary" size="md" type="submit" leftIcon={<Save size={16} />}>
            Save Clinic Information
          </Button>
        </div>
      </form>

      {/* Add Service Modal */}
      <Modal
        open={addServiceModal}
        onClose={() => setAddServiceModal(false)}
        title="Add New Clinical Service"
        size="md"
      >
        <form onSubmit={handleAddService} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Service Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Ultrasound Abdominal Scan"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Duration</label>
              <input
                type="text"
                value={sDuration}
                onChange={(e) => setSDuration(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Fee (LKR)</label>
              <input
                type="number"
                value={sPrice}
                onChange={(e) => setSPrice(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Description</label>
            <textarea
              rows={2}
              value={sDesc}
              onChange={(e) => setSDesc(e.target.value)}
              placeholder="What is included in this clinical session..."
              className="w-full px-4 py-2 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setAddServiceModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Add to Catalog
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
