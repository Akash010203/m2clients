"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  MessageCircle,
  Plus,
  Printer,
  ReceiptIndianRupee,
  ShieldCheck,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { DcPaymentRow } from "@/lib/clinic-os/types";
import { formatClinicInr, getClinicOsLabels } from "@/lib/clinic-os/validation";
import { formatDateIndian } from "@/lib/templates/presets";

interface BillingResponse {
  specialty: "dental" | "vet";
  summary: {
    totalBilled: number;
    totalCollected: number;
    totalPending: number;
    insuranceBilled: number;
  };
  invoices: Array<{
    id: string;
    number: string;
    issue_date: string;
    item_summary: string;
    subtotal: number;
    discount: number;
    penalty: number;
    total_amount: number;
    patient_charge: number;
    insurance_charge: number;
    paid_amount: number;
    due_amount: number;
    status: string;
    patientName: string;
    patientCode: string;
    petName: string | null;
    waUrl: string | null;
    payments: DcPaymentRow[];
  }>;
  claims: Array<{
    id: string;
    invoiceNumber: string;
    patientName: string;
    insurance_company: string;
    plan_number: string;
    coverage_amount: number;
    status: "draft" | "submitted" | "approved" | "rejected" | "settled";
    notes: string | null;
  }>;
  patients: Array<{
    id: string;
    name: string;
    patient_code: string;
    pet_name: string | null;
    insurance_company: string | null;
    insurance_policy_no: string | null;
  }>;
}

function ClinicBillingInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [data, setData] = useState<BillingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [payInv, setPayInv] = useState<BillingResponse["invoices"][number] | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Create form (supports Type Manually OR Select Existing)
  const [mode, setMode] = useState<"manual" | "existing">("manual");
  const [patientId, setPatientId] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [summary, setSummary] = useState("");
  const [subtotal, setSubtotal] = useState("");
  const [discount, setDiscount] = useState("0");
  const [penalty, setPenalty] = useState("0");
  const [insCharge, setInsCharge] = useState("0");
  const [insCompany, setInsCompany] = useState("");
  const [insPlan, setInsPlan] = useState("");
  const [initialPay, setInitialPay] = useState("0");
  const [method, setMethod] = useState<"cash" | "upi" | "card" | "bank_transfer" | "insurance">("upi");

  // Record payment
  const [payAmt, setPayAmt] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "upi" | "card" | "bank_transfer" | "insurance">("upi");
  const [payRef, setPayRef] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clinic-os/invoices${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Load error");
      setData(json as BillingResponse);
      setPatientId((prev) => prev || json.patients?.[0]?.id || "");
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  }, [qs]);

  useEffect(() => {
    void load();
  }, [load]);

  const labels = getClinicOsLabels(data?.specialty ?? (niche === "vet" ? "vet" : "dental"));
  const isVet = (data?.specialty ?? niche) === "vet";

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const body =
        mode === "manual"
          ? {
              customer_name: manualName.trim(),
              customer_phone: manualPhone.trim(),
              item_summary: summary.trim(),
              subtotal: Number(subtotal),
              discount: Number(discount) || 0,
              penalty: Number(penalty) || 0,
              insurance_charge: Number(insCharge) || 0,
              insurance_company: insCompany || null,
              insurance_plan_no: insPlan || null,
              initial_payment: Number(initialPay) || 0,
              payment_method: method,
            }
          : {
              patient_id: patientId,
              item_summary: summary.trim(),
              subtotal: Number(subtotal),
              discount: Number(discount) || 0,
              penalty: Number(penalty) || 0,
              insurance_charge: Number(insCharge) || 0,
              insurance_company: insCompany || null,
              insurance_plan_no: insPlan || null,
              initial_payment: Number(initialPay) || 0,
              payment_method: method,
            };

      const res = await fetch(`/api/clinic-os/invoices${qs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Create failed");
      setNewOpen(false);
      setManualName("");
      setManualPhone("");
      setSummary("");
      setSubtotal("");
      setDiscount("0");
      setPenalty("0");
      setInsCharge("0");
      setInitialPay("0");
      setMsg({ type: "ok", text: `Issued invoice ${json.invoice.number}` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInv) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/clinic-os/invoices${qs}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          invoiceId: payInv.id,
          amount: Number(payAmt),
          method: payMethod,
          reference_no: payRef || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setPayInv(null);
      setPayRef("");
      setMsg({ type: "ok", text: `Recorded payment for ${payInv.number}` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const updateClaim = async (claimId: string, status: string) => {
    const res = await fetch(`/api/clinic-os/invoices${qs}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim_status", claimId, status }),
    });
    if (res.ok) {
      setMsg({ type: "ok", text: `Claim marked ${status}` });
      void load();
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Split Billing &amp; Insurance Claims</h1>
            <p className="text-xs text-slate-600">
              Patient vs insurance split charges, penalties, typed walk-in invoices &amp; multi-mode payments
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="glass-pill inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-slate-800"
            >
              <Printer className="h-4 w-4 text-sky-700" /> Print
            </button>
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white shadow-md ${
                isVet
                  ? "bg-gradient-to-b from-emerald-500 to-teal-600"
                  : "bg-gradient-to-b from-sky-500 to-blue-600"
              }`}
            >
              <Plus className="h-4 w-4" /> New Invoice
            </button>
          </div>
        </div>
      </LiquidGlass>

      {data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Total Billed</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{formatClinicInr(data.summary.totalBilled)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Collected</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{formatClinicInr(data.summary.totalCollected)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Pending Dues</p>
            <p className="mt-1 text-xl font-bold text-amber-700">{formatClinicInr(data.summary.totalPending)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Insurance Split</p>
            <p className="mt-1 text-xl font-bold text-indigo-700">{formatClinicInr(data.summary.insuranceBilled)}</p>
          </LiquidGlass>
        </div>
      )}

      {msg && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold print:hidden ${
            msg.type === "ok"
              ? "border-emerald-300 bg-emerald-50/85 text-emerald-800"
              : "border-rose-300 bg-rose-50/85 text-rose-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      {loading && !data ? (
        <div className="glass-shimmer h-48 rounded-[28px]" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(data?.invoices ?? []).map((inv) => (
              <LiquidGlass key={inv.id} radius={28} className="flex flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{inv.number}</p>
                    <p className="text-xs text-slate-600">
                      {inv.patientName}
                      {inv.petName ? ` (${inv.petName})` : ""} • {formatDateIndian(inv.issue_date)}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-sky-800">{inv.item_summary}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                      inv.status === "paid"
                        ? "bg-emerald-100 text-emerald-800"
                        : inv.status === "partial"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/80 bg-white/50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-[10px] text-slate-500">Total</p>
                    <p className="font-bold text-slate-900">{formatClinicInr(inv.total_amount)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Patient</p>
                    <p className="font-bold text-slate-800">{formatClinicInr(inv.patient_charge)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Insurance</p>
                    <p className="font-bold text-indigo-700">{formatClinicInr(inv.insurance_charge)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Due</p>
                    <p className="font-bold text-amber-700">{formatClinicInr(inv.due_amount)}</p>
                  </div>
                </div>

                {inv.due_amount > 0 && inv.status !== "cancelled" && (
                  <div className="flex flex-wrap gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setPayInv(inv);
                        setPayAmt(String(inv.due_amount));
                      }}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3 text-xs font-bold text-white"
                    >
                      <ReceiptIndianRupee className="h-3.5 w-3.5" /> Record Payment
                    </button>
                    {inv.waUrl && (
                      <a
                        href={inv.waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-bold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Remind
                      </a>
                    )}
                  </div>
                )}
              </LiquidGlass>
            ))}
          </div>

          {(data?.claims ?? []).length > 0 && (
            <LiquidGlass radius={30} className="space-y-3 p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                Insurance Claims Tracker ({data?.claims.length})
              </h2>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {(data?.claims ?? []).map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col gap-2 rounded-2xl border border-white/85 bg-white/55 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {c.insurance_company} — {formatClinicInr(c.coverage_amount)}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {c.patientName} • {c.invoiceNumber} • Policy #{c.plan_number}
                      </p>
                    </div>
                    <select
                      value={c.status}
                      onChange={(e) => void updateClaim(c.id, e.target.value)}
                      className="glass-input min-h-[36px] rounded-full px-3 text-xs font-bold capitalize"
                    >
                      <option value="draft">Draft</option>
                      <option value="submitted">Submitted</option>
                      <option value="approved">Approved</option>
                      <option value="settled">Settled</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                ))}
              </div>
            </LiquidGlass>
          )}
        </>
      )}

      {/* New Invoice Modal */}
      <GymPortalModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Create Clinic Invoice"
        subtitle="Type a walk-in name & phone directly or pick an existing record"
      >
        <form onSubmit={createInvoice} className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-white/85 bg-white/50 p-1">
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`min-h-[38px] rounded-full text-xs font-bold ${
                mode === "manual" ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white" : "text-slate-700"
              }`}
            >
              Type Manually
            </button>
            <button
              type="button"
              onClick={() => setMode("existing")}
              className={`min-h-[38px] rounded-full text-xs font-bold ${
                mode === "existing" ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white" : "text-slate-700"
              }`}
            >
              Select Existing
            </button>
          </div>

          {mode === "manual" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                {labels.patientLabel} Name *
                <input
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Mobile Number *
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  value={manualPhone}
                  onChange={(e) => setManualPhone(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
            </div>
          ) : (
            <label className="block text-xs font-semibold text-slate-700">
              {labels.patientLabel} *
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                {(data?.patients ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.pet_name ? ` (${p.pet_name})` : ""} — {p.patient_code}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-xs font-semibold text-slate-700">
            Procedure / Item Summary *
            <input
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              placeholder={isVet ? "e.g. Rabies + Consultation" : "e.g. RCT + Crown (#36)"}
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Subtotal (₹) *
              <input
                required
                type="number"
                min="1"
                value={subtotal}
                onChange={(e) => setSubtotal(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Discount (₹)
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Penalty (₹)
              <input
                type="number"
                min="0"
                value={penalty}
                onChange={(e) => setPenalty(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Insurance Split (₹)
              <input
                type="number"
                min="0"
                value={insCharge}
                onChange={(e) => setInsCharge(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Paid Now (₹)
              <input
                type="number"
                min="0"
                value={initialPay}
                onChange={(e) => setInitialPay(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Mode
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as typeof method)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank</option>
                <option value="insurance">Insurance</option>
              </select>
            </label>
          </div>

          {Number(insCharge) > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Insurance Company
                <input
                  value={insCompany}
                  onChange={(e) => setInsCompany(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Policy / Plan #
                <input
                  value={insPlan}
                  onChange={(e) => setInsPlan(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Issuing..." : "Issue Split Invoice"}
          </button>
        </form>
      </GymPortalModal>

      {/* Record Payment Modal */}
      <GymPortalModal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title={`Record Payment • ${payInv?.number ?? ""}`}
        subtitle={`Balance due: ${formatClinicInr(payInv?.due_amount ?? 0)}`}
      >
        <form onSubmit={recordPayment} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Amount (₹) *
            <input
              required
              type="number"
              min="1"
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Payment Mode
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="insurance">Insurance Settlement</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            UTR / Claim Ref
            <input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Payment
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}

export default function ClinicBillingPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicBillingInner />
    </Suspense>
  );
}
