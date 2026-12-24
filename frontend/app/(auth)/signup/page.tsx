"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  autoSignIn,
  confirmSignUp,
  resendSignUpCode,
  signIn,
  signUp,
} from "aws-amplify/auth";
import {
  Lock,
  Mail,
  User,
  Phone,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Upload,
  FileText,
  AlertCircle,
  Clock,
  KeyRound,
  Building2,
  BadgeCheck,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/lib/context/ToastContext";
import {
  submitCredentialApplication,
  validateCredentialFile,
  type SubmittedApprovalRecord,
} from "@/lib/api/onboarding";
import { petPhotos, Role } from "@/lib/data/common";
import {
  mapUiRoleToRequestedRole,
  normalizeE164Phone,
} from "@/lib/types/governance";

const roles: { id: Role; label: string; description: string }[] = [
  {
    id: "Pet parent",
    label: "Pet Parent",
    description: "Personal dashboard for pet records & care",
  },
  {
    id: "Veterinarian",
    label: "Veterinary Surgeon",
    description: "Practice dashboard & prescription management (Requires Admin Verification)",
  },
  {
    id: "Groomer",
    label: "Pet Groomer",
    description: "Professional grooming portfolio & appointments (Requires Admin Verification)",
  },
  {
    id: "Sitter",
    label: "Pet Sitter / Walker",
    description: "Sitting availability, bookings & owner updates (Requires Admin Verification)",
  },
  {
    id: "Trainer",
    label: "Pet Behavior Trainer",
    description: "Training schedules, courses & client notes (Requires Admin Verification)",
  },
  {
    id: "Merchant",
    label: "Pet Supply Merchant",
    description: "Store catalog, inventory & fulfillment (Requires Admin Verification)",
  },
];

type SignupStep = "form" | "confirm" | "retry-upload" | "pending-approval";

export default function SignupPage() {
  const router = useRouter();
  const { refreshAuth, logout } = useAuth();
  const { addToast } = useToast();

  const [step, setStep] = useState<SignupStep>("form");
  const [selectedRole, setSelectedRole] = useState<Role>("Pet parent");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [credentialFile, setCredentialFile] = useState<File | null>(null);
  const [agree, setAgree] = useState(true);

  const [otpCode, setOtpCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedApproval, setSubmittedApproval] =
    useState<SubmittedApprovalRecord | null>(null);

  const requestedRole = mapUiRoleToRequestedRole(selectedRole);
  const requiresVerification = requestedRole !== null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setCredentialFile(null);
      return;
    }

    const validationError = validateCredentialFile(file);
    if (validationError) {
      setError(validationError);
      setCredentialFile(null);
      e.target.value = "";
      return;
    }

    setCredentialFile(file);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!agree) {
      setError("You must accept the Terms of Care and Privacy Policy.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (requiresVerification) {
      if (!credentialFile) {
        setError(
          "Please upload your license, identity, or business credential document to apply as a service provider or merchant.",
        );
        return;
      }
      const fileError = validateCredentialFile(credentialFile);
      if (fileError) {
        setError(fileError);
        return;
      }
    }

    setIsLoading(true);
    const normalizedEmail = email.trim().toLowerCase();
    const e164Phone = normalizeE164Phone(phone);

    try {
      const userAttributes: Record<string, string> = {
        email: normalizedEmail,
        name: fullName.trim(),
      };
      if (e164Phone) {
        userAttributes.phone_number = e164Phone;
      }

      const result = await signUp({
        username: normalizedEmail,
        password,
        options: {
          userAttributes,
          autoSignIn: true,
        },
      });

      if (result.nextStep.signUpStep === "CONFIRM_SIGN_UP") {
        setStep("confirm");
        addToast(
          "Account created! Check your email for the 6-digit verification code.",
          "success",
        );
        return;
      }

      if (result.isSignUpComplete) {
        await finalizePostConfirmation();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to complete registration. Please check your details and try again.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const ensureSignedInAndGetUserId = async (): Promise<string> => {
    const normalizedEmail = email.trim().toLowerCase();

    try {
      await autoSignIn();
    } catch {
      try {
        await signIn({ username: normalizedEmail, password });
      } catch (signInErr: unknown) {
        const name = signInErr instanceof Error ? signInErr.name : "";
        if (name !== "UserAlreadyAuthenticatedException") {
          throw signInErr;
        }
      }
    }

    const state = await refreshAuth();
    if (!state.user) {
      throw new Error(
        "Your account was verified, but we could not start your session automatically. Please sign in and retry.",
      );
    }
    return state.user.userId;
  };

  const uploadCredentialsAndCreateApproval = async (userId: string) => {
    if (!requestedRole || !credentialFile) {
      throw new Error("Missing credential document or requested role.");
    }

    const record = await submitCredentialApplication({
      submittedByUserId: userId,
      applicantName: fullName,
      applicantEmail: email,
      applicantPhone: phone,
      requestedRole,
      businessOrClinicName: businessName,
      licenseOrRegNumber: regNumber,
      credentialFile,
    });

    setSubmittedApproval(record);
    setStep("pending-approval");
    addToast(
      "Credentials uploaded! Your application is pending System Administrator approval.",
      "success",
    );
  };

  const finalizePostConfirmation = async () => {
    const userId = await ensureSignedInAndGetUserId();

    if (!requiresVerification) {
      addToast("Welcome to Pawfect! Your account is ready.", "success");
      router.replace("/portal");
      return;
    }

    try {
      await uploadCredentialsAndCreateApproval(userId);
    } catch (uploadErr: unknown) {
      const message =
        uploadErr instanceof Error
          ? uploadErr.message
          : "We verified your email, but uploading your credentials failed. Please retry below.";
      setError(message);
      setStep("retry-upload");
    }
  };

  const handleConfirmOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      await confirmSignUp({
        username: normalizedEmail,
        confirmationCode: otpCode.trim(),
      });

      await finalizePostConfirmation();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Invalid or expired verification code. Please try again.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetryUpload = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const userId = await ensureSignedInAndGetUserId();
      await uploadCredentialsAndCreateApproval(userId);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Upload retry failed. Please check your connection and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError(null);
    setResendingCode(true);
    try {
      await resendSignUpCode({ username: email.trim().toLowerCase() });
      addToast("A fresh verification code was sent to your email.", "info");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resend code. Please try again.",
      );
    } finally {
      setResendingCode(false);
    }
  };

  return (
    <div className="w-full max-w-4xl bg-white rounded-3xl border border-line shadow-2xl overflow-hidden grid md:grid-cols-2 my-4">
      {/* Left Visual */}
      <div className="hidden md:flex flex-col justify-between p-8 bg-gradient-to-br from-oxford to-[#002f6c] text-white relative">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold mb-6 text-deep-sky border border-white/10">
            <ShieldCheck className="w-4 h-4" />
            Join the Pawfect Community
          </div>
          <h2 className="text-3xl font-black font-heading leading-tight mb-4 text-white">
            A safer, simpler ecosystem for pets and caregivers.
          </h2>
          <p className="text-white/70 text-sm leading-relaxed mb-6">
            Register your companion animals or submit your professional
            practice credentials for verified multi-tenant access.
          </p>

          <div className="space-y-3.5">
            {[
              "Automated vaccination & medication due reminders",
              "Direct digital prescription upload with encrypted S3 storage",
              "Mandatory admin verification for vets, groomers, trainers & merchants",
              "Compliant with Sri Lanka companion animal standards",
            ].map((feature) => (
              <div
                key={feature}
                className="flex items-center gap-2.5 text-xs text-white/90"
              >
                <CheckCircle2 className="w-4 h-4 text-deep-sky shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-6 mt-6 border-t border-white/10 flex items-center gap-3">
          <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-deep-sky">
            <Image
              src={petPhotos.puppy}
              alt="Puppy"
              fill
              className="object-cover"
            />
          </div>
          <div className="text-xs">
            <p className="font-bold text-white">Over 20,000+ Pets Protected</p>
            <p className="text-white/60">
              Island-wide care network in Sri Lanka
            </p>
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="p-8 sm:p-10 flex flex-col justify-center">
        {error && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: Registration Form */}
        {step === "form" && (
          <>
            <div className="mb-5">
              <h1 className="text-2xl font-black text-oxford font-heading">
                Create your account
              </h1>
              <p className="text-sm text-muted mt-1">
                Get started in less than 2 minutes
              </p>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              {/* Role Selector */}
              <div>
                <label
                  htmlFor="signup-role"
                  className="text-xs font-bold text-oxford block mb-1"
                >
                  I am joining as a *
                </label>
                <select
                  id="signup-role"
                  value={selectedRole}
                  onChange={(e) => {
                    setSelectedRole(e.target.value as Role);
                    setError(null);
                  }}
                  className="w-full px-4 py-2.5 rounded-2xl border border-line bg-soft-white text-sm font-semibold text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted mt-1">
                  {roles.find((r) => r.id === selectedRole)?.description}
                </p>
              </div>

              {/* Full Name */}
              <div>
                <label
                  htmlFor="signup-name"
                  className="text-xs font-bold text-oxford block mb-1"
                >
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Lochana Perera"
                    className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="signup-email"
                  className="text-xs font-bold text-oxford block mb-1"
                >
                  Email address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                  <input
                    id="signup-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="lochana@example.com"
                    className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label
                  htmlFor="signup-phone"
                  className="text-xs font-bold text-oxford block mb-1"
                >
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                  <input
                    id="signup-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+94 77 000 0000"
                    className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="signup-password"
                  className="text-xs font-bold text-oxford block mb-1"
                >
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                  <input
                    id="signup-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars (upper, lower, number, symbol)"
                    className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                  />
                </div>
              </div>

              {/* Conditional Provider / Merchant Verification Section */}
              {requiresVerification && (
                <div className="p-4 rounded-2xl bg-soft-white border border-deep-sky/30 space-y-3">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-deep-sky shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-oxford">
                        Admin Verification Credentials Required
                      </p>
                      <p className="text-muted mt-0.5">
                        Your requested role ({selectedRole}) will be submitted
                        as <strong className="text-oxford">PENDING</strong>{" "}
                        until a System Administrator verifies your credentials.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-business"
                      className="text-xs font-bold text-oxford block mb-1"
                    >
                      Clinic / Studio / Store Name
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-oxford/40" />
                      <input
                        id="signup-business"
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder={
                          selectedRole === "Merchant"
                            ? "e.g., PawSupply Lanka Pvt Ltd"
                            : "e.g., Colombo Pet Care Centre"
                        }
                        className="w-full pl-10 pr-3 py-2 rounded-xl border border-line bg-white text-xs text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-reg"
                      className="text-xs font-bold text-oxford block mb-1"
                    >
                      License / Registration Number
                    </label>
                    <div className="relative">
                      <BadgeCheck className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-oxford/40" />
                      <input
                        id="signup-reg"
                        type="text"
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        placeholder="e.g., SLVA-2024-1234 or BR-99812"
                        className="w-full pl-10 pr-3 py-2 rounded-xl border border-line bg-white text-xs text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-credential-file"
                      className="text-xs font-bold text-oxford block mb-1"
                    >
                      Upload License / Certificate * (PDF, JPG, PNG, WebP · Max
                      5 MB)
                    </label>
                    <label
                      htmlFor="signup-credential-file"
                      className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-oxford/30 bg-white hover:border-deep-sky cursor-pointer transition-colors"
                    >
                      {credentialFile ? (
                        <FileText className="w-5 h-5 text-emerald-600 shrink-0" />
                      ) : (
                        <Upload className="w-5 h-5 text-deep-sky shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-oxford truncate">
                          {credentialFile
                            ? credentialFile.name
                            : "Choose credential document..."}
                        </p>
                        <p className="text-[11px] text-muted">
                          {credentialFile
                            ? `${(credentialFile.size / 1024).toFixed(1)} KB · Ready to upload`
                            : "Encrypted & stored securely in Amazon S3"}
                        </p>
                      </div>
                      <input
                        id="signup-credential-file"
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Terms checkbox */}
              <div className="flex items-start pt-1">
                <input
                  type="checkbox"
                  id="agree"
                  required
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded text-oxford focus:ring-deep-sky border-line"
                />
                <label
                  htmlFor="agree"
                  className="ml-2 text-xs text-muted leading-tight"
                >
                  I agree to the{" "}
                  <Link
                    href="/sitemap"
                    className="text-oxford font-semibold hover:underline"
                  >
                    Terms of Care
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/sitemap"
                    className="text-oxford font-semibold hover:underline"
                  >
                    Clinical Privacy Policy
                  </Link>
                  .
                </label>
              </div>

              {/* Submit */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={isLoading || !agree}
                className="flex items-center justify-center gap-2 shadow-lg shadow-oxford/10 mt-3"
              >
                {isLoading ? "Creating account..." : "Complete Registration"}
                {!isLoading && <ArrowRight className="w-4 h-4" />}
              </Button>

              <p className="text-center text-xs text-muted pt-3">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="text-deep-sky font-bold hover:underline"
                >
                  Log in instead
                </Link>
              </p>
            </form>
          </>
        )}

        {/* STEP 2: Email OTP Verification */}
        {step === "confirm" && (
          <form onSubmit={handleConfirmOtp} className="space-y-4">
            <div>
              <h1 className="text-2xl font-black text-oxford font-heading">
                Verify your email
              </h1>
              <p className="text-sm text-muted mt-1">
                We sent a 6-digit verification code to{" "}
                <strong className="text-oxford">{email}</strong>.
                {requiresVerification
                  ? " Once verified, we will upload your credential document and queue your application for Admin approval."
                  : ""}
              </p>
            </div>

            <div>
              <label
                htmlFor="signup-otp"
                className="text-xs font-bold text-oxford block mb-1.5"
              >
                6-Digit Verification Code *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                <input
                  id="signup-otp"
                  type="text"
                  inputMode="numeric"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border border-line text-sm text-oxford tracking-widest focus:outline-none focus:ring-2 focus:ring-deep-sky"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={isLoading}
              className="flex items-center justify-center gap-2"
            >
              {isLoading
                ? requiresVerification
                  ? "Verifying & uploading credentials..."
                  : "Verifying account..."
                : requiresVerification
                  ? "Verify Email & Submit Credentials"
                  : "Verify Email & Continue"}
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={handleResendCode}
                disabled={resendingCode}
                className="text-deep-sky font-semibold hover:underline disabled:opacity-50"
              >
                {resendingCode ? "Sending..." : "Resend verification code"}
              </button>
              <Link href="/login" className="text-muted hover:text-oxford">
                Go to login
              </Link>
            </div>
          </form>
        )}

        {/* STEP 2b: Retry S3 Upload & AdminApproval Submission */}
        {step === "retry-upload" && (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-black text-oxford font-heading">
                Finish Credential Submission
              </h1>
              <p className="text-sm text-muted mt-1">
                Your email is verified, but we still need to upload your
                credential document and create your pending verification
                request.
              </p>
            </div>

            <div>
              <label
                htmlFor="retry-credential-file"
                className="text-xs font-bold text-oxford block mb-1"
              >
                Credential Document (PDF, JPG, PNG, WebP · Max 5 MB)
              </label>
              <label
                htmlFor="retry-credential-file"
                className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-dashed border-oxford/30 bg-soft-white hover:border-deep-sky cursor-pointer"
              >
                <FileText className="w-5 h-5 text-deep-sky shrink-0" />
                <span className="text-xs font-semibold text-oxford truncate">
                  {credentialFile
                    ? credentialFile.name
                    : "Select credential document"}
                </span>
                <input
                  id="retry-credential-file"
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              disabled={isLoading || !credentialFile}
              onClick={handleRetryUpload}
            >
              {isLoading
                ? "Uploading credentials..."
                : "Retry Credential Submission"}
            </Button>
          </div>
        )}

        {/* STEP 3: Pending Admin Approval Holding State */}
        {step === "pending-approval" && (
          <div className="space-y-5 text-center py-2">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200">
              <Clock className="w-8 h-8" />
            </div>

            <div>
              <h1 className="text-2xl font-black text-oxford font-heading">
                Verification Submitted
              </h1>
              <p className="text-sm text-muted mt-1.5 leading-relaxed">
                Your account credentials are{" "}
                <strong className="text-oxford">
                  pending System Administrator verification
                </strong>
                . Your {selectedRole} portal will be activated once your
                documents are approved.
              </p>
            </div>

            {submittedApproval && (
              <div className="text-left p-4 rounded-2xl bg-soft-white border border-line text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted">Application ID</span>
                  <span className="font-mono font-semibold text-oxford">
                    {submittedApproval.id.slice(0, 12)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Requested Role</span>
                  <span className="font-bold text-oxford">
                    {submittedApproval.requestedRole}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Document</span>
                  <span className="font-semibold text-oxford truncate max-w-[180px]">
                    {submittedApproval.credentialFileName ?? "Uploaded"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Status</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                    {submittedApproval.status ?? "PENDING"}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => router.replace("/portal")}
              >
                Continue to Pet Owner Portal
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                fullWidth
                onClick={async () => {
                  await logout();
                  router.replace("/login");
                }}
              >
                Sign out
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
