"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { GymExpenseRow } from "@/lib/gym/types";
import { formatInr } from "@/lib/gym/validation";
import { formatDateIndian, todayIstIso } from "@/lib/templates/presets";

interface ExpensesResponse {
  expenses: GymExpenseRow[];
  summary: { totalAmount: number; paidAmount: number; pendingAmount: number };
  categories: Array<{ category: string; amount: number }>;
}

const CATEGORIES = ["Rent", "Utilities", "Equipment", "Salaries", "Maintenance", "Marketing", "General"];

export default function GymExpensesPage() {
  const [data, setData] = useState<ExpensesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Rent");
  const [vendor, setVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(() => todayIstIso());
  const [status, setStatus] = useState<"paid" | "pending" | "overdue">("paid");
  const [method, setMethod] = useState<"cash" | "upi" | "card" | "bank_transfer">("upi");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gym/expenses", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load expenses");
      setData(json as ExpensesResponse);
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gym/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          vendor: vendor || null,
          amount: Number(amount),
          expense_date: expenseDate,
          status,
          payment_method: method,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save expense");
      setOpen(false);
      setName("");
      setVendor("");
      setAmount("");
      setMsg({ type: "ok", text: `Saved expense "${json.expense.name}"` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const setExpenseStatus = async (id: string, nextStatus: "paid" | "pending" | "overdue") => {
    const res = await fetch("/api/gym/expenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    if (res.ok) {
      setMsg({ type: "ok", text: `Marked ${nextStatus}` });
      void load();
    }
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/gym/expenses?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setMsg({ type: "ok", text: "Expense deleted" });
      void load();
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Expenses Ledger</h1>
            <p className="text-xs text-slate-600">
              Track rent, electricity, equipment servicing &amp; vendor dues
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
          >
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        </div>
      </LiquidGlass>

      {data && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <LiquidGlass radius={26} className="p-4">
            <p className="text-xs font-semibold text-slate-600">Total Booked</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatInr(data.summary.totalAmount)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-xs font-semibold text-slate-600">Paid Out</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{formatInr(data.summary.paidAmount)}</p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-xs font-semibold text-slate-600">Pending / Overdue</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{formatInr(data.summary.pendingAmount)}</p>
          </LiquidGlass>
        </div>
      )}

      {data && data.categories.length > 0 && (
        <LiquidGlass radius={28} className="p-4">
          <p className="mb-2 text-xs font-bold text-slate-800">Category Breakdown</p>
          <div className="flex flex-wrap gap-2">
            {data.categories.map((c) => (
              <span
                key={c.category}
                className="rounded-full border border-white/85 bg-white/60 px-3 py-1 text-xs font-semibold text-slate-800"
              >
                {c.category}: <strong>{formatInr(c.amount)}</strong>
              </span>
            ))}
          </div>
        </LiquidGlass>
      )}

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

      {loading && !data ? (
        <div className="glass-shimmer h-40 rounded-[28px]" />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data?.expenses ?? []).map((exp) => (
            <LiquidGlass key={exp.id} interactive radius={28} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-bold text-slate-900">{exp.name}</p>
                  <p className="text-xs text-slate-600">
                    {exp.category} {exp.vendor ? `• ${exp.vendor}` : ""} • {formatDateIndian(exp.expense_date)}
                  </p>
                </div>
                <span className="text-lg font-bold text-slate-900">{formatInr(exp.amount)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                    exp.status === "paid"
                      ? "bg-emerald-100 text-emerald-800"
                      : exp.status === "overdue"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {exp.status} • {exp.payment_method.replace("_", " ")}
                </span>
                <div className="flex gap-1.5">
                  {exp.status !== "paid" && (
                    <button
                      type="button"
                      onClick={() => void setExpenseStatus(exp.id, "paid")}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Delete expense"
                    onClick={() => void remove(exp.id)}
                    className="glass-pill inline-flex h-[34px] w-[34px] items-center justify-center rounded-full text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </LiquidGlass>
          ))}
        </div>
      )}

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Add Expense">
        <form onSubmit={createExpense} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Expense Name *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              placeholder="e.g. Treadmill belt service"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Amount (₹) *
              <input
                required
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Vendor
              <input
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Date
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "paid" | "pending" | "overdue")}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Payment Mode
              <select
                value={method}
                onChange={(e) =>
                  setMethod(e.target.value as "cash" | "upi" | "card" | "bank_transfer")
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
            {saving ? "Saving..." : "Save Expense"}
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
