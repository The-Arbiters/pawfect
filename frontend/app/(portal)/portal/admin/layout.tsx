"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldAlert, ArrowLeft, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Button from "@/components/ui/Button";

export default function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isAdmin, isLoading, dashboardPath } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-muted">
        <Loader2 className="w-7 h-7 animate-spin text-deep-sky" />
        <p className="text-sm font-medium">Verifying administrator permissions...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-line shadow-sm p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black font-heading text-oxford">
            Administrator Access Required
          </h2>
          <p className="text-sm text-muted leading-relaxed">
            Your account does not belong to the{" "}
            <span className="font-semibold text-oxford">ADMIN</span> security
            group. Only verified System Administrators can access governance and
            approval consoles.
          </p>
          <div className="pt-2">
            <Link href={dashboardPath}>
              <Button
                variant="primary"
                size="md"
                leftIcon={<ArrowLeft size={16} />}
              >
                Return to My Portal
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
