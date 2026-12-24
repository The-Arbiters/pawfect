"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, Bell, Search, ChevronDown, LogOut } from "lucide-react";
import type { Role } from "@/lib/types";
import { initials } from "@/lib/utils";

interface PortalHeaderProps {
  role?: Role;
  userName?: string;
  onMobileMenuOpen?: () => void;
  onLogout?: () => void;
}

function getPageTitle(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last || last === "portal") return "Dashboard";
  return last
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function PortalHeader({ role = "Pet parent", userName = "User", onMobileMenuOpen, onLogout }: PortalHeaderProps) {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  return (
    <header className="bg-white border-b border-line px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Left */}
      <div className="flex items-center gap-3">
        {/* Mobile menu */}
        <button
          onClick={onMobileMenuOpen}
          className="lg:hidden p-2 rounded-lg hover:bg-soft-white text-oxford"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 className="text-base font-semibold text-oxford font-heading m-0 leading-tight">{pageTitle}</h1>
          <p className="text-xs text-muted hidden sm:block">{role} Portal</p>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Search */}
        <button className="p-2 rounded-lg hover:bg-soft-white text-muted hover:text-oxford transition-colors hidden sm:flex">
          <Search size={18} />
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            className="relative p-2 rounded-lg hover:bg-soft-white text-muted hover:text-oxford transition-colors"
            onClick={() => setNotifOpen(!notifOpen)}
            aria-label="Notifications"
          >
            <Bell size={18} />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-deep-sky rounded-full" />
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-line overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-line flex items-center justify-between">
                <span className="font-semibold text-oxford text-sm">Notifications</span>
                <span className="text-xs text-deep-sky font-medium cursor-pointer">Mark all read</span>
              </div>
              <div className="divide-y divide-line">
                {[
                  { text: "Your appointment with Dr. Raneth is confirmed", time: "2h ago", unread: true },
                  { text: "Luna's vaccination is due in 7 days", time: "1d ago", unread: true },
                  { text: "Order #ord2 has been shipped", time: "2d ago", unread: false },
                ].map((n, i) => (
                  <div key={i} className={`px-4 py-3 text-sm hover:bg-soft-white cursor-pointer ${n.unread ? "bg-deep-sky/5" : ""}`}>
                    <p className="text-text leading-snug">{n.text}</p>
                    <p className="text-xs text-muted mt-0.5">{n.time}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Avatar & Account Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileMenuOpen(!profileMenuOpen)}
            className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl hover:bg-soft-white transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-oxford text-white text-xs font-bold flex items-center justify-center">
              {initials(userName)}
            </div>
            <span className="text-sm font-medium text-oxford hidden sm:block">{userName.split(" ")[0]}</span>
            <ChevronDown size={14} className="text-muted hidden sm:block" />
          </button>

          {profileMenuOpen && onLogout && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-xl border border-line overflow-hidden z-50 p-1.5">
              <div className="px-3 py-2 border-b border-line mb-1">
                <p className="text-xs font-bold text-oxford truncate">{userName}</p>
                <p className="text-[11px] text-muted">{role}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
