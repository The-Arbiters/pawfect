"use client";

import { useState } from "react";
import { Truck, CheckCircle2, Clock, Phone, Search } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";

interface MerchantOrder {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  items: string;
  total: number;
  date: string;
  status: "New Order" | "Packing" | "Shipped" | "Delivered";
}

const initialOrders: MerchantOrder[] = [
  {
    id: "PW-8042",
    customerName: "Lochana Perera",
    phone: "+94 77 123 4567",
    address: "Colombo 07",
    items: "Calming cloud bed (x1)",
    total: 20400,
    date: "Today at 10:14 AM",
    status: "New Order",
  },
  {
    id: "PW-8041",
    customerName: "Dilshan Silva",
    phone: "+94 77 987 6543",
    address: "Nugegoda",
    items: "Wild salmon bites (x2)",
    total: 8400,
    date: "Yesterday",
    status: "Packing",
  },
  {
    id: "PW-8039",
    customerName: "Amaya Bandara",
    phone: "+94 71 456 7890",
    address: "Rajagiriya",
    items: "Everyday walk set (x1), Dental care kit (x1)",
    total: 16800,
    date: "23 June 2025",
    status: "Shipped",
  },
];

export default function MerchantOrdersPage() {
  const [orders, setOrders] = useState<MerchantOrder[]>(initialOrders);

  const updateStatus = (id: string, status: MerchantOrder["status"]) => {
    setOrders(orders.map((o) => (o.id === id ? { ...o, status } : o)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Store Orders & Fulfillment Queue
          </h2>
          <p className="text-muted text-sm mt-1">
            Dispatch marketplace customer orders and manage courier shipping tracking.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {orders.map((order) => (
          <div
            key={order.id}
            className="bg-white rounded-3xl p-6 border border-line shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="font-mono font-bold text-oxford text-sm">#{order.id}</span>
                <span>•</span>
                <span className="text-xs text-muted">{order.date}</span>
                <Pill
                  color={
                    order.status === "New Order"
                      ? "yellow"
                      : order.status === "Packing"
                      ? "sky"
                      : "green"
                  }
                  size="sm"
                >
                  {order.status}
                </Pill>
              </div>

              <h4 className="font-heading font-bold text-oxford text-base">{order.items}</h4>

              <div className="text-xs text-muted mt-2 space-y-0.5">
                <p>Customer: <strong className="text-oxford">{order.customerName}</strong> ({order.phone})</p>
                <p>Delivery: {order.address}</p>
              </div>

              <span className="font-black text-oxford text-base block mt-3">
                LKR {order.total.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
              {order.status === "New Order" && (
                <Button variant="primary" size="sm" onClick={() => updateStatus(order.id, "Packing")}>
                  Mark Packing
                </Button>
              )}
              {order.status === "Packing" && (
                <Button variant="secondary" size="sm" onClick={() => updateStatus(order.id, "Shipped")}>
                  Handover to Courier
                </Button>
              )}
              {order.status === "Shipped" && (
                <Button variant="outline" size="sm" onClick={() => updateStatus(order.id, "Delivered")}>
                  Confirm Delivered
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
