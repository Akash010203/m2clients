"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

export default function GymSettingsPage() {
  const [invoicePrefix, setInvoicePrefix] = useState("INV");
  const [gstPercent, setGstPercent] = useState("0");
  const [expiringDays, setExpiringDays] = useState("7");
  const [inactiveDays, setInactiveDays] = useState("7");
  const [timings, setTimings] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/gym/settings", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load settings");
        const s = json.settings;
        setInvoicePrefix(s.invoice_prefix ?? "INV");
        setGstPercent(String(s.gst_percent ?? 0));
        setExpiringDays(String(s.expiring_soon_days ?? 7));
        setInactiveDays(String(s.inactive_member_days ?? 7));
        setTimings(s.gym_timings ?? "");
      } catch (e) {
        setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gym/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_prefix: invoicePrefix,
          gst_percent: Number(gstPercent) || 0,
          expiring_soon_days: Number(expiringDays) || 7,
          inactive_member_days: Number(inactiveDays) || 7,
          gym_timings: timings || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save settings");
      setMsg({ type: "ok", text: "Gym operational settings saved!" });
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="glass-shimmer h-64 rounded-[30px]" />;
  }

  return (
    <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="max-w-2xl p-5 sm:p-6">
      <h1 className="text-xl font-bold text-slate-900">Gym Settings</h1>
      <p className="mt-0.5 text-xs text-slate-600">
        Invoice numbering, GST tax rate, expiry alert window &amp; inactive member nudge threshold
      </p>

      {msg && (
        <div
          className={`mt-4 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
            msg.type === "ok"
              ? "border-emerald-300 bg-emerald-50/85 text-emerald-800"
              : "border-rose-300 bg-rose-50/85 text-rose-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      <form onSubmit={save} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-700">
            Invoice Prefix
            <input
              required
              maxLength={12}
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            GST % (0 for non-GST)
            <input
              type="number"
              min="0"
              max="28"
              step="0.5"
              value={gstPercent}
              onChange={(e) => setGstPercent(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-700">
            Expiring Soon Alert (days before end)
            <input
              type="number"
              min="1"
              max="60"
              value={expiringDays}
              onChange={(e) => setExpiringDays(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Inactive Member Nudge (days absent)
            <input
              type="number"
              min="2"
              max="60"
              value={inactiveDays}
              onChange={(e) => setInactiveDays(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Gym Timings
          <input
            value={timings}
            onChange={(e) => setTimings(e.target.value)}
            className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            placeholder="Mon-Sat 6 AM - 10 PM, Sun 7 AM - 12 PM"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-6 text-sm font-bold text-white shadow-md disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </LiquidGlass>
  );
}
