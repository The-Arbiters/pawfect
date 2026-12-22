"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Clock, ArrowLeft, Loader2 } from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import PortalHeader from "@/components/layout/PortalHeader";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/lib/context/ToastContext";
import {
  listMyApprovalApplications,
  type MyApprovalSummary,
} from "@/lib/api/onboarding";
import type { Role } from "@/lib/types";
import {
  canAccessPortalPath,
  getDashboardPathForGroup,
  getRequiredGroupForPortalPath,
  mapUiRoleToCognitoGroup,
} from "@/lib/types/governance";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { addToast } = useToast();
  const {
    user,
    groups,
    primaryRole,
    allowedRoles,
    dashboardPath,
    isAuthenticated,
    isLoading,
    logout,
  } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [latestApproval, setLatestApproval] =
    useState<MyApprovalSummary | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  const requiredGroup = getRequiredGroupForPortalPath(pathname);
  const isAuthorizedForRoute = canAccessPortalPath(pathname, groups);
  const isAdminRoute = pathname.startsWith("/portal/admin");

  useEffect(() => {
    let active = true;
    if (
      !isLoading &&
      isAuthenticated &&
      !isAuthorizedForRoute &&
      !isAdminRoute
    ) {
      listMyApprovalApplications()
        .then((items) => {
          if (active && items.length > 0) {
            setLatestApproval(items[0]);
          }
        })
        .catch(() => {
          // Non-blocking: holding screen still renders cleanly
        });
    }
    return () => {
      active = false;
    };
  }, [isLoading, isAuthenticated, isAuthorizedForRoute, isAdminRoute]);

  // Derive visible workspace role from URL if authorized, otherwise primaryRole
  let currentRole: Role = primaryRole;
  if (isAuthorizedForRoute) {
    if (pathname.startsWith("/portal/admin")) currentRole = "Administrator";
    else if (pathname.startsWith("/portal/vet")) currentRole = "Veterinarian";
    else if (pathname.startsWith("/portal/groomer")) currentRole = "Groomer";
    else if (pathname.startsWith("/portal/sitter")) currentRole = "Sitter";
    else if (pathname.startsWith("/portal/trainer")) currentRole = "Trainer";
    else if (pathname.startsWith("/portal/merchant")) currentRole = "Merchant";
    else currentRole = "Pet parent";
  }

  const handleRoleChange = (newRole: Role) => {
    if (!allowedRoles.includes(newRole)) return;
    const targetGroup = mapUiRoleToCognitoGroup(newRole);
    router.push(getDashboardPathForGroup(targetGroup));
  };

  const handleLogout = async () => {
    await logout();
    addToast("You have been signed out.", "info");
    router.replace("/login");
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-soft-white text-muted">
        <Loader2 className="w-7 h-7 animate-spin text-deep-sky" />
        <p className="text-sm font-medium">Loading your Pawfect workspace...</p>
      </div>
    );
  }

  const displayName = user?.fullName || user?.email || "Pawfect User";

  return (
    <div className="flex h-screen overflow-hidden bg-soft-white">
      {/* Sidebar */}
      <Sidebar
        role={currentRole}
        availableRoles={allowedRoles}
        onRoleChange={handleRoleChange}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      {/* Main content area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        <PortalHeader
          role={currentRole}
          userName={displayName}
          onMobileMenuOpen={() => setMobileMenuOpen(true)}
          onLogout={handleLogout}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {/* Admin routes have their own dedicated RBAC layout guard in /portal/admin/layout.tsx */}
          {!isAuthorizedForRoute && !isAdminRoute ? (
            <div className="min-h-[60vh] flex items-center justify-center p-4">
              <div className="max-w-md w-full bg-white rounded-3xl border border-line shadow-sm p-8 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200">
                  <Clock className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-black font-heading text-oxford">
                  Verification Pending
                </h2>
                <p className="text-sm text-muted leading-relaxed">
                  Your account credentials are pending System Administrator
                  verification. Access to the{" "}
                  <span className="font-semibold text-oxford">
                    {requiredGroup}
                  </span>{" "}
                  portal will unlock once your application is approved.
                </p>
                {latestApproval && (
                  <div className="text-left p-3.5 rounded-2xl bg-soft-white border border-line text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted">Requested Role</span>
                      <span className="font-bold text-oxford">
                        {latestApproval.requestedRole}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Status</span>
                      <span className="font-bold text-amber-700">
                        {latestApproval.status}
                      </span>
                    </div>
                    {latestApproval.rejectionReason && (
                      <p className="text-red-600 pt-1">
                        Reason: {latestApproval.rejectionReason}
                      </p>
                    )}
                  </div>
                )}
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
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
