"use client";

import { useEffect, useState } from "react";
import { Layers, Plus, Trash2 } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { GymPlanRow, GymServiceRow } from "@/lib/gym/types";
import { formatInr } from "@/lib/gym/validation";

export default function GymPlansPage() {
  const [services, setServices] = useState<GymServiceRow[]>([]);
  const [plans, setPlans] = useState<GymPlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [svcOpen, setSvcOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);

  const [svcName, setSvcName] = useState("");
  const [svcDesc, setSvcDesc] = useState("");

  const [pName, setPName] = useState("");
  const [pCode, setPCode] = useState("");
  const [pServiceId, setPServiceId] = useState("");
  const [pDays, setPDays] = useState("30");
  const [pFee, setPFee] = useState("1500");
  const [pAdm, setPAdm] = useState("0");
  const [pDesc, setPDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gym/plans", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load plans");
      setServices(json.services ?? []);
      setPlans(json.plans ?? []);
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const addService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/gym/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "service", name: svcName, description: svcDesc || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setSvcOpen(false);
      setSvcName("");
      setSvcDesc("");
      setMsg({ type: "ok", text: `Added service "${json.item.name}"` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const addPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/gym/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "plan",
          name: pName,
          code: pCode || null,
          service_id: pServiceId || null,
          duration_days: Number(pDays),
          fee_inr: Number(pFee),
          admission_fee_inr: Number(pAdm) || 0,
          description: pDesc || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setPlanOpen(false);
      setPName("");
      setPCode("");
      setPDesc("");
      setMsg({ type: "ok", text: `Created plan "${json.item.name}"` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (entity: "service" | "plan", id: string) => {
    const res = await fetch(`/api/gym/plans?entity=${entity}&id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setMsg({ type: "ok", text: `Deleted ${entity}` });
      void load();
    }
  };

  const svcNameById = new Map(services.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-5">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Services &amp; Membership Plans</h1>
            <p className="text-xs text-slate-600">
              Configure gym floor categories, durations, tuition fees &amp; one-time admission fees
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSvcOpen(true)}
              className="glass-pill inline-flex min-h-[42px] items-center gap-1 rounded-full px-4 text-xs font-bold text-slate-800"
            >
              <Plus className="h-3.5 w-3.5 text-sky-700" /> Add Service
            </button>
            <button
              type="button"
              onClick={() => setPlanOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
            >
              <Plus className="h-3.5 w-3.5" /> Add Plan
            </button>
          </div>
        </div>
      </LiquidGlass>

      {msg && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
            msg.type === "ok"
              ? "border-emerald-300 bg-emerald-50/85 text-emerald-800"
              : "border-rose-300 bg-rose-50/85 text-rose-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      {loading ? (
        <div className="glass-shimmer h-40 rounded-[28px]" />
      ) : (
        <>
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-1.5 px-1 text-sm font-bold text-slate-900">
              <Layers className="h-4 w-4 text-sky-600" /> Services ({services.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {services.map((s) => (
                <LiquidGlass key={s.id} interactive radius={26} className="flex items-start justify-between gap-2 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{s.name}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{s.description || "Active service"}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete service"
                    onClick={() => void remove("service", s.id)}
                    className="glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </LiquidGlass>
              ))}
            </div>
          </section>

          <section className="space-y-2.5">
            <h2 className="px-1 text-sm font-bold text-slate-900">
              Membership Plans ({plans.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {plans.map((p) => (
                <LiquidGlass key={p.id} interactive radius={28} className="flex flex-col justify-between gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-base font-bold text-slate-900">{p.name}</p>
                        {p.code && (
                          <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {p.code}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {p.service_id ? svcNameById.get(p.service_id) ?? "Gym" : "All Access"} • {p.duration_days} days
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete plan"
                      onClick={() => void remove("plan", p.id)}
                      className="glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="rounded-2xl bg-white/55 px-3 py-2 text-xs">
                    <span className="text-lg font-bold text-blue-700">{formatInr(p.fee_inr)}</span>
                    {Number(p.admission_fee_inr) > 0 && (
                      <span className="ml-2 text-slate-600">
                        + {formatInr(p.admission_fee_inr)} admission
                      </span>
                    )}
                    {p.description && <p className="mt-1 text-slate-600">{p.description}</p>}
                  </div>
                </LiquidGlass>
              ))}
            </div>
          </section>
        </>
      )}

      <GymPortalModal open={svcOpen} onClose={() => setSvcOpen(false)} title="Add Gym Service">
        <form onSubmit={addService} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Service Name *
            <input
              required
              value={svcName}
              onChange={(e) => setSvcName(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              placeholder="e.g. Zumba & Aerobics"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Description
            <input
              value={svcDesc}
              onChange={(e) => setSvcDesc(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Service
          </button>
        </form>
      </GymPortalModal>

      <GymPortalModal open={planOpen} onClose={() => setPlanOpen(false)} title="Add Membership Plan">
        <form onSubmit={addPlan} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
              Plan Name *
              <input
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder="e.g. Annual VIP"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Code
              <input
                value={pCode}
                onChange={(e) => setPCode(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder="Y12"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Service Category
            <select
              value={pServiceId}
              onChange={(e) => setPServiceId(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              <option value="">All Access</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Days *
              <input
                required
                type="number"
                min="1"
                value={pDays}
                onChange={(e) => setPDays(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Fee (₹) *
              <input
                required
                type="number"
                min="0"
                value={pFee}
                onChange={(e) => setPFee(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Adm. Fee (₹)
              <input
                type="number"
                min="0"
                value={pAdm}
                onChange={(e) => setPAdm(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Description
            <input
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Plan
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
