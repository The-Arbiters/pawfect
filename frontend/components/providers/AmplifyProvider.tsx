"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser } from "aws-amplify/auth";
import { ToastProvider } from "@/lib/context/ToastContext";

/**
 * Portal guard: only signed-in Cognito users get in.
 * Anyone else is sent to the login page.
 */
export default function AmplifyProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then(() => !cancelled && setSignedIn(true))
      .catch(() => !cancelled && router.replace("/login"));
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!signedIn) {
    return (
      <div className="flex h-screen items-center justify-center bg-soft-white text-sm text-muted">
        Checking your session...
      </div>
    );
  }

  return <ToastProvider>{children}</ToastProvider>;
}
