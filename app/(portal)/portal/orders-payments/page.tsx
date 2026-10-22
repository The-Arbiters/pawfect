"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ShoppingBag,
  CreditCard,
  Truck,
  CheckCircle2,
  Clock,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Plus,
  Minus,
  Trash2,
  Receipt,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { products } from "@/lib/data/products";

interface CartItem {
  id: string;
  name: string;
  price: number;
  category: string;
  image: string;
  quantity: number;
}

interface OrderRecord {
  id: string;
  date: string;
  status: "Processing" | "Shipped" | "Delivered" | "Cancelled";
  items: { name: string; price: number; quantity: number }[];
  total: number;
  payment: "Paid" | "Pending" | "Refunded";
  reference: string;
}

const initialHistory: OrderRecord[] = [
  {
    id: "PFT-250521-1842",
    date: "2025-05-21",
    status: "Processing",
    items: [{ name: "Wild salmon bites", price: 4200, quantity: 2 }],
    total: 9050,
    payment: "Paid",
    reference: "PAY-LK-883102",
  },
  {
    id: "PFT-250508-1617",
    date: "2025-05-08",
    status: "Shipped",
    items: [{ name: "Everyday walk set", price: 9600, quantity: 1 }],
    total: 10250,
    payment: "Paid",
    reference: "PAY-LK-879441",
  },
  {
    id: "PFT-250412-1390",
    date: "2025-04-12",
    status: "Delivered",
    items: [{ name: "Calming cloud bed", price: 20400, quantity: 1 }],
    total: 20400,
    payment: "Paid",
    reference: "PAY-LK-861209",
  },
];

