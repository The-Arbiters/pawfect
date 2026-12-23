"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import PortalHeader from "@/components/layout/PortalHeader";
import AmplifyProvider from "@/components/providers/AmplifyProvider";
import type { Role } from "@/lib/types";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Derive active role from URL
  let detectedRole: Role = "Pet parent";
  if (pathname.startsWith("/portal/admin")) {
    detectedRole = "Administrator";
  } else if (pathname.startsWith("/portal/vet")) {
    detectedRole = "Veterinarian";
  } else if (pathname.startsWith("/portal/groomer")) {
    detectedRole = "Groomer";
  } else if (pathname.startsWith("/portal/sitter")) {
    detectedRole = "Sitter";
  } else if (pathname.startsWith("/portal/trainer")) {
    detectedRole = "Trainer";
  } else if (pathname.startsWith("/portal/merchant")) {
    detectedRole = "Merchant";
  }

  const [activeRole, setActiveRole] = useState<Role>(detectedRole);

  const handleRoleChange = (newRole: Role) => {
    setActiveRole(newRole);
    if (newRole === "Administrator") router.push("/portal/admin");
    else if (newRole === "Veterinarian") router.push("/portal/vet/appointments");
    else if (newRole === "Groomer") router.push("/portal/groomer/appointments");
    else if (newRole === "Sitter") router.push("/portal/sitter/bookings");
    else if (newRole === "Trainer") router.push("/portal/trainer/bookings");
    else if (newRole === "Merchant") router.push("/portal/merchant/products");
    else router.push("/portal");
  };

  const currentRole = detectedRole !== "Pet parent" ? detectedRole : activeRole;

  return (
    <AmplifyProvider>
    <div className="flex h-screen overflow-hidden bg-soft-white">
      {/* Sidebar */}
      <Sidebar
        role={currentRole}
        onRoleChange={handleRoleChange}
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      {/* Main content area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        <PortalHeader
          role={currentRole}
          userName={currentRole === "Veterinarian" ? "Dr. Raneth Perera" : "Lochana Perera"}
          onMobileMenuOpen={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
    </AmplifyProvider>
  );
}
