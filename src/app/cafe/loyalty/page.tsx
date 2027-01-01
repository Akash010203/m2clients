"use client";

import { useEffect, useState } from "react";
import { Gift, Plus } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { CafeCustomerRow } from "@/lib/cafe/types";
import { formatCafeInr } from "@/lib/cafe/validation";

export default function CafeLoyaltyPage() {
  const [customers, setCustomers] = useState<CafeCustomerRow[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const load = async () => {
    const res = await fetch("/api/cafe/menu", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setCustomers(json.customers ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/cafe/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "customer", name, phone }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      setPhone("");
      void load();
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Gift className="h-5 w-5 text-amber-600" />
              Loyalty Customers
            </h1>
            <p className="text-xs text-slate-600">
              Earn 10% points per bill OR redeem 1 pt = ₹1 off (Earn XOR Redeem)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-4 text-xs font-bold text-white shadow-md"
          >
            <Plus className="h-4 w-4" /> Register Customer
          </button>
        </div>
      </LiquidGlass>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {customers.map((c) => (
          <LiquidGlass key={c.id} interactive radius={28} className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-base font-bold text-slate-900">{c.name}</p>
              <p className="text-xs text-slate-600">
                +91 {c.phone} • {c.visit_count} visits • Spent {formatCafeInr(c.total_spent)}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">
              {c.loyalty_points} pts
            </span>
          </LiquidGlass>
        ))}
      </div>

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Register Loyalty Customer">
        <form onSubmit={add} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Name *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Mobile Number *
            <input
              required
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-sm font-bold text-white"
          >
            Save Customer
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
