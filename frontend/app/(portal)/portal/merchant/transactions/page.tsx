"use client";

import { useState } from "react";
import { CreditCard, TrendingUp, Download, ArrowUpRight } from "lucide-react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";

export default function MerchantTransactionsPage() {
  const transactions = [
    { id: "TXN-883102", orderId: "PW-8042", amount: 20400, fee: 1020, net: 19380, date: "25 June 2025", status: "Settled" },
    { id: "TXN-879441", orderId: "PW-8041", amount: 8400, fee: 420, net: 7980, date: "24 June 2025", status: "Settled" },
    { id: "TXN-861209", orderId: "PW-8039", amount: 16800, fee: 840, net: 15960, date: "23 June 2025", status: "Settled" },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Settlement & Financial Transactions
          </h2>
          <p className="text-muted text-sm mt-1">
            Track marketplace payouts, platform gateway commissions, and monthly earnings.
          </p>
        </div>

        <Button variant="outline" size="sm" leftIcon={<Download size={14} />}>
          Export Statement
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-line shadow-sm">
          <span className="text-xs text-muted block mb-1">Total Payouts (June)</span>
          <span className="text-2xl font-black text-oxford">LKR 43,320</span>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-line shadow-sm">
          <span className="text-xs text-muted block mb-1">Platform Processing (5%)</span>
          <span className="text-2xl font-black text-oxford">LKR 2,280</span>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-line shadow-sm">
          <span className="text-xs text-muted block mb-1">Pending Clearance</span>
          <span className="text-2xl font-black text-deep-sky">LKR 0</span>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden divide-y divide-line">
        {transactions.map((tx) => (
          <div key={tx.id} className="p-5 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-sm text-oxford">{tx.id}</span>
                <Badge color="success">{tx.status}</Badge>
              </div>
              <p className="text-xs text-muted mt-0.5">
                Order #{tx.orderId} • {tx.date}
              </p>
            </div>

            <div className="text-right">
              <span className="font-black text-oxford text-base block">LKR {tx.net.toLocaleString()}</span>
              <span className="text-[11px] text-muted">Gross: LKR {tx.amount.toLocaleString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
