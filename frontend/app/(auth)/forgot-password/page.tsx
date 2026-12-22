"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmResetPassword, resetPassword } from "aws-amplify/auth";
import {
  Mail,
  Lock,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useToast } from "@/lib/context/ToastContext";

type ResetStep = "request" | "confirm" | "done";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [step, setStep] = useState<ResetStep>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await resetPassword({ username: email.trim().toLowerCase() });
      setStep("confirm");
      addToast(
        "Password reset verification code sent to your registered email.",
        "info",
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to send password reset code. Please check your email address.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      await confirmResetPassword({
        username: email.trim().toLowerCase(),
        confirmationCode: code.trim(),
        newPassword,
      });
      setStep("done");
      addToast("Password updated! You can now sign in.", "success");
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : "";
      if (
        name === "CodeMismatchException" ||
        name === "ExpiredCodeException"
      ) {
        setError(
          "The verification code is invalid or has expired. Please request a new verification code.",
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Could not reset password. Please try again.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white rounded-3xl border border-line shadow-2xl p-8 sm:p-10">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cream text-oxford text-xs font-bold mb-5 border border-line">
        <ShieldCheck className="w-4 h-4 text-deep-sky" />
        Cognito Password Recovery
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

      {step === "request" && (
        <form onSubmit={handleRequestCode} className="space-y-4">
          <div>
            <h1 className="text-2xl font-black text-oxford font-heading">
              Forgot your password?
            </h1>
            <p className="text-sm text-muted mt-1">
              Enter your registered email address and we will send you a
              verification code to reset your password.
            </p>
          </div>

          <div>
            <label
              htmlFor="reset-email"
              className="text-xs font-bold text-oxford block mb-1.5"
            >
              Email address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                id="reset-email"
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

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isLoading}
            className="flex items-center justify-center gap-2"
          >
            {isLoading ? "Sending code..." : "Send Verification Code"}
            {!isLoading && <ArrowRight className="w-4 h-4" />}
          </Button>

          <div className="pt-2 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-oxford"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign in
            </Link>
          </div>
        </form>
      )}

      {step === "confirm" && (
        <form onSubmit={handleConfirmReset} className="space-y-4">
          <div>
            <h1 className="text-2xl font-black text-oxford font-heading">
              Set a new password
            </h1>
            <p className="text-sm text-muted mt-1">
              Enter the verification code sent to{" "}
              <strong className="text-oxford">{email}</strong> and choose a new
              password.
            </p>
          </div>

          <div>
            <label
              htmlFor="reset-code"
              className="text-xs font-bold text-oxford block mb-1.5"
            >
              Verification Code
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit code"
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-line text-sm text-oxford tracking-widest focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-new-password"
              className="text-xs font-bold text-oxford block mb-1.5"
            >
              New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                id="reset-new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars (upper, lower, number, symbol)"
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="text-xs font-bold text-oxford block mb-1.5"
            >
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40" />
              <input
                id="reset-confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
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
            {isLoading ? "Updating password..." : "Reset Password"}
            {!isLoading && <ArrowRight className="w-4 h-4" />}
          </Button>

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setError(null);
              }}
              className="text-deep-sky font-semibold hover:underline"
            >
              Request new code
            </button>
            <Link href="/login" className="text-muted hover:text-oxford">
              Back to login
            </Link>
          </div>
        </form>
      )}

      {step === "done" && (
        <div className="text-center space-y-4 py-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black text-oxford font-heading">
            Password Reset Complete
          </h1>
          <p className="text-sm text-muted">
            Your password has been securely updated in Amazon Cognito.
          </p>
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => router.replace("/login")}
          >
            Sign in with New Password
          </Button>
        </div>
      )}
    </div>
  );
}
