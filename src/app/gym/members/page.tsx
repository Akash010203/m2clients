"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Plus,
  ReceiptIndianRupee,
  RefreshCw,
  Search,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { GymPlanRow } from "@/lib/gym/types";
import { formatInr } from "@/lib/gym/validation";
import { formatDateIndian, todayIstIso } from "@/lib/templates/presets";

interface EnrichedMember {
  id: string;
  member_code: string;
  name: string;
  phone: string;
  email: string | null;
  gender: string | null;
  goal: string | null;
  status: "active" | "inactive" | "frozen";
  joined_on: string;
  pendingDue: number;
  lastVisitedOn: string | null;
  waUrl: string;
  subscription: {
    id: string;
    plan_name: string;
    start_date: string;
    end_date: string;
    liveStatus: string | null;
  } | null;
}

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "expiring", label: "Expiring" },
  { key: "expired", label: "Expired" },
  { key: "frozen", label: "Frozen" },
] as const;

export default function GymMembersPage() {
  const [members, setMembers] = useState<EnrichedMember[]>([]);
  const [plans, setPlans] = useState<GymPlanRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [enrollOpen, setEnrollOpen] = useState(false);
  const [renewMember, setRenewMember] = useState<EnrichedMember | null>(null);
  const [saving, setSaving] = useState(false);

  // Enroll form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");
  const [goal, setGoal] = useState("fitness");
  const [healthIssue, setHealthIssue] = useState("");
  const [planId, setPlanId] = useState("");
  const [startDate, setStartDate] = useState(() => todayIstIso());
  const [discountAmount, setDiscountAmount] = useState("0");
  const [initialPayment, setInitialPayment] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card" | "bank_transfer">("upi");

  // Renew state
  const [renewPlanId, setRenewPlanId] = useState("");
  const [renewStart, setRenewStart] = useState(() => todayIstIso());
  const [renewDiscount, setRenewDiscount] = useState("0");
  const [renewPaid, setRenewPaid] = useState("");
  const [renewMethod, setRenewMethod] = useState<"cash" | "upi" | "card" | "bank_transfer">("upi");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (status !== "all") params.set("status", status);
      const res = await fetch(`/api/gym/members?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load members");
      setMembers(json.members ?? []);
      setPlans(json.plans ?? []);
      setPlanId((prev) => {
        if (prev || !json.plans?.[0]?.id) return prev;
        const first = json.plans[0];
        setInitialPayment(
          String(Number(first.fee_inr) + Number(first.admission_fee_inr || 0))
        );
        return first.id;
      });
    } catch (e) {
      setFeedback({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  }, [query, status]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const s = new URLSearchParams(window.location.search).get("status");
      if (s && STATUS_TABS.some((t) => t.key === s)) setStatus(s);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 180);
    return () => clearTimeout(timer);
  }, [load]);

  const selectedPlan = plans.find((p) => p.id === planId);
  const selectedRenewPlan = plans.find((p) => p.id === renewPlanId);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/gym/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          gender,
          goal,
          health_issue: healthIssue || null,
          plan_id: planId || null,
          start_date: startDate,
          discount_amount: Number(discountAmount) || 0,
          initial_payment: Number(initialPayment) || 0,
          payment_method: paymentMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to enroll member");
      setEnrollOpen(false);
      setName("");
      setPhone("");
      setHealthIssue("");
      setDiscountAmount("0");
      setFeedback({
        type: "ok",
        text: `Enrolled ${json.member.name} (${json.member.member_code})${json.invoice ? ` • Invoice ${json.invoice.number}` : ""}`,
      });
      void load();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (
    action: "freeze" | "resume" | "deactivate",
    memberId: string
  ) => {
    setFeedback(null);
    const res = await fetch("/api/gym/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, memberId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: json.error || "Action failed" });
      return;
    }
    setFeedback({ type: "ok", text: `Member updated (${action})` });
    void load();
  };

  const openRenew = (m: EnrichedMember) => {
    setRenewMember(m);
    const firstPlan = plans[0];
    setRenewPlanId(firstPlan?.id ?? "");
    setRenewStart(todayIstIso());
    setRenewDiscount("0");
    setRenewPaid(firstPlan ? String(firstPlan.fee_inr) : "");
  };

  const handleRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewMember) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/gym/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "renew",
          memberId: renewMember.id,
          planId: renewPlanId,
          startDate: renewStart,
          discountAmount: Number(renewDiscount) || 0,
          initialPayment: Number(renewPaid) || 0,
          paymentMethod: renewMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Renewal failed");
      setRenewMember(null);
      setFeedback({
        type: "ok",
        text: `Renewed ${renewMember.name}${json.invoice ? ` • Invoice ${json.invoice.number}` : ""}`,
      });
      void load();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Members &amp; Subscriptions</h1>
            <p className="text-xs text-slate-600">
              Enroll members, assign plans, auto-generate invoices, renew &amp; freeze
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEnrollOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md shadow-blue-500/25"
          >
            <Plus className="h-4 w-4" /> Enroll Member
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone, or GYM-0001..."
              className="glass-input min-h-[44px] w-full rounded-full pl-10 pr-4 text-sm text-slate-900"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatus(t.key)}
                className={
                  status === t.key
                    ? "min-h-[40px] shrink-0 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white"
                    : "glass-pill min-h-[40px] shrink-0 rounded-full px-3.5 text-xs font-bold text-slate-800"
                }
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </LiquidGlass>

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50/85 text-emerald-800"
              : "border-rose-300 bg-rose-50/85 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-shimmer h-36 rounded-[28px]" />
          ))}
        </div>
      ) : members.length === 0 ? (
        <LiquidGlass radius={28} className="p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">No members match this filter.</p>
        </LiquidGlass>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {members.map((m) => {
            const subStatus = m.subscription?.liveStatus ?? "none";
            const badgeClass =
              m.status === "frozen"
                ? "bg-sky-100 text-sky-800"
                : subStatus === "expired"
                  ? "bg-rose-100 text-rose-700"
                  : subStatus === "expiring"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800";

            return (
              <LiquidGlass
                key={m.id}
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
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{m.name}</h2>
                      <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {m.member_code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      +91 {m.phone} {m.goal ? `• ${m.goal.replace("_", " ")}` : ""}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${badgeClass}`}>
                    {m.status === "frozen" ? "frozen" : subStatus}
                  </span>
                </div>

                <div className="rounded-2xl border border-white/80 bg-white/50 p-3 text-xs text-slate-700">
                  {m.subscription ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>{m.subscription.plan_name}</strong>
                        <br />
                        {formatDateIndian(m.subscription.start_date)} → {formatDateIndian(m.subscription.end_date)}
                      </span>
                      {m.pendingDue > 0 && (
                        <Link
                          href="/gym/billing"
                          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900"
                        >
                          <ReceiptIndianRupee className="h-3 w-3" />
                          Due {formatInr(m.pendingDue)}
                        </Link>
                      )}
                    </div>
                  ) : (
                    <span>No active subscription assigned yet</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openRenew(m)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3 text-xs font-bold text-white shadow-sm"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Renew
                  </button>
                  {m.status === "frozen" ? (
                    <button
                      type="button"
                      onClick={() => void handleAction("resume", m.id)}
                      className="glass-pill inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-xs font-bold text-sky-800"
                    >
                      <PlayCircle className="h-3.5 w-3.5" /> Resume
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleAction("freeze", m.id)}
                      className="glass-pill inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-xs font-bold text-slate-800"
                    >
                      <PauseCircle className="h-3.5 w-3.5" /> Freeze
                    </button>
                  )}
                  <a
                    href={m.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-bold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WA
                  </a>
                </div>
              </LiquidGlass>
            );
          })}
        </div>
      )}

      {/* Enroll Modal */}
      <GymPortalModal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        title="Enroll New Member"
        subtitle="Creates member profile, subscription, invoice & initial payment in one step"
      >
        <form onSubmit={handleEnroll} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Full Name *
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder="e.g. Rahul Verma"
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
                placeholder="98260xxxxx"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Gender
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as "male" | "female" | "other")}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Fitness Goal
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="fitness">General Fitness</option>
                <option value="weight_loss">Weight Loss</option>
                <option value="muscle_gain">Muscle Gain</option>
                <option value="strength">Strength</option>
                <option value="toning">Toning</option>
              </select>
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-700">
            Membership Plan
            <select
              value={planId}
              onChange={(e) => {
                setPlanId(e.target.value);
                const p = plans.find((x) => x.id === e.target.value);
                if (p) {
                  setInitialPayment(String(Number(p.fee_inr) + Number(p.admission_fee_inr || 0)));
                }
              }}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              <option value="">No plan yet</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.duration_days}d) — {formatInr(p.fee_inr)}
                  {p.admission_fee_inr > 0 ? ` + ${formatInr(p.admission_fee_inr)} adm.` : ""}
                </option>
              ))}
            </select>
          </label>

          {selectedPlan && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-slate-700">
                Start Date
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Discount (₹)
                <input
                  type="number"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Paid Now (₹)
                <input
                  type="number"
                  min="0"
                  value={initialPayment}
                  onChange={(e) => setInitialPayment(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Payment Mode
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as "cash" | "upi" | "card" | "bank_transfer")
                }
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Health Notes (optional)
              <input
                value={healthIssue}
                onChange={(e) => setHealthIssue(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder="Knee pain, BP, etc."
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md disabled:opacity-60"
          >
            {saving ? "Enrolling..." : "Enroll Member & Create Invoice"}
          </button>
        </form>
      </GymPortalModal>

      {/* Renew Modal */}
      <GymPortalModal
        open={Boolean(renewMember)}
        onClose={() => setRenewMember(null)}
        title={`Renew ${renewMember?.name ?? ""}`}
        subtitle="Starts a new subscription period and issues a linked invoice"
      >
        <form onSubmit={handleRenew} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Select Renewal Plan
            <select
              required
              value={renewPlanId}
              onChange={(e) => {
                setRenewPlanId(e.target.value);
                const p = plans.find((x) => x.id === e.target.value);
                if (p) setRenewPaid(String(p.fee_inr));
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
                value={renewStart}
                onChange={(e) => setRenewStart(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Discount (₹)
              <input
                type="number"
                min="0"
                value={renewDiscount}
                onChange={(e) => setRenewDiscount(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Paid Now (₹)
              <input
                type="number"
                min="0"
                value={renewPaid}
                onChange={(e) => setRenewPaid(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Payment Mode
            <select
              value={renewMethod}
              onChange={(e) =>
                setRenewMethod(e.target.value as "cash" | "upi" | "card" | "bank_transfer")
              }
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </label>
          {selectedRenewPlan && (
            <p className="text-xs text-slate-600">
              Plan fee: <strong>{formatInr(selectedRenewPlan.fee_inr)}</strong> for {selectedRenewPlan.duration_days} days.
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md disabled:opacity-60"
          >
            {saving ? "Renewing..." : "Confirm Renewal"}
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
