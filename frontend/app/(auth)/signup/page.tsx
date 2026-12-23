"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Lock, Mail, User, Phone, ArrowRight, ShieldCheck, CheckCircle2, KeyRound } from "lucide-react";
import { signUp, confirmSignUp, resendSignUpCode, signIn } from "aws-amplify/auth";
import Button from "@/components/ui/Button";
import { petPhotos, Role } from "@/lib/data/common";
import { friendlyAuthError } from "@/lib/auth/errors";

const roles: { id: Role; label: string; description: string }[] = [
  { id: "Pet parent", label: "Pet Parent", description: "Personal dashboard for pet records & care" },
  { id: "Veterinarian", label: "Veterinary Surgeon", description: "Practice dashboard & prescription management" },
  { id: "Groomer", label: "Pet Groomer", description: "Professional grooming portfolio & appointments" },
  { id: "Sitter", label: "Pet Sitter / Walker", description: "Sitting availability, bookings & owner updates" },
  { id: "Trainer", label: "Pet Behavior Trainer", description: "Training schedules, courses & client notes" },
  { id: "Merchant", label: "Pet Supply Merchant", description: "Store catalog, inventory & fulfillment" },
];

// useSearchParams needs a Suspense boundary in this Next.js version.
export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const router = useRouter();
  // /signup?confirm=<email> comes from the login page when an account isn't confirmed yet.
  const confirmEmail = useSearchParams().get("confirm");

  const [selectedRole, setSelectedRole] = useState<Role>("Pet parent");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(confirmEmail ?? "");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Step 2: enter the emailed code
  const [step, setStep] = useState<"details" | "confirm">(confirmEmail ? "confirm" : "details");
  const [code, setCode] = useState("");

  const cleanEmail = () => email.trim().toLowerCase();

  const goToPortal = () => {
    if (selectedRole === "Veterinarian") {
        router.push("/portal/vet/appointments");
      } else if (selectedRole === "Groomer") {
        router.push("/portal/groomer/appointments");
      } else if (selectedRole === "Sitter") {
        router.push("/portal/sitter/bookings");
      } else if (selectedRole === "Trainer") {
        router.push("/portal/trainer/bookings");
      } else if (selectedRole === "Merchant") {
        router.push("/portal/merchant/products");
      } else {
        router.push("/portal");
      }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agree) return;
    setError(null);
    setIsLoading(true);
    try {
      const { nextStep } = await signUp({
        username: cleanEmail(),
        password,
        options: { userAttributes: { email: cleanEmail(), name: fullName.trim() } },
      });
      if (nextStep.signUpStep === "CONFIRM_SIGN_UP") {
        setStep("confirm");
        setInfo(`We emailed a 6-digit code to ${cleanEmail()}.`);
      } else {
        await signIn({ username: cleanEmail(), password });
        goToPortal();
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await confirmSignUp({ username: cleanEmail(), confirmationCode: code.trim() });
      if (password) {
        await signIn({ username: cleanEmail(), password });
        goToPortal();
      } else {
        // Came from the login page: password isn't known here, so log in again.
        router.push("/login");
      }
    } catch (err) {
      setError(friendlyAuthError(err));
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    try {
      await resendSignUpCode({ username: cleanEmail() });
      setInfo(`A new code was sent to ${cleanEmail()}.`);
    } catch (err) {
      setError(friendlyAuthError(err));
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
            Register your companion animals or register your professional practice with verified credentials.
          </p>

          <div className="space-y-3.5">
            {[
              "Automated vaccination & medication due reminders",
              "Direct digital prescription upload with optical storage",
              "Verified service reviews with immutable audit logs",
              "Compliant with Sri Lanka companion animal standards",
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-2.5 text-xs text-white/90">
                <CheckCircle2 className="w-4 h-4 text-deep-sky shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-6 mt-6 border-t border-white/10 flex items-center gap-3">
          <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-deep-sky">
            <Image src={petPhotos.puppy} alt="Puppy" fill className="object-cover" />
          </div>
          <div className="text-xs">
            <p className="font-bold text-white">Over 20,000+ Pets Protected</p>
            <p className="text-white/60">Island-wide care network in Sri Lanka</p>
          </div>
        </div>
      </div>

      {/* Right Form */}
      <div className="p-8 sm:p-10 flex flex-col justify-center">
        <div className="mb-6">
          <h1 className="text-2xl font-black text-oxford font-heading">
            {step === "confirm" ? "Confirm your email" : "Create your account"}
          </h1>
          <p className="text-sm text-muted mt-1">
            {step === "confirm"
              ? "Enter the 6-digit code we emailed you"
              : "Get started in less than 2 minutes"}
          </p>
        </div>

        {step === "confirm" ? (
          <form onSubmit={handleConfirm} className="space-y-3.5">
            {info && <p className="text-sm text-deep-sky font-semibold">{info}</p>}
            {!confirmEmail ? null : (
              <p className="text-sm text-muted">
                Confirming <strong className="text-oxford">{confirmEmail}</strong>
              </p>
            )}
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Confirmation code *</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-line text-sm tracking-widest text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm font-semibold text-red-600">
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={isLoading || code.length !== 6}
              className="flex items-center justify-center gap-2 shadow-lg shadow-oxford/10 mt-3"
            >
              {isLoading ? "Confirming..." : "Confirm & Continue"}
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>

            <p className="text-center text-xs text-muted pt-3">
              Didn&apos;t get it?{" "}
              <button type="button" onClick={handleResend} className="text-deep-sky font-bold hover:underline">
                Resend code
              </button>
            </p>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Role Selector */}
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">I am joining as a *</label>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as Role)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line bg-soft-white text-sm font-semibold text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Full Name */}
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Full Name *</label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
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
            <label className="text-xs font-bold text-oxford block mb-1">Email address *</label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="lochana@example.com"
                className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Phone Number</label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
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
            <label className="text-xs font-bold text-oxford block mb-1">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
            <p className="text-[11px] text-muted mt-1">
              8+ characters with upper and lower case letters, a number and a symbol.
            </p>
          </div>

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
            <label htmlFor="agree" className="ml-2 text-xs text-muted leading-tight">
              I agree to the{" "}
              <a href="#" className="text-oxford font-semibold hover:underline">
                Terms of Care
              </a>{" "}
              and{" "}
              <a href="#" className="text-oxford font-semibold hover:underline">
                Clinical Privacy Policy
              </a>
              .
            </label>
          </div>

          {error && (
            <p role="alert" className="text-sm font-semibold text-red-600">
              {error}
            </p>
          )}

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
            <Link href="/login" className="text-deep-sky font-bold hover:underline">
              Log in instead
            </Link>
          </p>
        </form>
        )}
      </div>
    </div>
  );
}
