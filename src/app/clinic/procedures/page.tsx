"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { DcProcedureRow } from "@/lib/clinic-os/types";
import { formatClinicInr } from "@/lib/clinic-os/validation";

function ClinicProceduresInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [items, setItems] = useState<DcProcedureRow[]>([]);
  const [specialty, setSpecialty] = useState<"dental" | "vet">(niche === "vet" ? "vet" : "dental");
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("general");
  const [fee, setFee] = useState("1000");
  const [mins, setMins] = useState("30");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/clinic-os/procedures${qs}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok) {
      setSpecialty(json.specialty);
      setItems(json.procedures ?? []);
    }
  }, [qs]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/clinic-os/procedures${qs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        name,
        category,
        default_fee: Number(fee),
        duration_mins: Number(mins),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Failed" });
      return;
    }
    setOpen(false);
    setCode("");
    setName("");
    setMsg({ type: "ok", text: `Added ${json.procedure.code} — ${json.procedure.name}` });
    void load();
  };

  const remove = async (id: string) => {
    const p = new URLSearchParams();
    if (niche) p.set("niche", niche);
    p.set("id", id);
    const res = await fetch(`/api/clinic-os/procedures?${p.toString()}`, { method: "DELETE" });
    if (res.ok) void load();
  };

  const isVet = specialty === "vet";

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Procedure Codes &amp; Fee Catalog</h1>
            <p className="text-xs text-slate-600">
              {isVet
                ? "Standard veterinary exams, vaccines, grooming & surgery charges"
                : "Standard DCMS 10 dental procedure codes with configurable ₹ fee schedule"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-white shadow-md ${
              isVet
                ? "bg-gradient-to-b from-emerald-500 to-teal-600"
                : "bg-gradient-to-b from-sky-500 to-blue-600"
            }`}
          >
            <Plus className="h-4 w-4" /> Add Fee Code
          </button>
        </div>
      </LiquidGlass>

      {msg && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/85 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <LiquidGlass key={p.id} interactive radius={26} className="flex items-start justify-between gap-2 p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  {p.code}
                </span>
                <span className="text-[11px] capitalize text-slate-500">{p.category}</span>
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">{p.name}</p>
              <p className="mt-1 text-base font-bold text-blue-700">
                {formatClinicInr(Number(p.default_fee))}{" "}
                <span className="text-[11px] font-medium text-slate-500">• {p.duration_mins} min</span>
              </p>
            </div>
            <button
              type="button"
              aria-label="Delete code"
              onClick={() => void remove(p.id)}
              className="glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </LiquidGlass>
        ))}
      </div>

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Add Procedure Fee Code">
        <form onSubmit={add} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Code *
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder={isVet ? "V07" : "D11"}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
              Procedure Name *
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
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
              Fee (₹) *
              <input
                required
                type="number"
                min="0"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Minutes
              <input
                type="number"
                min="5"
                value={mins}
                onChange={(e) => setMins(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Fee Code
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}

export default function ClinicProceduresPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicProceduresInner />
    </Suspense>
  );
}