export default function OrdersPaymentsPage() {
  const [cart, setCart] = useState<CartItem[]>([
    {
      id: "c1",
      name: "Calming cloud bed",
      price: 20400,
      category: "Comfort",
      image: products[0].image,
      quantity: 1,
    },
    {
      id: "c2",
      name: "Wild salmon bites",
      price: 4200,
      category: "Treats",
      image: products[1].image,
      quantity: 2,
    },
  ]);

  const [orders, setOrders] = useState<OrderRecord[]>(initialHistory);
  const [activeTab, setActiveTab] = useState<"cart" | "orders">("cart");
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<OrderRecord | null>(null);

  // Checkout inputs
  const [shippingAddress, setShippingAddress] = useState("No 42, Flower Road, Colombo 07");
  const [phone, setPhone] = useState("+94 77 123 4567");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cod">("card");

  const updateQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const deliveryFee = subtotal > 15000 ? 0 : 650;
  const grandTotal = subtotal + deliveryFee;

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const newOrder: OrderRecord = {
      id: `PFT-${Date.now().toString().slice(-6)}`,
      date: "Today",
      status: "Processing",
      items: cart.map((i) => ({ name: i.name, price: i.price, quantity: i.quantity })),
      total: grandTotal,
      payment: "Paid",
      reference: `PAY-LK-${Math.floor(100000 + Math.random() * 900000)}`,
    };

    setOrders([newOrder, ...orders]);
    setCart([]);
    setCheckoutModalOpen(false);
    setActiveTab("orders");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Orders & Secure Payments
          </h2>
          <p className="text-muted text-sm mt-1">
            Fulfill marketplace orders, track dispatch status, and view verified transaction receipts.
          </p>
        </div>

        <Link href="/marketplace">
          <Button variant="primary" size="sm" leftIcon={<ShoppingBag size={16} />}>
            Browse Marketplace
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-line pb-2">
        <button
          onClick={() => setActiveTab("cart")}
          className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
            activeTab === "cart"
              ? "bg-oxford text-white shadow-sm"
              : "text-muted hover:text-oxford hover:bg-white"
          }`}
        >
          Active Cart ({cart.reduce((a, b) => a + b.quantity, 0)})
        </button>
        <button
          onClick={() => setActiveTab("orders")}
          className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
            activeTab === "orders"
              ? "bg-oxford text-white shadow-sm"
              : "text-muted hover:text-oxford hover:bg-white"
          }`}
        >
          Order History ({orders.length})
        </button>
      </div>

      {/* Cart View */}
      {activeTab === "cart" && (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Cart Items List */}
          <div className="lg:col-span-2 space-y-4">
            {cart.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-line">
                <ShoppingBag className="w-12 h-12 text-muted mx-auto mb-3 opacity-30" />
                <h3 className="text-lg font-bold text-oxford">Your shopping cart is empty</h3>
                <p className="text-sm text-muted mt-1">Explore vet-approved nutrition and pet essentials</p>
                <Link href="/marketplace" className="inline-block mt-4">
                  <Button variant="primary" size="sm">
                    Go to Marketplace
                  </Button>
                </Link>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl p-4 sm:p-5 border border-line shadow-sm flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-line">
                      <Image src={item.image} alt={item.name} fill className="object-cover" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-deep-sky uppercase tracking-wider">
                        {item.category}
                      </span>
                      <h4 className="font-heading font-bold text-oxford text-base">{item.name}</h4>
                      <p className="text-xs text-muted">LKR {item.price.toLocaleString()} each</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-soft-white border border-line rounded-xl px-2 py-1">
                      <button
                        onClick={() => updateQuantity(item.id, -1)}
                        className="p-1 text-oxford hover:text-red-500 transition-colors"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="text-xs font-bold text-oxford min-w-4 text-center">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        className="p-1 text-oxford hover:text-deep-sky transition-colors"
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <div className="text-right min-w-24">
                      <span className="font-black text-oxford text-base">
                        LKR {(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Summary Card */}
          {cart.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-line shadow-sm h-fit space-y-4">
              <h3 className="font-heading font-bold text-oxford text-lg border-b border-line pb-3">
                Order Summary
              </h3>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted">
                  <span>Subtotal</span>
                  <span className="font-semibold text-oxford">LKR {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>Standard Delivery</span>
                  <span>{deliveryFee === 0 ? "FREE" : `LKR ${deliveryFee}`}</span>
                </div>
                {deliveryFee === 0 && (
                  <p className="text-[11px] text-emerald-600 font-bold">
                    🎉 Free delivery applied (Orders above LKR 15,000)
                  </p>
                )}
                <div className="border-t border-line pt-3 flex justify-between text-base font-black text-oxford">
                  <span>Total Amount</span>
                  <span>LKR {grandTotal.toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={() => setCheckoutModalOpen(true)}
                  className="shadow-md"
                >
                  Proceed to Secure Checkout
                </Button>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-muted pt-1">
                <ShieldCheck size={14} className="text-deep-sky" />
                <span>Encrypted 256-bit payment gateway</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Orders History View */}
      {activeTab === "orders" && (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-3xl p-6 border border-line shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-6"
            >
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-xs font-mono font-bold text-oxford">{order.id}</span>
                  <span>•</span>
                  <span className="text-xs text-muted">{order.date}</span>
                  <Pill
                    color={
                      order.status === "Delivered"
                        ? "green"
                        : order.status === "Shipped"
                        ? "sky"
                        : order.status === "Processing"
                        ? "yellow"
                        : "red"
                    }
                    size="sm"
                  >
                    {order.status}
                  </Pill>
                </div>

                <div className="text-sm font-semibold text-oxford">
                  {order.items.map((i) => `${i.name} (x${i.quantity})`).join(", ")}
                </div>

                <div className="flex items-center gap-3 mt-2 text-xs text-muted">
                  <span>
                    Payment Reference: <strong className="text-oxford">{order.reference}</strong>
                  </span>
                  <span>•</span>
                  <Badge color="success">{order.payment}</Badge>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-3 sm:pt-0">
                <div className="sm:text-right">
                  <span className="text-xs text-muted block">Total Paid</span>
                  <span className="font-black text-oxford text-lg">
                    LKR {order.total.toLocaleString()}
                  </span>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Receipt size={14} />}
                  onClick={() => setSelectedReceipt(order)}
                >
                  Receipt
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Checkout Modal */}
      <Modal
        open={checkoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        title="Complete Order & Delivery"
        size="md"
      >
        <form onSubmit={handleCheckout} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Delivery Address *</label>
            <input
              type="text"
              required
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Contact Phone *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-oxford block mb-1.5">Payment Method *</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("card")}
                className={`p-3 rounded-2xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  paymentMethod === "card"
                    ? "border-deep-sky bg-deep-sky/5 text-oxford shadow-sm"
                    : "border-line text-muted bg-soft-white"
                }`}
              >
                <CreditCard size={16} /> Credit / Debit Card
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("cod")}
                className={`p-3 rounded-2xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  paymentMethod === "cod"
                    ? "border-deep-sky bg-deep-sky/5 text-oxford shadow-sm"
                    : "border-line text-muted bg-soft-white"
                }`}
              >
                <Truck size={16} /> Cash on Delivery
              </button>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-soft-white border border-line space-y-1.5 text-xs">
            <div className="flex justify-between text-muted">
              <span>Items Subtotal:</span>
              <span className="font-semibold text-oxford">LKR {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Delivery Charges:</span>
              <span>LKR {deliveryFee}</span>
            </div>
            <div className="border-t border-line pt-2 flex justify-between font-black text-sm text-oxford">
              <span>Payable Total:</span>
              <span>LKR {grandTotal.toLocaleString()}</span>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setCheckoutModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Confirm & Pay LKR {grandTotal.toLocaleString()}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Digital Receipt Modal */}
      {selectedReceipt && (
        <Modal
          open={!!selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
          title={`Order Receipt: ${selectedReceipt.id}`}
          size="md"
        >
          <div className="space-y-4 p-2">
            <div className="text-center pb-4 border-b border-line">
              <h3 className="font-heading font-black text-xl text-oxford">Pawfect Marketplace LK</h3>
              <p className="text-xs text-muted mt-0.5">Verified Supply Chain Transaction</p>
              <p className="text-xs text-deep-sky font-mono font-bold mt-1">
                Ref: {selectedReceipt.reference}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              {selectedReceipt.items.map((it, idx) => (
                <div key={idx} className="flex justify-between py-1 border-b border-dashed border-line">
                  <span>
                    {it.name} x {it.quantity}
                  </span>
                  <span className="font-bold text-oxford">
                    LKR {(it.price * it.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-between font-black text-base text-oxford pt-2">
              <span>Total Paid:</span>
              <span>LKR {selectedReceipt.total.toLocaleString()}</span>
            </div>

            <div className="flex justify-end pt-3">
              <Button variant="primary" size="sm" onClick={() => setSelectedReceipt(null)}>
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
