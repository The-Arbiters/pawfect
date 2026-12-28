"use client";

import { BadgeCheck, Building2, FileText, Upload } from "lucide-react";
import { validateCredentialFile } from "@/lib/api/onboarding";

interface CredentialFieldsProps {
  isMerchant: boolean;
  businessName: string;
  onBusinessNameChange: (value: string) => void;
  regNumber: string;
  onRegNumberChange: (value: string) => void;
  file: File | null;
  onFileChange: (file: File | null) => void;
  onError: (message: string | null) => void;
}

/** Business details and licence upload, used at signup and when applying later. */
export default function CredentialFields({
  isMerchant,
  businessName,
  onBusinessNameChange,
  regNumber,
  onRegNumberChange,
  file,
  onFileChange,
  onError,
}: CredentialFieldsProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    const error = selected ? validateCredentialFile(selected) : null;
    if (error) e.target.value = "";
    onError(error);
    onFileChange(error ? null : selected);
  };

  return (
    <>
      <div>
        <label
          htmlFor="credential-business"
          className="text-xs font-bold text-oxford block mb-1"
        >
          Clinic / Studio / Store Name
        </label>
        <div className="relative">
          <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-oxford/40" />
          <input
            id="credential-business"
            type="text"
            value={businessName}
            onChange={(e) => onBusinessNameChange(e.target.value)}
            placeholder={
              isMerchant
                ? "e.g., PawSupply Lanka Pvt Ltd"
                : "e.g., Colombo Pet Care Centre"
            }
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-line bg-white text-xs text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="credential-reg"
          className="text-xs font-bold text-oxford block mb-1"
        >
          License / Registration Number
        </label>
        <div className="relative">
          <BadgeCheck className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-oxford/40" />
          <input
            id="credential-reg"
            type="text"
            value={regNumber}
            onChange={(e) => onRegNumberChange(e.target.value)}
            placeholder="e.g., SLVA-2024-1234 or BR-99812"
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-line bg-white text-xs text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="credential-file"
          className="text-xs font-bold text-oxford block mb-1"
        >
          Upload License / Certificate * (PDF, JPG, PNG, WebP · Max
          5 MB)
        </label>
        <label
          htmlFor="credential-file"
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-oxford/30 bg-white hover:border-deep-sky cursor-pointer transition-colors"
        >
          {file ? (
            <FileText className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <Upload className="w-5 h-5 text-deep-sky shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-oxford truncate">
              {file
                ? file.name
                : "Choose credential document..."}
            </p>
            <p className="text-[11px] text-muted">
              {file
                ? `${(file.size / 1024).toFixed(1)} KB · Ready to upload`
                : "Encrypted & stored securely in Amazon S3"}
            </p>
          </div>
          <input
            id="credential-file"
            type="file"
            accept=".pdf,image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>
    </>
  );
}
