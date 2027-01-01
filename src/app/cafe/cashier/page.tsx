"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  Printer,
  RotateCcw,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import {
  CafeReceiptModal,
  type ReceiptOrder,
} from "@/components/cafe/CafeReceiptModal";
import type { CafeCashShiftRow, CafeDrawerEntryRow } from "@/lib/cafe/types";
import { formatCafeInr } from "@/lib/cafe/validation";

interface CashierOrder extends ReceiptOrder {
  id: string;
  kitchen_status: string;
  refunded_at: string | null;
}

interface CashierData {
  cafeName: string;
  city: string;
  address: string | null;
  activeShift: CafeCashShiftRow | null;
  activeEntries: CafeDrawerEntryRow[];
  closedShifts: CafeCashShiftRow[];
  summary: {
    collectedTotal: number;
    refundedTotal: number;
    cashTotal: number;
    upiTotal: number;
    cardTotal: number;
    gstTotal: number;
    unpaidCount: number;
    cashInTotal: number;
    cashOutTotal: number;
    shiftCashSales: number;
    expectedCash: number;
  };
}

export default function CafeCashierPage() {
  const [cashier, setCashier] = useState<CashierData | null>(null);
  const [orders, setOrders] = useState<CashierOrder[]>([]);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptOrder | null>(null);

  // Shift modals
  const [openShiftModal, setOpenShiftModal] = useState(false);
  const [cashierName, setCashierName] = useState("Cashier");
  const [openingFloat, setOpeningFloat] = useState("2000");

  const [drawerModal, setDrawerModal] = useState<"cash_in" | "cash_out" | null>(null);
  const [drawerAmt, setDrawerAmt] = useState("");
  const [drawerReason, setDrawerReason] = useState("");

  const [closeModal, setCloseModal] = useState(false);
  const [countedCash, setCountedCash] = useState("");

  // Checkout modal
  const [payOrder, setPayOrder] = useState<CashierOrder | null>(null);
  const [payMethod, setPayMethod] = useState<"cash" | "upi" | "card" | "split">("cash");
  const [tendered, setTendered] = useState("");
  const [splitCash, setSplitCash] = useState("0");
  const [splitUpi, setSplitUpi] = useState("0");
  const [splitCard, setSplitCard] = useState("0");

  const load = useCallback(async () => {
    const [cRes, oRes] = await Promise.all([
      fetch("/api/cafe/cashier", { cache: "no-store" }),
      fetch("/api/cafe/orders", { cache: "no-store" }),
    ]);
    const cJson = await cRes.json();
    const oJson = await oRes.json();
    if (!cRes.ok) {
      setMsg({ type: "err", text: cJson.error || "Cashier module is turned OFF" });
      return;
    }
    setCashier(cJson as CashierData);
    setOrders((oJson.orders ?? []) as CashierOrder[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const shiftPost = async (body: Record<string, unknown>, okText: string) => {
    setMsg(null);
    const res = await fetch("/api/cafe/cashier", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Action failed" });
      return false;
    }
    setMsg({ type: "ok", text: okText });
    void load();
    return true;
  };

  const settleOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payOrder) return;
    const res = await fetch("/api/cafe/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "pay",
        orderId: payOrder.id,
        payment_method: payMethod,
        amount_tendered: Number(tendered) || payOrder.total_amount,
        cash_paid: Number(splitCash) || 0,
        upi_paid: Number(splitUpi) || 0,
        card_paid: Number(splitCard) || 0,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Payment failed" });
      return;
    }
    setPayOrder(null);
    setMsg({ type: "ok", text: `Payment settled for ${payOrder.order_number}!` });
    setReceipt({ ...payOrder, ...json.order, items: payOrder.items });
    void load();
  };

  const refundOrder = async (order: CashierOrder) => {
    const res = await fetch("/api/cafe/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "refund", orderId: order.id }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Refund failed" });
      return;
    }
    setMsg({
      type: "ok",
      text: `Refunded ${order.order_number} & restored stock/loyalty points`,
    });
    void load();
  };

  const unpaid = orders.filter(
    (o) => o.payment_status === "unpaid" && o.kitchen_status !== "cancelled"
  );
  const settled = orders.filter((o) => o.payment_status !== "unpaid");
  const liveChange =
    payOrder && payMethod === "cash" && Number(tendered) > payOrder.total_amount
      ? Number(tendered) - payOrder.total_amount
      : 0;

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Banknote className="h-5 w-5 text-emerald-600" />
              3. Cashier System, Drawer &amp; Receipts
            </h1>
            <p className="text-xs text-slate-600">
              Open/close shifts, cash-in/out drawer log, change calculator, split UPI/Cash/Card, refunds &amp; thermal receipts
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {cashier?.activeShift ? (
              <>
                <button
                  type="button"
                  onClick={() => setDrawerModal("cash_in")}
                  className="glass-pill inline-flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-xs font-bold text-emerald-800"
                >
                  <ArrowDownCircle className="h-3.5 w-3.5" /> Cash In
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerModal("cash_out")}
                  className="glass-pill inline-flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-xs font-bold text-rose-700"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" /> Cash Out
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCountedCash(String(cashier.summary.expectedCash));
                    setCloseModal(true);
                  }}
                  className="inline-flex min-h-[40px] items-center rounded-full bg-slate-900 px-4 text-xs font-bold text-white"
                >
                  Close Shift (Z-Report)
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setOpenShiftModal(true)}
                className="inline-flex min-h-[42px] items-center rounded-full bg-gradient-to-b from-emerald-500 to-teal-600 px-4 text-xs font-bold text-white shadow-md"
              >
                Open Cash Shift
              </button>
            )}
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

      {cashier && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Expected Cash Drawer</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {formatCafeInr(cashier.summary.expectedCash)}
            </p>
            <p className="text-[10px] text-slate-500">
              {cashier.activeShift
                ? `Float ${formatCafeInr(cashier.activeShift.opening_float)} + Sales ${formatCafeInr(cashier.summary.shiftCashSales)}`
                : "Shift closed"}
            </p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Total Collected</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatCafeInr(cashier.summary.collectedTotal)}
            </p>
            <p className="text-[10px] text-slate-500">
              GST {formatCafeInr(cashier.summary.gstTotal)}
            </p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">UPI / Card / Cash</p>
            <p className="mt-1 text-xs font-bold text-slate-800">
              UPI {formatCafeInr(cashier.summary.upiTotal)} • Card {formatCafeInr(cashier.summary.cardTotal)}
              <br />
              Cash {formatCafeInr(cashier.summary.cashTotal)}
            </p>
          </LiquidGlass>
          <LiquidGlass radius={26} className="p-4">
            <p className="text-[11px] font-semibold text-slate-600">Unpaid / Refunded</p>
            <p className="mt-1 text-xl font-bold text-amber-700">
              {cashier.summary.unpaidCount} bills
            </p>
            <p className="text-[10px] text-rose-700">
              Refunded {formatCafeInr(cashier.summary.refundedTotal)}
            </p>
          </LiquidGlass>
        </div>
      )}

      {/* Unpaid Queue */}
      <LiquidGlass radius={30} className="space-y-3 p-5">
        <h2 className="text-sm font-bold text-slate-900">
          Pending Bills to Collect ({unpaid.length})
        </h2>
        {unpaid.length === 0 ? (
          <p className="text-xs text-slate-500">All orders are settled!</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {unpaid.map((o) => (
              <div
                key={o.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/90 bg-white/70 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {o.order_number} • {o.table_label || o.order_type}
                    </p>
                    <p className="text-xs text-slate-600">
                      {o.items.map((i) => `${i.quantity}× ${i.product_name}`).join(", ")}
                    </p>
                  </div>
                  <span className="text-lg font-bold text-amber-700">
                    {formatCafeInr(o.total_amount)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPayOrder(o);
                      setTendered(String(Math.ceil(o.total_amount)));
                      setSplitCash(String(o.total_amount));
                      setSplitUpi("0");
                      setSplitCard("0");
                    }}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-gradient-to-b from-emerald-500 to-teal-600 text-xs font-bold text-white shadow-sm"
                  >
                    Collect {formatCafeInr(o.total_amount)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceipt(o)}
                    className="glass-pill inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full px-3.5 text-xs font-bold text-slate-800"
                  >
                    <Printer className="h-3.5 w-3.5" /> Bill
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </LiquidGlass>

      {/* Transactions & Receipts Ledger */}
      <LiquidGlass radius={30} className="space-y-3 p-5">
        <h2 className="text-sm font-bold text-slate-900">
          Transactions &amp; Printable Receipts ({settled.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {settled.map((o) => (
            <div
              key={o.id}
              className="flex flex-col gap-2 rounded-2xl border border-white/90 bg-white/65 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {o.order_number} • {o.table_label || o.order_type}
                  </p>
                  <p className="text-[11px] uppercase text-slate-600">
                    {o.payment_method ?? "—"} • {o.customer_name ?? "Walk-in"}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    o.payment_status === "refunded"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {o.payment_status} • {formatCafeInr(o.total_amount)}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setReceipt(o)}
                  className="glass-pill inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full text-xs font-bold text-slate-800"
                >
                  <Printer className="h-3.5 w-3.5 text-sky-700" /> View / Print Receipt
                </button>
                {o.payment_status === "paid" && (
                  <button
                    type="button"
                    onClick={() => void refundOrder(o)}
                    className="glass-pill inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-bold text-rose-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Refund
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </LiquidGlass>

      {/* Drawer Log & Closed Shifts */}
      {cashier && (cashier.activeEntries.length > 0 || cashier.closedShifts.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <LiquidGlass radius={28} className="space-y-2 p-4">
            <h3 className="text-sm font-bold text-slate-900">Active Drawer Log</h3>
            {cashier.activeEntries.length === 0 ? (
              <p className="text-xs text-slate-500">No cash-in / cash-out entries yet.</p>
            ) : (
              cashier.activeEntries.map((e) => (
                <div key={e.id} className="flex justify-between rounded-xl bg-white/60 px-3 py-2 text-xs">
                  <span>{e.reason}</span>
                  <strong className={e.entry_type === "cash_in" ? "text-emerald-700" : "text-rose-700"}>
                    {e.entry_type === "cash_in" ? "+" : "-"}
                    {formatCafeInr(Number(e.amount))}
                  </strong>
                </div>
              ))
            )}
          </LiquidGlass>

          <LiquidGlass radius={28} className="space-y-2 p-4">
            <h3 className="text-sm font-bold text-slate-900">Closed Shifts (Z-Reports)</h3>
            {cashier.closedShifts.length === 0 ? (
              <p className="text-xs text-slate-500">No closed shifts yet.</p>
            ) : (
              cashier.closedShifts.map((s) => (
                <div key={s.id} className="rounded-xl bg-white/60 p-3 text-xs">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>{s.cashier_name}</span>
                    <span>Var: {formatCafeInr(Number(s.variance ?? 0))}</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Expected {formatCafeInr(Number(s.expected_cash ?? 0))} • Counted{" "}
                    {formatCafeInr(Number(s.closing_counted ?? 0))}
                  </p>
                </div>
              ))
            )}
          </LiquidGlass>
        </div>
      )}

      {/* Checkout Modal */}
      <GymPortalModal
        open={Boolean(payOrder)}
        onClose={() => setPayOrder(null)}
        title={`Collect Payment • ${payOrder?.order_number ?? ""}`}
        subtitle={`Total Bill: ${formatCafeInr(payOrder?.total_amount ?? 0)}`}
      >
        <form onSubmit={settleOrder} className="space-y-3">
          <div className="grid grid-cols-4 gap-1.5 text-xs font-bold">
            {(["cash", "upi", "card", "split"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPayMethod(m)}
                className={`min-h-[38px] rounded-full uppercase ${
                  payMethod === m ? "bg-slate-900 text-white" : "glass-pill text-slate-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          {payMethod === "cash" && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Cash Received / Tendered (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">
                Change to Return: {formatCafeInr(liveChange)}
              </p>
            </div>
          )}
          {payMethod === "split" && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="text-xs font-semibold text-slate-700">
                Cash (₹)
                <input
                  type="number"
                  min="0"
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                  className="glass-input mt-1 min-h-[42px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                UPI (₹)
                <input
                  type="number"
                  min="0"
                  value={splitUpi}
                  onChange={(e) => setSplitUpi(e.target.value)}
                  className="glass-input mt-1 min-h-[42px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Card (₹)
                <input
                  type="number"
                  min="0"
                  value={splitCard}
                  onChange={(e) => setSplitCard(e.target.value)}
                  className="glass-input mt-1 min-h-[42px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
            </div>
          )}
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-emerald-500 to-teal-600 text-sm font-bold text-white shadow-md"
          >
            Confirm Payment &amp; Open Receipt
          </button>
        </form>
      </GymPortalModal>

      {/* Open Shift Modal */}
      <GymPortalModal open={openShiftModal} onClose={() => setOpenShiftModal(false)} title="Open Register Shift">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await shiftPost(
              { action: "open", cashier_name: cashierName, opening_float: Number(openingFloat) || 0 },
              "Cash register shift opened!"
            );
            if (ok) setOpenShiftModal(false);
          }}
          className="space-y-3"
        >
          <label className="block text-xs font-semibold text-slate-700">
            Cashier Name
            <input
              required
              value={cashierName}
              onChange={(e) => setCashierName(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Opening Cash Float (₹)
            <input
              required
              type="number"
              min="0"
              value={openingFloat}
              onChange={(e) => setOpeningFloat(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button type="submit" className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-emerald-500 to-teal-600 text-sm font-bold text-white">
            Start Shift
          </button>
        </form>
      </GymPortalModal>

      {/* Cash In / Out Modal */}
      <GymPortalModal
        open={Boolean(drawerModal)}
        onClose={() => setDrawerModal(null)}
        title={drawerModal === "cash_in" ? "Add Cash In" : "Record Cash Out"}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!cashier?.activeShift || !drawerModal) return;
            const ok = await shiftPost(
              {
                action: "drawer_entry",
                shiftId: cashier.activeShift.id,
                entry_type: drawerModal,
                amount: Number(drawerAmt),
                reason: drawerReason,
              },
              drawerModal === "cash_in" ? "Cash added to drawer" : "Cash withdrawal recorded"
            );
            if (ok) {
              setDrawerModal(null);
              setDrawerAmt("");
              setDrawerReason("");
            }
          }}
          className="space-y-3"
        >
          <label className="block text-xs font-semibold text-slate-700">
            Amount (₹) *
            <input
              required
              type="number"
              min="1"
              value={drawerAmt}
              onChange={(e) => setDrawerAmt(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Reason *
            <input
              required
              value={drawerReason}
              onChange={(e) => setDrawerReason(e.target.value)}
              placeholder="e.g. Milk & ice purchase / Change coins"
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button type="submit" className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
            Save Entry
          </button>
        </form>
      </GymPortalModal>

      {/* Close Shift Modal */}
      <GymPortalModal
        open={closeModal}
        onClose={() => setCloseModal(false)}
        title="Close Shift (Z-Report)"
        subtitle={`Expected cash in drawer: ${formatCafeInr(cashier?.summary.expectedCash ?? 0)}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!cashier?.activeShift) return;
            const ok = await shiftPost(
              {
                action: "close",
                shiftId: cashier.activeShift.id,
                closing_counted: Number(countedCash) || 0,
              },
              "Shift closed & Z-Report saved!"
            );
            if (ok) setCloseModal(false);
          }}
          className="space-y-3"
        >
          <label className="block text-xs font-semibold text-slate-700">
            Counted Cash in Drawer (₹) *
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={countedCash}
              onChange={(e) => setCountedCash(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button type="submit" className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
            Confirm Close Shift
          </button>
        </form>
      </GymPortalModal>

      <CafeReceiptModal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        cafeName={cashier?.cafeName ?? "Cafe"}
        city={cashier?.city ?? ""}
        address={cashier?.address}
        order={receipt}
      />
    </div>
  );
}
