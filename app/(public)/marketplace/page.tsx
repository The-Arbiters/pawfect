"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Search, ShoppingBag, Heart, Star, Plus, Check, ShieldCheck, ArrowRight } from "lucide-react";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import Badge from "@/components/ui/Badge";
import { products as initialProducts } from "@/lib/data/products";

const categories = [
  "All products",
  "Comfort",
  "Treats",
  "Walks",
  "Wellness",
  "Food & Nutrition",
  "Grooming Supplies",
];

export default function MarketplacePage() {
  const [selectedCategory, setSelectedCategory] = useState("All products");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<Array<{ id: string; name: string; price: number; quantity: number }>>([
    { id: "1", name: "Calming cloud bed", price: 20400, quantity: 1 }
  ]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  const toggleWishlist = (name: string) => {
    setWishlist((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const addToCart = (product: (typeof initialProducts)[0]) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.name === product.name);
      if (existing) {
        return prev.map((item) =>
          item.name === product.name ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { id: String(Date.now()), name: product.name, price: product.price, quantity: 1 }];
    });
    setNotification(`Added "${product.name}" to cart!`);
    setTimeout(() => setNotification(null), 3000);
  };

  const filteredProducts = initialProducts.filter((product) => {
    const matchesCategory =
      selectedCategory === "All products" || product.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="min-h-screen bg-soft-white py-8">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-oxford text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-deep-sky/30 transition-all animate-bounce">
          <Check className="w-5 h-5 text-deep-sky" />
          <span className="text-sm font-medium">{notification}</span>
        </div>
      )}

      {/* Hero Banner */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12">
        <div className="relative rounded-3xl bg-gradient-to-r from-oxford via-[#002f6c] to-oxford text-white overflow-hidden p-8 sm:p-12 lg:p-16 shadow-xl border border-oxford">
          <div className="absolute right-0 top-0 w-1/2 h-full opacity-10 pointer-events-none bg-[radial-gradient(#00BFFE_1px,transparent_1px)] [background-size:16px_16px]" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cream/15 text-cream text-xs font-semibold mb-4 border border-cream/20">
              <ShieldCheck className="w-4 h-4 text-deep-sky" />
              100% Vet-Verified & Ethical Brands
            </div>
            <h1 className="text-3xl sm:text-5xl font-black font-heading tracking-tight mb-4 text-white">
              Good things for <span className="text-deep-sky">very good pets</span>.
            </h1>
            <p className="text-white/80 text-base sm:text-lg mb-8 leading-relaxed">
              Curated nutrition, wellness gear, and enrichment essentials approved by certified Sri Lankan veterinarians.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 max-w-lg">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-oxford/40 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search toys, food, vitamins..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white text-oxford placeholder-oxford/40 focus:outline-none focus:ring-2 focus:ring-deep-sky shadow-md text-sm"
                />
              </div>
              <Link href="/portal/orders-payments">
                <Button variant="secondary" size="md" className="w-full sm:w-auto h-full flex items-center justify-center gap-2">
                  <ShoppingBag className="w-4 h-4" />
                  Cart ({cartCount})
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Category Pills Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-5 py-2.5 rounded-2xl text-sm font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? "bg-oxford text-white shadow-md shadow-oxford/20"
                  : "bg-white text-text hover:bg-cream/50 border border-line"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-6">
          <p className="text-muted text-sm font-medium">
            Showing <span className="font-bold text-oxford">{filteredProducts.length}</span> curated items
          </p>
          <div className="text-xs text-muted font-medium bg-cream/70 border border-cream px-3 py-1.5 rounded-xl">
            🚚 Same-day dispatch available in Colombo
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-line">
            <ShoppingBag className="w-12 h-12 text-muted mx-auto mb-3 opacity-40" />
            <h3 className="text-lg font-bold text-oxford">No matching essentials found</h3>
            <p className="text-sm text-muted mt-1">Try another search keyword or category filter</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredProducts.map((p) => {
              const isWishlisted = wishlist.includes(p.name);
              return (
                <div
                  key={p.name}
                  className="bg-white rounded-3xl overflow-hidden border border-line shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group"
                >
                  {/* Image Container */}
                  <div className="relative aspect-square w-full bg-soft-white overflow-hidden">
                    <Image
                      src={p.image}
                      alt={p.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3">
                      <span className="inline-flex items-center gap-1 bg-white/90 backdrop-blur px-2.5 py-1 rounded-full text-xs font-bold text-oxford shadow-sm border border-white">
                        <ShieldCheck className="w-3.5 h-3.5 text-deep-sky" />
                        Vet Approved
                      </span>
                    </div>
                    <button
                      onClick={() => toggleWishlist(p.name)}
                      className="absolute top-3 right-3 p-2.5 rounded-full bg-white/90 backdrop-blur text-oxford/70 hover:text-red-500 hover:bg-white shadow-sm transition-all"
                      aria-label="Wishlist item"
                    >
                      <Heart className={`w-4 h-4 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`} />
                    </button>
                  </div>

                  {/* Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-muted mb-1.5">
                        <span className="font-semibold uppercase tracking-wider text-deep-sky">{p.category}</span>
                        <div className="flex items-center gap-1 text-amber-500 font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>4.9</span>
                        </div>
                      </div>
                      <h3 className="font-heading font-bold text-oxford text-lg leading-snug group-hover:text-deep-sky transition-colors">
                        {p.name}
                      </h3>
                      <p className="text-xs text-muted mt-1">Ethically manufactured · Tested for pet safety</p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-line flex items-center justify-between">
                      <div>
                        <span className="text-xs text-muted block">Price</span>
                        <span className="text-lg font-black text-oxford">
                          LKR {p.price.toLocaleString()}
                        </span>
                      </div>
                      <button
                        onClick={() => addToCart(p)}
                        className="p-3 rounded-2xl bg-oxford text-white hover:bg-deep-sky hover:text-oxford transition-all shadow-md active:scale-95"
                        aria-label={`Add ${p.name} to cart`}
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
