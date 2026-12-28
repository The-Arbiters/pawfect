"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import PortalHeader from "@/components/layout/PortalHeader";
import AccessNotice from "@/components/features/onboarding/AccessNotice";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/lib/context/ToastContext";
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
    isAuthenticated,
    isLoading,
    logout,
  } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  const requiredGroup = getRequiredGroupForPortalPath(pathname);
  const isAuthorizedForRoute = canAccessPortalPath(pathname, groups);
  const isAdminRoute = pathname.startsWith("/portal/admin");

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
          {requiredGroup && !isAuthorizedForRoute && !isAdminRoute ? (
            <AccessNotice requiredGroup={requiredGroup} />
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
