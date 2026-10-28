"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, LogOut, ChevronRight } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Icon from "@/components/ui/Icon";
import type { Role } from "@/lib/types";
import { portalMap } from "@/lib/data/common";

interface MobileSidebarProps {
    role: Role;
    isOpen: boolean;
    onClose: () => void;
}

export default function MobileSidebar({ role, isOpen, onClose }: MobileSidebarProps) {
    const pathname = usePathname();
    const navItems = portalMap[role] ?? portalMap["Pet parent"];

    // Prevent scroll when drawer open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 lg:hidden">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-oxford/60 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Drawer */}
            <div className="fixed inset-y-0 left-0 w-72 max-w-full bg-oxford text-white flex flex-col shadow-2xl z-10 animate-in slide-in-from-left duration-200">
                <div className="p-4 border-b border-white/10 flex items-center justify-between">
                    <Logo white size="sm" />
                    <button
                        onClick={onClose}
                        className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10"
                        aria-label="Close navigation"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="px-4 py-2 border-b border-white/10 bg-white/5">
                    <span className="text-[10px] uppercase font-bold text-deep-sky tracking-wider">
                        Workspace: {role}
                    </span>
                </div>

                <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                    {navItems.map((item) => {
                        const active = pathname === item.href || (item.href !== "/portal" && pathname.startsWith(item.href));
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={onClose}
                                className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-colors ${active
                                        ? "bg-deep-sky text-oxford font-bold shadow-md shadow-deep-sky/20"
                                        : "text-white/80 hover:bg-white/10 hover:text-white"
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <Icon name={item.icon} size={16} />
                                    <span>{item.label}</span>
                                </div>
                                <ChevronRight size={14} className="opacity-50" />
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-4 border-t border-white/10">
                    <Link
                        href="/"
                        onClick={onClose}
                        className="flex items-center gap-2 text-xs font-medium text-white/60 hover:text-white"
                    >
                        <LogOut size={16} />
                        <span>Return to Public Website</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
