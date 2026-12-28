"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Clock } from "lucide-react";
import CredentialFields from "@/components/features/onboarding/CredentialFields";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { errorMessage } from "@/lib/api/client";
import { submitCredentialApplication } from "@/lib/api/onboarding";
import type { RequestedApprovalRole } from "@/lib/types/governance";

const ROLES: { id: RequestedApprovalRole; label: string }[] = [
  { id: "VET", label: "Veterinary Surgeon" },
  { id: "GROOMER", label: "Pet Groomer" },
  { id: "SITTER", label: "Pet Sitter / Walker" },
  { id: "TRAINER", label: "Pet Behavior Trainer" },
  { id: "MERCHANT", label: "Pet Supply Merchant" },
];

export default function ApplyPage() {
  const { user } = useAuth();
  const [role, setRole] = useState<RequestedApprovalRole>("VET");
  const [businessName, setBusinessName] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Upload your licence or certificate to apply.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await submitCredentialApplication({
        applicantName: user?.fullName ?? "",
        requestedRole: role,
        businessOrClinicName: businessName.trim(),
        licenseOrRegNumber: regNumber.trim(),
        credentialFile: file,
      });
      setSubmitted(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-3xl border border-line shadow-sm p-8 text-center space-y-4">
        <Clock className="w-10 h-10 mx-auto text-amber-600" />
        <h2 className="text-xl font-black font-heading text-oxford">Application submitted</h2>
        <p className="text-sm text-muted">
          An administrator will review your documents. Your new portal unlocks once you are approved.
        </p>
        <Link href="/portal" className="text-sm font-bold text-oxford hover:underline">
          Back to my portal
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
          Become a Pawfect Provider
        </h2>
        <p className="text-muted text-sm mt-1">
          Apply for a professional or merchant portal, or apply again after a rejection.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl p-6 border border-line shadow-sm space-y-4"
      >
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label htmlFor="apply-role" className="text-xs font-bold text-oxford block mb-1">
            I am applying as a *
          </label>
          <select
            id="apply-role"
            value={role}
            onChange={(e) => setRole(e.target.value as RequestedApprovalRole)}
            className="w-full px-4 py-2.5 rounded-2xl border border-line bg-white text-sm text-oxford"
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <CredentialFields
          isMerchant={role === "MERCHANT"}
          businessName={businessName}
          onBusinessNameChange={setBusinessName}
          regNumber={regNumber}
          onRegNumberChange={setRegNumber}
          file={file}
          onFileChange={setFile}
          onError={setError}
        />
        <Button type="submit" loading={submitting} fullWidth>
          Submit application
        </Button>
      </form>
    </div>
  );
}
