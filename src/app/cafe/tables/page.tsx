"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { CafeTableRow } from "@/lib/cafe/types";

export default function CafeTablesPage() {
  const [tables, setTables] = useState<CafeTableRow[]>([]);
  const [open, setOpen] = useState(false);
  const [zone, setZone] = useState("Main Floor");
  const [label, setLabel] = useState("");
  const [capacity, setCapacity] = useState("4");

  const load = async () => {
    const res = await fetch("/api/cafe/menu", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setTables(json.tables ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/cafe/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "table", zone, label, capacity: Number(capacity) }),
    });
    if (res.ok) {
      setOpen(false);
      setLabel("");
      void load();
    }
  };

  const setStatus = async (id: string, status: "available" | "occupied" | "reserved") => {
    const res = await fetch("/api/cafe/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "table", id, status }),
    });
    if (res.ok) void load();
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/cafe/menu?entity=table&id=${id}`, { method: "DELETE" });
    if (res.ok) void load();
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Floors &amp; Tables</h1>
            <p className="text-xs text-slate-600">
              Manage seating zones, capacities &amp; live table availability
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-4 text-xs font-bold text-white shadow-md"
          >
            <Plus className="h-4 w-4" /> Add Table
          </button>
        </div>
      </LiquidGlass>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tables.map((t) => (
          <LiquidGlass key={t.id} interactive radius={26} className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-base font-bold text-slate-900">{t.label}</p>
                <p className="text-xs text-slate-600">{t.zone} • {t.capacity} seats</p>
              </div>
              <button
                type="button"
                aria-label="Delete table"
                onClick={() => void remove(t.id)}
                className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-full text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1 text-[10px] font-bold">
              {(["available", "occupied", "reserved"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => void setStatus(t.id, st)}
                  className={`min-h-[34px] rounded-full capitalize ${
                    t.status === st
                      ? st === "available"
                        ? "bg-emerald-600 text-white"
                        : st === "occupied"
                          ? "bg-amber-600 text-white"
                          : "bg-indigo-600 text-white"
                      : "glass-pill text-slate-700"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </LiquidGlass>
        ))}
      </div>

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Add Table">
        <form onSubmit={add} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Table Label *
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Table 6"
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Floor / Zone
              <input
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Seats
              <input
                type="number"
                min="1"
                max="24"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-sm font-bold text-white"
          >
            Save Table
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
