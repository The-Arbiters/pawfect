"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  confirmSignUp,
  resendSignUpCode,
  signIn,
} from "aws-amplify/auth";
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  KeyRound,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/lib/context/ToastContext";
import { petPhotos } from "@/lib/data/common";

function getFriendlyLoginError(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  const message = err instanceof Error ? err.message : "";

  if (
    name === "NotAuthorizedException" ||
    name === "UserNotFoundException" ||
    /incorrect username or password/i.test(message)
  ) {
    return 'Invalid email or password. Please try again or click "Forgot password?".';
  }
  if (name === "LimitExceededException" || name === "TooManyRequestsException") {
    return "Too many login attempts. Please wait a moment and try again.";
  }
  if (name === "UserNotConfirmedException") {
    return "Your email address is not verified yet. Please enter the verification code sent to your inbox.";
  }
  return message || "Unable to sign in right now. Please try again.";
}

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, dashboardPath, refreshAuth } =
    useAuth();
  const { addToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Inline confirmation step if a previously registered account is unconfirmed
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState("");
  const [resendingCode, setResendingCode] = useState(false);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace(dashboardPath);
    }
  }, [authLoading, isAuthenticated, dashboardPath, router]);

  const completeAuthenticatedRedirect = async () => {
    const sessionState = await refreshAuth();
    addToast("Signed in successfully.", "success");
    router.replace(sessionState.dashboardPath);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      const result = await signIn({
        username: normalizedEmail,
        password,
      });

      if (result.isSignedIn) {
        await completeAuthenticatedRedirect();
        return;
      }

      if (result.nextStep.signInStep === "CONFIRM_SIGN_UP") {
        setNeedsConfirmation(true);
        addToast(
          "Please confirm your email with the 6-digit verification code.",
          "info",
        );
        return;
      }

      setError(
        `Additional authentication step required (${result.nextStep.signInStep}). Please contact support if this persists.`,
      );
    } catch (err: unknown) {
      const errName = err instanceof Error ? err.name : "";
      if (errName === "UserAlreadyAuthenticatedException") {
        await completeAuthenticatedRedirect();
        return;
      }
      if (errName === "UserNotConfirmedException") {
        setNeedsConfirmation(true);
        setError(getFriendlyLoginError(err));
        return;
      }
      setError(getFriendlyLoginError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      await confirmSignUp({
        username: normalizedEmail,
        confirmationCode: confirmationCode.trim(),
      });

      const result = await signIn({
        username: normalizedEmail,
        password,
      });

      if (result.isSignedIn) {
        await completeAuthenticatedRedirect();
        return;
      }

      setNeedsConfirmation(false);
      addToast("Email verified! You can now sign in.", "success");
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

  const handleResendCode = async () => {
    setError(null);
    setResendingCode(true);
    try {
      await resendSignUpCode({ username: email.trim().toLowerCase() });
      addToast("A new verification code has been sent to your email.", "info");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resend verification code. Please try again.",
      );
    } finally {
      setResendingCode(false);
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
            Sign in with your verified Pawfect credentials. You will be routed
            automatically to your authorized workspace based on your account
            role.
          </p>
          <div className="space-y-3">
            {[
              "Amazon Cognito JWT & role-based access control",
              "Direct appointment booking with instant confirmation",
              "AI-assisted clinical triage & breed coach",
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

        <div className="relative z-10 pt-8 mt-8 border-t border-white/10 flex items-center gap-3">
          <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-deep-sky">
            <Image
              src={petPhotos.hero}
              alt="Pet parent"
              fill
              className="object-cover"
            />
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
          <h1 className="text-2xl font-black text-oxford font-heading">
            {needsConfirmation ? "Verify your email" : "Welcome back"}
          </h1>
          <p className="text-sm text-muted mt-1">
            {needsConfirmation
              ? `Enter the 6-digit verification code sent to ${email}`
              : "Sign in with your email and password to continue"}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!needsConfirmation ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label
                htmlFor="login-email"
                className="text-xs font-bold text-oxford block mb-1.5"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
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
                <label
                  htmlFor="login-password"
                  className="text-xs font-bold text-oxford"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-deep-sky hover:underline font-semibold"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
                />
              </div>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={isLoading}
              className="flex items-center justify-center gap-2 mt-2 shadow-lg shadow-oxford/10"
            >
              {isLoading ? "Signing in..." : "Sign in"}
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>

            <p className="text-center text-xs text-muted pt-4">
              Do not have an account yet?{" "}
              <Link
                href="/signup"
                className="text-deep-sky font-bold hover:underline"
              >
                Create free account
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleConfirmCode} className="space-y-4">
            <div>
              <label
                htmlFor="login-otp"
                className="text-xs font-bold text-oxford block mb-1.5"
              >
                Verification Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  required
                  value={confirmationCode}
                  onChange={(e) => setConfirmationCode(e.target.value)}
                  placeholder="6-digit code"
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
              {isLoading ? "Verifying..." : "Verify & Sign in"}
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={handleResendCode}
                disabled={resendingCode}
                className="text-deep-sky font-semibold hover:underline disabled:opacity-50"
              >
                {resendingCode ? "Sending..." : "Resend code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNeedsConfirmation(false);
                  setError(null);
                }}
                className="text-muted hover:text-oxford font-medium"
              >
                Back to login
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
