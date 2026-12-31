"use client";

import { useCallback, useEffect, useState } from "react";
import {
  MessageCircle,
  Plus,
  Printer,
  ReceiptIndianRupee,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { GymTransactionRow } from "@/lib/gym/types";
import { formatInr } from "@/lib/gym/validation";
import { formatDateIndian, todayIstIso } from "@/lib/templates/presets";

interface EnrichedInvoice {
  id: string;
  number: string;
  issue_date: string;
  due_date: string | null;
  subtotal: number;
  discount_amount: number;
  discount_note: string | null;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  status: string;
  memberName: string;
  memberCode: string;
  phone: string;
  waUrl: string | null;
  transactions: GymTransactionRow[];
}

interface BillingResponse {
  gymName: string;
  summary: {
    totalBilled: number;
    totalCollected: number;
    totalPending: number;
    overdueCount: number;
  };
  invoices: EnrichedInvoice[];
  members: Array<{ id: string; name: string; member_code: string }>;
}

const FILTERS = ["all", "paid", "partial", "overdue", "issued", "cancelled"] as const;

export default function GymBillingPage() {
  const [data, setData] = useState<BillingResponse | null>(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [payInv, setPayInv] = useState<EnrichedInvoice | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "upi" | "card" | "bank_transfer">("upi");
  const [payRef, setPayRef] = useState("");

  const [newOpen, setNewOpen] = useState(false);
  const [invMode, setInvMode] = useState<"existing" | "manual">("manual");
  const [invMemberId, setInvMemberId] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [invNote, setInvNote] = useState("");
  const [invSubtotal, setInvSubtotal] = useState("");
  const [invDiscount, setInvDiscount] = useState("0");
  const [invPaid, setInvPaid] = useState("0");
  const [invDueDate, setInvDueDate] = useState(() => todayIstIso());
  const [invMethod, setInvMethod] = useState<"cash" | "upi" | "card" | "bank_transfer">("upi");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filter !== "all" ? `?status=${filter}` : "";
      const res = await fetch(`/api/gym/invoices${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load invoices");
      setData(json as BillingResponse);
      setInvMemberId((prev) => prev || json.members?.[0]?.id || "");
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInv) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gym/invoices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          invoiceId: payInv.id,
          amount: Number(payAmount),
          method: payMethod,
          reference_no: payRef || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Payment failed");
      setPayInv(null);
      setPayRef("");
      setMsg({ type: "ok", text: `Payment recorded on ${payInv.number}` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const createManualInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload =
        invMode === "manual"
          ? {
              customer_name: manualName.trim(),
              customer_phone: manualPhone.trim(),
              discount_note: invNote.trim() || null,
              subtotal: Number(invSubtotal),
              discount_amount: Number(invDiscount) || 0,
              initial_payment: Number(invPaid) || 0,
              due_date: invDueDate,
              payment_method: invMethod,
            }
          : {
              memberId: invMemberId,
              discount_note: invNote.trim() || null,
              subtotal: Number(invSubtotal),
              discount_amount: Number(invDiscount) || 0,
              initial_payment: Number(invPaid) || 0,
              due_date: invDueDate,
              payment_method: invMethod,
            };

      const res = await fetch("/api/gym/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create invoice");
      setNewOpen(false);
      setManualName("");
      setManualPhone("");
      setInvNote("");
      setInvSubtotal("");
      setInvDiscount("0");
      setInvPaid("0");
      setMsg({ type: "ok", text: `Created invoice ${json.invoice.number}` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Invoices &amp; Payments</h1>
            <p className="text-xs text-slate-600">
              Partial &amp; multi-mode collections (UPI, Cash, Card, Bank), due reminders &amp; printable receipts
            </p>
          </div>
          <div className="flex gap-2">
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
            >
              <Plus className="h-4 w-4" /> New Invoice
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={
                filter === f
                  ? "min-h-[38px] shrink-0 rounded-full bg-slate-900 px-3.5 text-xs font-bold capitalize text-white"
                  : "glass-pill min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold capitalize text-slate-800"
              }
            >
              {f}
            </button>
          ))}
        </div>
      </LiquidGlass>

      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Total Billed</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{formatInr(data.summary.totalBilled)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Collected</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{formatInr(data.summary.totalCollected)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Pending Dues</p>
            <p className="mt-1 text-xl font-bold text-amber-700">{formatInr(data.summary.totalPending)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Overdue Invoices</p>
            <p className="mt-1 text-xl font-bold text-rose-700">{data.summary.overdueCount}</p>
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
      ) : !data?.invoices.length ? (
        <LiquidGlass radius={28} className="p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">No invoices found.</p>
        </LiquidGlass>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.invoices.map((inv) => {
            const statusStyle =
              inv.status === "paid"
                ? "bg-emerald-100 text-emerald-800"
                : inv.status === "overdue"
                  ? "bg-rose-100 text-rose-700"
                  : inv.status === "partial"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-200 text-slate-700";

            return (
              <LiquidGlass
                key={inv.id}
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
                    <p className="text-sm font-bold text-slate-900">{inv.number}</p>
                    <p className="text-xs text-slate-600">
                      {inv.memberName} ({inv.memberCode}) • {formatDateIndian(inv.issue_date)}
                    </p>
                    {inv.discount_note && (
                      <p className="mt-0.5 text-[11px] font-medium text-sky-800">
                        {inv.discount_note}
                      </p>
                    )}
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${statusStyle}`}>
                    {inv.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/80 bg-white/50 p-3 text-center text-xs">
                  <div>
                    <p className="text-[10px] text-slate-500">Total</p>
                    <p className="font-bold text-slate-900">{formatInr(inv.total_amount)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Paid</p>
                    <p className="font-bold text-emerald-700">{formatInr(inv.paid_amount)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Balance</p>
                    <p className="font-bold text-amber-700">{formatInr(inv.due_amount)}</p>
                  </div>
                </div>

                {inv.transactions.length > 0 && (
                  <div className="space-y-1 text-[11px] text-slate-600">
                    {inv.transactions.map((tx) => (
                      <div key={tx.id} className="flex justify-between rounded-xl bg-white/45 px-2.5 py-1">
                        <span className="capitalize">
                          {tx.method.replace("_", " ")} {tx.reference_no ? `• ${tx.reference_no}` : ""}
                        </span>
                        <span className="font-bold text-slate-800">{formatInr(Number(tx.amount))}</span>
                      </div>
                    ))}
                  </div>
                )}

                {inv.due_amount > 0 && inv.status !== "cancelled" && (
                  <div className="flex flex-wrap gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setPayInv(inv);
                        setPayAmount(String(inv.due_amount));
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
            );
          })}
        </div>
      )}

      {/* Record Payment Modal */}
      <GymPortalModal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title={`Record Payment • ${payInv?.number ?? ""}`}
        subtitle={`Pending balance: ${formatInr(payInv?.due_amount ?? 0)}`}
      >
        <form onSubmit={recordPayment} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Amount Received (₹) *
            <input
              required
              type="number"
              min="1"
              step="0.01"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Payment Mode
            <select
              value={payMethod}
              onChange={(e) =>
                setPayMethod(e.target.value as "cash" | "upi" | "card" | "bank_transfer")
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
            UTR / Reference No (optional)
            <input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              placeholder="UPI transaction ID"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Recording..." : "Save Payment"}
          </button>
        </form>
      </GymPortalModal>

      {/* Manual Invoice Modal */}
      <GymPortalModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Create Manual Invoice"
        subtitle="Type a new customer name & phone directly, or pick an existing member"
      >
        <form onSubmit={createManualInvoice} className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-white/85 bg-white/50 p-1">
            <button
              type="button"
              onClick={() => setInvMode("manual")}
              className={`min-h-[38px] rounded-full text-xs font-bold transition ${
                invMode === "manual"
                  ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm"
                  : "text-slate-700"
              }`}
            >
              Type Manually
            </button>
            <button
              type="button"
              onClick={() => setInvMode("existing")}
              className={`min-h-[38px] rounded-full text-xs font-bold transition ${
                invMode === "existing"
                  ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm"
                  : "text-slate-700"
              }`}
            >
              Select Existing
            </button>
          </div>

          {invMode === "manual" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Name *
                <input
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                  placeholder="Type customer / member name"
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
                  placeholder="98260xxxxx"
                />
              </label>
            </div>
          ) : (
            <label className="block text-xs font-semibold text-slate-700">
              Member *
              <select
                required
                value={invMemberId}
                onChange={(e) => setInvMemberId(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                {(data?.members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.member_code})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-xs font-semibold text-slate-700">
            Item / Description (optional)
            <input
              value={invNote}
              onChange={(e) => setInvNote(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              placeholder="e.g. Whey Protein, Day Pass, Locker Fee, PT Session"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Subtotal (₹) *
              <input
                required
                type="number"
                min="1"
                value={invSubtotal}
                onChange={(e) => setInvSubtotal(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Discount (₹)
              <input
                type="number"
                min="0"
                value={invDiscount}
                onChange={(e) => setInvDiscount(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Paid Now (₹)
              <input
                type="number"
                min="0"
                value={invPaid}
                onChange={(e) => setInvPaid(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Due Date
              <input
                type="date"
                value={invDueDate}
                onChange={(e) => setInvDueDate(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Payment Mode
              <select
                value={invMethod}
                onChange={(e) =>
                  setInvMethod(e.target.value as "cash" | "upi" | "card" | "bank_transfer")
                }
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Creating..." : "Create Invoice"}
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
