"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, LogOut, X, ChevronDown, Check } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Icon from "@/components/ui/Icon";
import type { Role } from "@/lib/types";
import { portalMap } from "@/lib/data/common";

const allRoles: Role[] = [
  "Pet parent",
  "Veterinarian",
  "Groomer",
  "Sitter",
  "Trainer",
  "Merchant",
  "Administrator",
];

interface SidebarProps {
  role?: Role;
  availableRoles?: Role[];
  onRoleChange?: (role: Role) => void;
  onLogout?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function Sidebar({
  role = "Pet parent",
  availableRoles,
  onRoleChange,
  onLogout,
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const rolesToShow =
    availableRoles && availableRoles.length > 0 ? availableRoles : allRoles;
  const canSwitchRoles = rolesToShow.length > 1;

  const navItems = portalMap[role] ?? portalMap["Pet parent"];

  const isActive = (href: string) => {
    if (href === "/portal") return pathname === "/portal";
    return pathname.startsWith(href);
  };

  const sidebarContent = (
    <>
      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-4 border-b border-white/10 ${collapsed ? "px-3" : "px-5"}`}>
        {!collapsed && <Logo white size="sm" />}
        {/* Mobile close */}
        {mobileOpen && (
          <button onClick={onMobileClose} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 ml-auto">
            <X size={18} />
          </button>
        )}
        {/* Desktop collapse */}
        {!mobileOpen && (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 ml-auto"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
      </div>

      {/* Role Switcher */}
      {!collapsed && (
        <div className="px-4 py-3 border-b border-white/10 relative">
          <label className="text-[10px] uppercase font-bold text-white/40 tracking-wider block mb-1">
            Active Workspace
          </label>
          <button
            type="button"
            onClick={() => canSwitchRoles && setRoleMenuOpen(!roleMenuOpen)}
            disabled={!canSwitchRoles}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:hover:bg-white/10 disabled:cursor-default text-white transition-colors text-left"
          >
            <span className="text-xs font-semibold truncate text-deep-sky">{role}</span>
            {canSwitchRoles && <ChevronDown size={14} className="text-white/60 shrink-0" />}
          </button>

          {canSwitchRoles && roleMenuOpen && (
            <div className="absolute left-4 right-4 top-full mt-1 bg-oxford border border-line/20 rounded-2xl shadow-2xl py-2 z-50 divide-y divide-white/5">
              {rolesToShow.map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    onRoleChange?.(r);
                    setRoleMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-xs flex items-center justify-between transition-colors ${
                    role === r
                      ? "text-deep-sky bg-white/10 font-bold"
                      : "text-white/80 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span>{r}</span>
                  {role === r && <Check size={14} className="text-deep-sky" />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3">
        <ul className="list-none m-0 p-0 space-y-1">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onMobileClose}
                  className={[
                    "flex items-center gap-3 mx-2 rounded-xl transition-all duration-150",
                    collapsed ? "px-3 py-3 justify-center" : "px-4 py-2.5",
                    active
                      ? "bg-deep-sky text-oxford font-bold shadow-md shadow-deep-sky/20"
                      : "text-white/75 hover:bg-white/10 hover:text-white",
                  ].join(" ")}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon name={item.icon} size={18} className="shrink-0" />
                  {!collapsed && <span className="text-xs font-medium">{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className={`border-t border-white/10 py-3 space-y-1 ${collapsed ? "px-3" : "px-4"}`}>
        {onLogout ? (
          <button
            type="button"
            onClick={onLogout}
            className={[
              "w-full flex items-center gap-3 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors py-2",
              collapsed ? "px-3 justify-center" : "px-3",
            ].join(" ")}
          >
            <LogOut size={16} className="shrink-0" />
            {!collapsed && <span className="text-xs font-medium">Sign out</span>}
          </button>
        ) : (
          <Link
            href="/"
            className={[
              "flex items-center gap-3 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors py-2",
              collapsed ? "px-3 justify-center" : "px-3",
            ].join(" ")}
          >
            <LogOut size={16} className="shrink-0" />
            {!collapsed && <span className="text-xs font-medium">Return Home</span>}
          </Link>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={[
          "hidden lg:flex flex-col bg-oxford border-r border-white/10 h-screen sticky top-0 transition-all duration-300 overflow-hidden",
          collapsed ? "w-16" : "w-64",
        ].join(" ")}
      >
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
            onClick={onMobileClose}
          />
          <aside className="relative flex flex-col bg-oxford w-72 h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
