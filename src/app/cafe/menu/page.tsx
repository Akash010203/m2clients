"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { CafeProductRow } from "@/lib/cafe/types";
import { formatCafeInr } from "@/lib/cafe/validation";

export default function CafeMenuPage() {
  const [products, setProducts] = useState<CafeProductRow[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Coffee");
  const [price, setPrice] = useState("150");
  const [stock, setStock] = useState("50");
  const [isVeg, setIsVeg] = useState(true);

  const load = async () => {
    const res = await fetch("/api/cafe/menu", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setProducts(json.products ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/cafe/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "product",
        name,
        category,
        price_inr: Number(price),
        stock_qty: Number(stock),
        is_veg: isVeg,
      }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      void load();
    }
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/cafe/menu?entity=product&id=${id}`, { method: "DELETE" });
    if (res.ok) void load();
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Menu &amp; Stock</h1>
            <p className="text-xs text-slate-600">
              Add drinks, bakery, snacks, ₹ prices &amp; live inventory counts
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-4 text-xs font-bold text-white shadow-md"
          >
            <Plus className="h-4 w-4" /> Add Menu Item
          </button>
        </div>
      </LiquidGlass>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <LiquidGlass key={p.id} interactive radius={26} className="flex items-start justify-between gap-2 p-4">
            <div>
              <span className="text-[10px] font-bold uppercase text-amber-700">{p.category}</span>
              <p className="text-base font-bold text-slate-900">{p.name}</p>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {formatCafeInr(p.price_inr)}{" "}
                <span className="text-xs font-medium text-slate-500">• {p.stock_qty} in stock</span>
              </p>
            </div>
            <button
              type="button"
              aria-label="Delete item"
              onClick={() => void remove(p.id)}
              className="glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </LiquidGlass>
        ))}
      </div>

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Add Menu Item">
        <form onSubmit={add} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Item Name *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Category
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Price (₹) *
              <input
                required
                type="number"
                min="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Stock Qty
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={isVeg} onChange={(e) => setIsVeg(e.target.checked)} />
            Vegetarian Item
          </label>
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-sm font-bold text-white"
          >
            Save Item
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
