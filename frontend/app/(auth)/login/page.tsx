"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Lock, Mail, ArrowRight, ShieldCheck, CheckCircle2 } from "lucide-react";
import { signIn, signOut, getCurrentUser } from "aws-amplify/auth";
import Button from "@/components/ui/Button";
import { petPhotos, Role } from "@/lib/data/common";
import { friendlyAuthError } from "@/lib/auth/errors";

const roles: { id: Role; label: string; description: string }[] = [
  { id: "Pet parent", label: "Pet Parent", description: "Manage pets, appointments & health records" },
  { id: "Veterinarian", label: "Veterinary Surgeon", description: "Clinical consultations, e-prescriptions & patients" },
  { id: "Groomer", label: "Pet Groomer", description: "Studio/mobile grooming & appointments" },
  { id: "Sitter", label: "Pet Sitter / Boarder", description: "Home visits & daily care scheduling" },
  { id: "Trainer", label: "Canine Trainer", description: "Training sessions & obedience programs" },
  { id: "Merchant", label: "Marketplace Merchant", description: "Product inventory, orders & storefront" },
  { id: "Administrator", label: "Platform Admin", description: "Governance, provider verification & moderation" },
];

export default function LoginPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<Role>("Pet parent");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      // If someone is already signed in on this browser, sign them out first
      // so switching accounts works.
      const existing = await getCurrentUser().catch(() => null);
      if (existing) await signOut();

      const { isSignedIn, nextStep } = await signIn({
        username: email.trim().toLowerCase(),
        password,
      });

      if (nextStep.signInStep === "CONFIRM_SIGN_UP") {
        router.push(`/signup?confirm=${encodeURIComponent(email.trim().toLowerCase())}`);
        return;
      }
      if (!isSignedIn) {
        setError("Sign-in needs an extra step that isn't supported yet.");
        setIsLoading(false);
        return;
      }
    } catch (err) {
      setError(friendlyAuthError(err));
      setIsLoading(false);
      return;
    }

    {
      // Direct to respective role portal
      if (selectedRole === "Administrator") {
        router.push("/portal/admin");
      } else if (selectedRole === "Veterinarian") {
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
    }
  };

  return (
    <div className="w-full max-w-4xl bg-white rounded-3xl border border-line shadow-2xl overflow-hidden grid md:grid-cols-2">
      {/* Left Visual & Value Prop */}
      <div className="hidden md:flex flex-col justify-between p-8 bg-gradient-to-br from-oxford to-[#002f6c] text-white relative">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold mb-6 text-deep-sky border border-white/10">
            <ShieldCheck className="w-4 h-4" />
            Pawfect Unified Access
          </div>
          <h2 className="text-3xl font-black font-heading leading-tight mb-4 text-white">
            Wholehearted care for every kind of pet family.
          </h2>
          <p className="text-white/70 text-sm leading-relaxed mb-6">
            Log in to manage appointments, digital prescriptions, verified pet profiles, and supply orders in one secure space.
          </p>
          <div className="space-y-3">
            {[
              "End-to-end encrypted health documents",
              "Direct appointment booking with instant confirmation",
              "AI-assisted clinical triage & breed coach",
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-2.5 text-xs text-white/90">
                <CheckCircle2 className="w-4 h-4 text-deep-sky shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-8 mt-8 border-t border-white/10 flex items-center gap-3">
          <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-deep-sky">
            <Image src={petPhotos.hero} alt="Pet parent" fill className="object-cover" />
          </div>
          <div className="text-xs">
            <p className="font-bold text-white">Dr. Raneth Perera</p>
            <p className="text-white/60">Veterinary Surgeon · Colombo</p>
          </div>
        </div>
      </div>

      {/* Right Form */}
      <div className="p-8 sm:p-10 flex flex-col justify-center">
        <div className="mb-6">
          <h1 className="text-2xl font-black text-oxford font-heading">Welcome back</h1>
          <p className="text-sm text-muted mt-1">Select your account role to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Role Selector */}
          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Sign in as</label>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as Role)}
              className="w-full px-4 py-3 rounded-2xl border border-line bg-soft-white text-sm font-semibold text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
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

          {/* Email */}
          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Email address</label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@pawfect.lk"
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-bold text-oxford">Password</label>
              <a href="#" className="text-xs text-deep-sky hover:underline font-semibold">
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          {/* Remember me */}
          <div className="flex items-center">
            <input
              type="checkbox"
              id="remember"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="w-4 h-4 rounded text-oxford focus:ring-deep-sky border-line"
            />
            <label htmlFor="remember" className="ml-2 text-xs font-medium text-muted">
              Keep me signed in for 30 days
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
            disabled={isLoading}
            className="flex items-center justify-center gap-2 mt-2 shadow-lg shadow-oxford/10"
          >
            {isLoading ? "Signing in..." : `Sign in to ${selectedRole} Portal`}
            {!isLoading && <ArrowRight className="w-4 h-4" />}
          </Button>

          <p className="text-center text-xs text-muted pt-4">
            Do not have an account yet?{" "}
            <Link href="/signup" className="text-deep-sky font-bold hover:underline">
              Create free account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
