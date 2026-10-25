"use client";

import { useState } from "react";
import { Layers, AlertTriangle, CheckCircle, Plus, Minus, Save } from "lucide-react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { products } from "@/lib/data/products";

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  stock: number;
  threshold: number;
}

export default function MerchantInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([
    { id: "1", name: products[0].name, category: products[0].category, stock: 12, threshold: 5 },
    { id: "2", name: products[1].name, category: products[1].category, stock: 4, threshold: 10 },
    { id: "3", name: products[2].name, category: products[2].category, stock: 25, threshold: 8 },
    { id: "4", name: products[3].name, category: products[3].category, stock: 2, threshold: 5 },
  ]);
  const [saved, setSaved] = useState(false);

  const updateStock = (id: string, delta: number) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, stock: Math.max(0, it.stock + delta) } : it))
    );
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
            Store Inventory & Stock Levels
          </h2>
          <p className="text-muted text-sm mt-1">
            Real-time warehouse tracking, reorder thresholds, and low stock warnings.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
          }}
          leftIcon={<Save size={16} />}
        >
          Update Stock Levels
        </Button>
      </div>

      {saved && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-semibold">
          <CheckCircle size={18} className="text-emerald-600" />
          Warehouse inventory quantities updated!
        </div>
      )}

      <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden divide-y divide-line">
        {items.map((item) => {
          const isLow = item.stock <= item.threshold;
          return (
            <div key={item.id} className="p-5 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-heading font-bold text-oxford text-base">{item.name}</h4>
                  {isLow ? (
                    <Badge color="danger">Low Stock Alert</Badge>
                  ) : (
                    <Badge color="success">In Stock</Badge>
                  )}
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Category: {item.category} • Reorder threshold: {item.threshold} units
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => updateStock(item.id, -1)}
                  className="w-8 h-8 rounded-xl border border-line flex items-center justify-center text-oxford hover:bg-soft-white"
                >
                  <Minus size={14} />
                </button>
                <span className="font-black text-oxford text-lg min-w-8 text-center">
                  {item.stock}
                </span>
                <button
                  onClick={() => updateStock(item.id, 1)}
                  className="w-8 h-8 rounded-xl border border-line flex items-center justify-center text-oxford hover:bg-soft-white"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
