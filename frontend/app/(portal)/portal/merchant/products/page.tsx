"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Package, Plus, Search, Edit, Trash2, ShieldCheck, CheckCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { products as initialProds } from "@/lib/data/products";

export default function MerchantProductsPage() {
  const [products, setProducts] = useState(initialProds);
  const [addModal, setAddModal] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Comfort");
  const [price, setPrice] = useState(5000);
  const [search, setSearch] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setProducts([
      ...products,
      {
        id: `prod-${Date.now()}`,
        name,
        description: "Merchant catalog pet accessory",
        category,
        price: Number(price),
        brand: "Pawfect Seller",
        image: "https://images.unsplash.com/photo-1583511655826-05700442d10d?auto=format&fit=crop&w=400&q=80",
        rating: 5.0,
        reviewCount: 0,
        inStock: true,
        stockCount: 15,
        merchantId: "m1",
        tags: ["new"],
        status: "approved",
      },
    ]);
    setAddModal(false);
    setName("");
  };

  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Merchant Product Catalog
          </h2>
          <p className="text-muted text-sm mt-1">
            Manage your pet store products, vet approval compliance, and active listings.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/portal/merchant/inventory">
            <Button variant="outline" size="sm">
              Stock Inventory
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => setAddModal(true)} leftIcon={<Plus size={16} />}>
            Add New Product
          </Button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-line flex items-center justify-between gap-4 shadow-sm">
        <div className="relative w-full max-w-xs">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-oxford/40" />
          <input
            type="text"
            placeholder="Search catalog..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-line text-xs sm:text-sm text-oxford focus:outline-none focus:ring-2 focus:ring-deep-sky"
          />
        </div>
        <span className="text-xs text-muted font-medium">{filtered.length} listings</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {filtered.map((p, idx) => (
          <div key={idx} className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm flex flex-col justify-between">
            <div className="relative aspect-square w-full">
              <Image src={p.image} alt={p.name} fill className="object-cover" />
              <div className="absolute top-3 left-3">
                <Badge color="success">Approved</Badge>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-deep-sky">{p.category}</span>
                <h4 className="font-heading font-bold text-oxford text-base leading-snug mt-0.5">{p.name}</h4>
              </div>

              <div className="mt-4 pt-3 border-t border-line flex items-center justify-between">
                <span className="font-black text-oxford text-base">LKR {p.price.toLocaleString()}</span>
                <button className="text-xs text-red-500 hover:underline">Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add Product to Store" size="md">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-oxford block mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white"
              >
                <option value="Comfort">Comfort</option>
                <option value="Treats">Treats</option>
                <option value="Walks">Walks</option>
                <option value="Wellness">Wellness</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-oxford block mb-1">Price (LKR)</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" size="sm" type="button" onClick={() => setAddModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Submit for Verification
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
