"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  MessageCircle,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { GymFollowUpRow, GymPlanRow } from "@/lib/gym/types";
import { formatInr } from "@/lib/gym/validation";
import { formatDateIndian, todayIstIso } from "@/lib/templates/presets";

interface EnrichedEnquiry {
  id: string;
  name: string;
  phone: string;
  goal: string | null;
  source: string | null;
  status: "lead" | "trial" | "converted" | "lost";
  enquiry_date: string;
  start_by: string | null;
  notes: string | null;
  interestedPlanName: string | null;
  followUps: GymFollowUpRow[];
  waUrl: string;
}

const TABS = ["all", "lead", "trial", "converted", "lost"] as const;

export default function GymEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<EnrichedEnquiry[]>([]);
  const [plans, setPlans] = useState<GymPlanRow[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [newOpen, setNewOpen] = useState(false);
  const [followUpTarget, setFollowUpTarget] = useState<EnrichedEnquiry | null>(null);
  const [convertTarget, setConvertTarget] = useState<EnrichedEnquiry | null>(null);
  const [saving, setSaving] = useState(false);

  // New Enquiry form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [goal, setGoal] = useState("weight_loss");
  const [source, setSource] = useState("walk_in");
  const [planId, setPlanId] = useState("");
  const [followUpDate, setFollowUpDate] = useState(() => todayIstIso());
  const [notes, setNotes] = useState("");

  // Follow-up form
  const [fuDate, setFuDate] = useState(() => todayIstIso());
  const [fuMethod, setFuMethod] = useState<"call" | "whatsapp" | "walk_in">("call");
  const [fuNote, setFuNote] = useState("");

  // Convert form
  const [convPlanId, setConvPlanId] = useState("");
  const [convStart, setConvStart] = useState(() => todayIstIso());
  const [convDiscount, setConvDiscount] = useState("0");
  const [convPaid, setConvPaid] = useState("");
  const [convMethod, setConvMethod] = useState<"cash" | "upi" | "card" | "bank_transfer">("upi");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filter !== "all" ? `?status=${filter}` : "";
      const res = await fetch(`/api/gym/enquiries${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load enquiries");
      setEnquiries(json.enquiries ?? []);
      setPlans(json.plans ?? []);
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const createEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gym/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          goal,
          source,
          interested_plan_id: planId || null,
          follow_up_date: followUpDate || null,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save enquiry");
      setNewOpen(false);
      setName("");
      setPhone("");
      setNotes("");
      setMsg({ type: "ok", text: `Saved enquiry for ${json.enquiry.name}` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const patchEnquiry = async (body: Record<string, unknown>, okText: string) => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gym/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      setMsg({ type: "ok", text: okText });
      void load();
      return true;
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const deleteEnquiry = async (id: string) => {
    const res = await fetch(`/api/gym/enquiries?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setMsg({ type: "ok", text: "Enquiry removed" });
      void load();
    }
  };

  const openConvert = (enq: EnrichedEnquiry) => {
    setConvertTarget(enq);
    const p = plans[0];
    setConvPlanId(p?.id ?? "");
    setConvStart(todayIstIso());
    setConvDiscount("0");
    setConvPaid(p ? String(Number(p.fee_inr) + Number(p.admission_fee_inr || 0)) : "");
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Enquiries &amp; Leads CRM</h1>
            <p className="text-xs text-slate-600">
              Track walk-in &amp; Instagram leads, schedule follow-ups, convert to paying members in 1 click
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
          >
            <Plus className="h-4 w-4" /> New Enquiry
          </button>
        </div>

        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-0.5">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={
                filter === t
                  ? "min-h-[40px] shrink-0 rounded-full bg-slate-900 px-4 text-xs font-bold capitalize text-white"
                  : "glass-pill min-h-[40px] shrink-0 rounded-full px-4 text-xs font-bold capitalize text-slate-800"
              }
            >
              {t}
            </button>
          ))}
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
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="glass-shimmer h-40 rounded-[28px]" />
          ))}
        </div>
      ) : enquiries.length === 0 ? (
        <LiquidGlass radius={28} className="p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">No enquiries in this stage.</p>
        </LiquidGlass>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {enquiries.map((enq) => (
            <LiquidGlass
              key={enq.id}
              interactive
              radius={28}
              bezel={22}
              depth={40}
              zoom={1.08}
              fringe={0.16}
              blur={0.9}
              className="flex flex-col justify-between gap-3 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{enq.name}</h2>
                  <p className="text-xs text-slate-600">
                    +91 {enq.phone} • {enq.source ?? "walk_in"}
                    {enq.interestedPlanName ? ` • ${enq.interestedPlanName}` : ""}
                  </p>
                </div>
                <select
                  value={enq.status}
                  onChange={(e) =>
                    void patchEnquiry(
                      { action: "status", enquiryId: enq.id, status: e.target.value },
                      `Status updated to ${e.target.value}`
                    )
                  }
                  className="glass-input min-h-[34px] rounded-full px-3 text-xs font-bold capitalize"
                >
                  <option value="lead">Lead</option>
                  <option value="trial">Trial</option>
                  <option value="converted">Converted</option>
                  <option value="lost">Lost</option>
                </select>
              </div>

              {enq.notes && (
                <p className="rounded-xl bg-white/50 px-3 py-2 text-xs text-slate-700">
                  {enq.notes}
                </p>
              )}

              {enq.followUps.length > 0 && (
                <div className="space-y-1.5">
                  {enq.followUps.map((fu) => (
                    <div
                      key={fu.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/55 px-3 py-1.5 text-[11px]"
                    >
                      <span className={fu.done ? "line-through text-slate-400" : "font-semibold text-slate-700"}>
                        {formatDateIndian(fu.due_date)} • {fu.method}
                        {fu.outcome ? ` — ${fu.outcome}` : ""}
                      </span>
                      {!fu.done && (
                        <button
                          type="button"
                          onClick={() =>
                            void patchEnquiry(
                              { action: "complete_follow_up", followUpId: fu.id, outcome: "Done" },
                              "Follow-up marked done"
                            )
                          }
                          className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Done
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {enq.status !== "converted" && (
                  <button
                    type="button"
                    onClick={() => openConvert(enq)}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3 text-xs font-bold text-white"
                  >
                    <UserCheck className="h-3.5 w-3.5" /> Convert
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setFollowUpTarget(enq);
                    setFuDate(todayIstIso());
                    setFuNote("");
                  }}
                  className="glass-pill min-h-[38px] rounded-full px-3 text-xs font-bold text-slate-800"
                >
                  + Follow-up
                </button>
                <a
                  href={enq.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WA
                </a>
                <button
                  type="button"
                  aria-label="Delete enquiry"
                  onClick={() => void deleteEnquiry(enq.id)}
                  className="glass-pill inline-flex min-h-[38px] w-[38px] items-center justify-center rounded-full text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </LiquidGlass>
          ))}
        </div>
      )}

      {/* New Enquiry Modal */}
      <GymPortalModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New Enquiry / Lead"
      >
        <form onSubmit={createEnquiry} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              Phone *
              <input
                required
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Goal
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="weight_loss">Weight Loss</option>
                <option value="muscle_gain">Muscle Gain</option>
                <option value="fitness">Fitness</option>
                <option value="strength">Strength</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Source
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="walk_in">Walk-in</option>
                <option value="instagram">Instagram</option>
                <option value="google">Google</option>
                <option value="referral">Referral</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Interested Plan
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="">Undecided</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatInr(p.fee_inr)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              First Follow-up Date
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Notes
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="glass-input mt-1 w-full rounded-2xl p-3 text-sm"
              placeholder="Preferred timing, trial request..."
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Saving..." : "Save Enquiry"}
          </button>
        </form>
      </GymPortalModal>

      {/* Add Follow-up Modal */}
      <GymPortalModal
        open={Boolean(followUpTarget)}
        onClose={() => setFollowUpTarget(null)}
        title={`Schedule Follow-up: ${followUpTarget?.name ?? ""}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!followUpTarget) return;
            const ok = await patchEnquiry(
              {
                action: "add_follow_up",
                enquiryId: followUpTarget.id,
                due_date: fuDate,
                method: fuMethod,
                outcome: fuNote || null,
              },
              "Follow-up scheduled"
            );
            if (ok) setFollowUpTarget(null);
          }}
          className="space-y-3"
        >
          <label className="block text-xs font-semibold text-slate-700">
            Due Date
            <input
              required
              type="date"
              value={fuDate}
              onChange={(e) => setFuDate(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Method
            <select
              value={fuMethod}
              onChange={(e) => setFuMethod(e.target.value as "call" | "whatsapp" | "walk_in")}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              <option value="call">Phone Call</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="walk_in">Walk-in</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Note (optional)
            <input
              value={fuNote}
              onChange={(e) => setFuNote(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              placeholder="Call after 6 PM"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Follow-up
          </button>
        </form>
      </GymPortalModal>

      {/* Convert Modal */}
      <GymPortalModal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title={`Convert ${convertTarget?.name ?? ""} to Member`}
        subtitle="Creates member profile, subscription & invoice automatically"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!convertTarget) return;
            const ok = await patchEnquiry(
              {
                action: "convert",
                enquiryId: convertTarget.id,
                planId: convPlanId,
                startDate: convStart,
                discountAmount: Number(convDiscount) || 0,
                initialPayment: Number(convPaid) || 0,
                paymentMethod: convMethod,
              },
              `${convertTarget.name} converted to active member!`
            );
            if (ok) setConvertTarget(null);
          }}
          className="space-y-3"
        >
          <label className="block text-xs font-semibold text-slate-700">
            Membership Plan *
            <select
              required
              value={convPlanId}
              onChange={(e) => {
                setConvPlanId(e.target.value);
                const p = plans.find((x) => x.id === e.target.value);
                if (p) {
                  setConvPaid(String(Number(p.fee_inr) + Number(p.admission_fee_inr || 0)));
                }
              }}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.duration_days}d) — {formatInr(p.fee_inr)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Start Date
              <input
                type="date"
                value={convStart}
                onChange={(e) => setConvStart(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Discount (₹)
              <input
                type="number"
                min="0"
                value={convDiscount}
                onChange={(e) => setConvDiscount(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Paid Now (₹)
              <input
                type="number"
                min="0"
                value={convPaid}
                onChange={(e) => setConvPaid(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Payment Mode
            <select
              value={convMethod}
              onChange={(e) =>
                setConvMethod(e.target.value as "cash" | "upi" | "card" | "bank_transfer")
              }
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Converting..." : "Convert & Issue Invoice"}
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
