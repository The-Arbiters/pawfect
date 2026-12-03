"use client";

import { useState } from "react";
import { Users, Search, Shield, UserX, UserCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import type { Role } from "@/lib/types";

interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  joined: string;
  status: "Active" | "Suspended";
}

const initialUsers: PlatformUser[] = [
  { id: "usr_01", name: "Raneth Perera", email: "raneth@pawfect.lk", role: "Administrator", joined: "Jan 2025", status: "Active" },
  { id: "usr_02", name: "Dr. Raneth Perera", email: "care@pawfectvet.lk", role: "Veterinarian", joined: "Feb 2025", status: "Active" },
  { id: "usr_03", name: "Lochana Perera", email: "lochana@pawfect.lk", role: "Pet parent", joined: "Mar 2025", status: "Active" },
  { id: "usr_04", name: "Nethumya", email: "nethu@pawfect.lk", role: "Groomer", joined: "Mar 2025", status: "Active" },
  { id: "usr_05", name: "Yasindu Bandara", email: "yasindu@pawfect.lk", role: "Trainer", joined: "Apr 2025", status: "Active" },
  { id: "usr_06", name: "Sadeepa", email: "sadeepa@pawfect.lk", role: "Pet parent", joined: "May 2025", status: "Active" },
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>(initialUsers);
  const [search, setSearch] = useState("");

  const toggleStatus = (id: string) => {
    setUsers(users.map((u) => (u.id === id ? { ...u, status: u.status === "Active" ? "Suspended" : "Active" } : u)));
  };

  const filtered = users.filter(
    (u) => u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Amazon Cognito Identity & User Governance
          </h2>
          <p className="text-muted text-sm mt-1">
            Role-Based Access Control (RBAC) directory and account suspension controls.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-oxford/40" />
          <input
            type="text"
            placeholder="Search user..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-3 py-1.5 rounded-2xl border border-line text-xs sm:text-sm text-oxford"
          />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden divide-y divide-line">
        {filtered.map((u) => (
          <div key={u.id} className="p-5 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-heading font-bold text-oxford text-base">{u.name}</h4>
                <Badge color="oxford" variant="outline">{u.role}</Badge>
                <Pill color={u.status === "Active" ? "green" : "red"} size="sm">
                  {u.status}
                </Pill>
              </div>
              <p className="text-xs text-muted mt-0.5">
                {u.email} • Joined: {u.joined}
              </p>
            </div>

            <Button
              variant="outline"
              size="xs"
              onClick={() => toggleStatus(u.id)}
              className={u.status === "Active" ? "text-red-600 hover:bg-red-50" : "text-emerald-600"}
            >
              {u.status === "Active" ? "Suspend Account" : "Reactivate"}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
