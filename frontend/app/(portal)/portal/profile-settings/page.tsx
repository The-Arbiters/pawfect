"use client";

import { useState } from "react";
import Image from "next/image";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Lock,
  Bell,
  Shield,
  Save,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { petPhotos } from "@/lib/data/common";

export default function ProfileSettingsPage() {
  const [name, setName] = useState("Lochana Perera");
  const [email, setEmail] = useState("lochana@pawfect.lk");
  const [phone, setPhone] = useState("+94 77 123 4567");
  const [address, setAddress] = useState("No 42, Flower Road, Colombo 07");
  const [emergencyContact, setEmergencyContact] = useState("+94 71 987 6543 (Kasun)");

  // Notifications
  const [smsReminders, setSmsReminders] = useState(true);
  const [emailDigest, setEmailDigest] = useState(true);
  const [vaccineAlerts, setVaccineAlerts] = useState(true);

  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Profile & Security Settings
        </h2>
        <p className="text-muted text-sm mt-1">
          Manage your pet parent credentials, emergency contacts, notification preferences, and privacy controls.
        </p>
      </div>

      {savedSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-semibold">
          <CheckCircle2 size={18} className="text-emerald-600" />
          Settings updated successfully!
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Personal Details Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm space-y-6">
          <div className="flex items-center gap-6 pb-6 border-b border-line">
            <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-deep-sky shrink-0">
              <Image src={petPhotos.hero} alt="Avatar" fill className="object-cover" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-oxford text-lg">{name}</h3>
              <p className="text-xs text-muted">Pet Parent · Colombo, Sri Lanka</p>
              <div className="mt-2">
                <Button variant="outline" size="xs" type="button">
                  Change Photo
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Full Legal Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Account Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Emergency Pet Contact</label>
              <input
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-oxford block mb-1">Primary Home Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>
        </div>

        {/* Notifications & Reminders Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-line shadow-sm space-y-4">
          <h3 className="font-heading font-bold text-oxford text-lg mb-2">Notification & Clinical Alerts</h3>
          <div className="space-y-3">
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-soft-white border border-line cursor-pointer">
              <div>
                <span className="text-sm font-bold text-oxford block">Vaccination & Booster Alerts</span>
                <span className="text-xs text-muted">Receive SMS and push notifications 14 days before due date</span>
              </div>
              <input
                type="checkbox"
                checked={vaccineAlerts}
                onChange={(e) => setVaccineAlerts(e.target.checked)}
                className="w-4 h-4 rounded text-oxford focus:ring-deep-sky"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-soft-white border border-line cursor-pointer">
              <div>
                <span className="text-sm font-bold text-oxford block">Appointment Reminders</span>
                <span className="text-xs text-muted">24-hour and 2-hour appointment reminder alerts</span>
              </div>
              <input
                type="checkbox"
                checked={smsReminders}
                onChange={(e) => setSmsReminders(e.target.checked)}
                className="w-4 h-4 rounded text-oxford focus:ring-deep-sky"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-soft-white border border-line cursor-pointer">
              <div>
                <span className="text-sm font-bold text-oxford block">Monthly Pet Wellness Digest</span>
                <span className="text-xs text-muted">Customized nutrition and preventive care advice via email</span>
              </div>
              <input
                type="checkbox"
                checked={emailDigest}
                onChange={(e) => setEmailDigest(e.target.checked)}
                className="w-4 h-4 rounded text-oxford focus:ring-deep-sky"
              />
            </label>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end gap-3">
          <Button variant="primary" size="md" type="submit" leftIcon={<Save size={16} />}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
