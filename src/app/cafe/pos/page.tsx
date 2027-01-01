"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChefHat,
  Minus,
  Plus,
  ReceiptText,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import {
  CafeReceiptModal,
  type ReceiptOrder,
} from "@/components/cafe/CafeReceiptModal";
import type {
  CafeCustomerRow,
  CafeProductRow,
  CafeTableRow,
} from "@/lib/cafe/types";
import { calculateCafeOrderTotals, formatCafeInr } from "@/lib/cafe/validation";

interface CartItem {
  product: CafeProductRow;
  quantity: number;
}

export default function CafePosPage() {
  const [cafeName, setCafeName] = useState("Cafe");
  const [products, setProducts] = useState<CafeProductRow[]>([]);
  const [tables, setTables] = useState<CafeTableRow[]>([]);
  const [customers, setCustomers] = useState<CafeCustomerRow[]>([]);
  const [category, setCategory] = useState("All");
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("dine_in");
  const [tableId, setTableId] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [custPhone, setCustPhone] = useState("");
  const [custName, setCustName] = useState("");
  const [discount, setDiscount] = useState("0");
  const [redeemPts, setRedeemPts] = useState("0");
  const [gstRate, setGstRate] = useState("18");
  const [notes, setNotes] = useState("");
  const [payMethod, setPayMethod] = useState<"upi" | "cash" | "card">("upi");
  const [tendered, setTendered] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<ReceiptOrder | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/cafe/menu", { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: json.error || "Unable to load Cafe POS menu" });
      return;
    }
    setCafeName(json.cafeName ?? "Cafe");
    setProducts((json.products ?? []).filter((p: CafeProductRow) => p.is_active));
    setTables(json.tables ?? []);
    setCustomers(json.customers ?? []);
    setTableId((prev) => prev || json.tables?.[0]?.id || "");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const categories = [
    "All",
    ...Array.from(new Set(products.map((p) => p.category))),
  ];
  const visibleProducts = products.filter(
    (p) => category === "All" || p.category === category
  );

  const matchedCustomer = custPhone.replace(/\D/g, "").length === 10
    ? customers.find((c) => c.phone === custPhone.replace(/\D/g, "")) ?? null
    : null;

  const addToCart = (product: CafeProductRow) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const changeQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.product.id === productId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const subtotal = cart.reduce(
    (s, it) => s + Number(it.product.price_inr) * it.quantity,
    0
  );
  const totals = calculateCafeOrderTotals({
    subtotal,
    discountAmount: Number(discount) || 0,
    requestedRedeemPoints: Number(redeemPts) || 0,
    availablePoints: matchedCustomer?.loyalty_points ?? 0,
    hasCustomer: Boolean(matchedCustomer || custPhone.replace(/\D/g, "").length === 10),
    gstRate: Number(gstRate) || 0,
  });

  const submitOrder = async (payNow: boolean) => {
    if (cart.length === 0) return;
    setSaving(true);
    setMsg(null);
    const selectedTable = tables.find((t) => t.id === tableId);
    try {
      const res = await fetch("/api/cafe/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_type: orderType,
          table_id: orderType === "dine_in" ? tableId || null : null,
          table_label:
            orderType === "dine_in" ? selectedTable?.label ?? null : "Takeaway",
          customer_phone: custPhone.trim() || null,
          customer_name: custName.trim() || matchedCustomer?.name || null,
          items: cart.map((c) => ({
            product_id: c.product.id,
            quantity: c.quantity,
          })),
          discount_amount: Number(discount) || 0,
          redeem_points: Number(redeemPts) || 0,
          gst_rate: Number(gstRate) || 0,
          notes: notes || null,
          pay_now: payNow,
          payment_method: payNow ? payMethod : undefined,
          amount_tendered:
            payNow && payMethod === "cash"
              ? Number(tendered) || totals.totalAmount
              : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Order failed");
      setCart([]);
      setDiscount("0");
      setRedeemPts("0");
      setNotes("");
      setTendered("");
      setMsg({
        type: "ok",
        text: payNow
          ? `Order ${json.order.order_number} paid & sent to Kitchen!`
          : `Order ${json.order.order_number} sent to Kitchen (unpaid bill ready in Cashier)!`,
      });
      if (payNow) setReceiptOrder(json.order as ReceiptOrder);
      void load();
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              2. Cafe POS &amp; Ordering
            </h1>
            <p className="text-xs text-slate-600">
              Server-authoritative pricing • CGST 9% + SGST 9% • Loyalty Earn 10% XOR Redeem (1 pt = ₹1)
            </p>
          </div>
          <div className="flex rounded-full border border-white/85 bg-white/55 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setOrderType("dine_in")}
              className={`min-h-[36px] rounded-full px-3.5 ${
                orderType === "dine_in"
                  ? "bg-gradient-to-b from-amber-500 to-orange-600 text-white"
                  : "text-slate-700"
              }`}
            >
              Dine-In
            </button>
            <button
              type="button"
              onClick={() => setOrderType("takeaway")}
              className={`min-h-[36px] rounded-full px-3.5 ${
                orderType === "takeaway"
                  ? "bg-gradient-to-b from-amber-500 to-orange-600 text-white"
                  : "text-slate-700"
              }`}
            >
              Takeaway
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Menu Catalog */}
        <div className="space-y-3 lg:col-span-2">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={
                  category === cat
                    ? "min-h-[38px] shrink-0 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white"
                    : "glass-pill min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold text-slate-800"
                }
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {visibleProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addToCart(p)}
                className="text-left"
              >
                <LiquidGlass
                  interactive
                  radius={26}
                  className="flex h-full flex-col justify-between gap-2 p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold uppercase text-amber-700">
                        {p.category}
                      </span>
                      <span
                        className={`h-2.5 w-2.5 rounded-sm border ${
                          p.is_veg
                            ? "border-emerald-700 bg-emerald-500"
                            : "border-rose-700 bg-rose-500"
                        }`}
                      />
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">{p.name}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-slate-900">
                      {formatCafeInr(p.price_inr)}
                    </span>
                    <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {p.stock_qty} left
                    </span>
                  </div>
                </LiquidGlass>
              </button>
            ))}
          </div>
        </div>

        {/* Cart & Checkout */}
        <LiquidGlass radius={30} className="space-y-3 p-4 lg:sticky lg:top-32 lg:self-start">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <ShoppingBag className="h-4 w-4 text-amber-600" />
              Current Bill ({cart.reduce((s, c) => s + c.quantity, 0)})
            </h2>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-bold text-rose-600"
              >
                Clear
              </button>
            )}
          </div>

          {orderType === "dine_in" && (
            <select
              value={tableId}
              onChange={(e) => setTableId(e.target.value)}
              className="glass-input min-h-[42px] w-full rounded-2xl px-3 text-xs font-semibold"
            >
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label} ({t.zone} • {t.status})
                </option>
              ))}
            </select>
          )}

          {cart.length === 0 ? (
            <p className="rounded-2xl bg-white/50 p-5 text-center text-xs text-slate-500">
              Tap menu items to add to bill
            </p>
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {cart.map((it) => (
                <div
                  key={it.product.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white/60 p-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">
                      {it.product.name}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {formatCafeInr(it.product.price_inr)} × {it.quantity}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changeQty(it.product.id, -1)}
                      className="glass-pill inline-flex h-7 w-7 items-center justify-center rounded-full"
                    >
                      {it.quantity === 1 ? <Trash2 className="h-3 w-3 text-rose-600" /> : <Minus className="h-3 w-3" />}
                    </button>
                    <span className="w-5 text-center font-bold">{it.quantity}</span>
                    <button
                      type="button"
                      onClick={() => changeQty(it.product.id, 1)}
                      className="glass-pill inline-flex h-7 w-7 items-center justify-center rounded-full"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              type="tel"
              inputMode="numeric"
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              placeholder="Loyalty Phone"
              className="glass-input min-h-[40px] rounded-2xl px-3 text-xs"
            />
            <input
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder={matchedCustomer ? matchedCustomer.name : "Guest Name"}
              className="glass-input min-h-[40px] rounded-2xl px-3 text-xs"
            />
          </div>
          {matchedCustomer && (
            <p className="rounded-xl bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
              {matchedCustomer.name}: {matchedCustomer.loyalty_points} pts available
            </p>
          )}

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[10px] font-semibold text-slate-600">
              Disc (₹)
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="glass-input mt-0.5 min-h-[38px] w-full rounded-xl px-2 text-xs"
              />
            </label>
            <label className="text-[10px] font-semibold text-slate-600">
              Redeem pts
              <input
                type="number"
                min="0"
                value={redeemPts}
                onChange={(e) => setRedeemPts(e.target.value)}
                className="glass-input mt-0.5 min-h-[38px] w-full rounded-xl px-2 text-xs"
              />
            </label>
            <label className="text-[10px] font-semibold text-slate-600">
              GST %
              <input
                type="number"
                min="0"
                max="28"
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
                className="glass-input mt-0.5 min-h-[38px] w-full rounded-xl px-2 text-xs"
              />
            </label>
          </div>

          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Kitchen note (less ice, extra spicy...)"
            className="glass-input min-h-[38px] w-full rounded-2xl px-3 text-xs"
          />

          <div className="space-y-1 rounded-2xl border border-white/85 bg-white/60 p-3 text-xs">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCafeInr(totals.subtotal)}</span></div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatCafeInr(totals.discountAmount)}</span></div>
            )}
            {totals.pointsRedeemed > 0 && (
              <div className="flex justify-between text-amber-700"><span>Points</span><span>-{formatCafeInr(totals.pointsRedeemed)}</span></div>
            )}
            <div className="flex justify-between text-slate-600"><span>CGST ({totals.gstRate / 2}%)</span><span>{formatCafeInr(totals.cgstAmount)}</span></div>
            <div className="flex justify-between text-slate-600"><span>SGST ({totals.gstRate / 2}%)</span><span>{formatCafeInr(totals.sgstAmount)}</span></div>
            <div className="flex justify-between border-t border-slate-300 pt-1 text-sm font-bold text-slate-900">
              <span>Total</span><span>{formatCafeInr(totals.totalAmount)}</span>
            </div>
            {totals.pointsEarned > 0 && (
              <p className="text-[10px] font-bold text-amber-700">
                Will earn {totals.pointsEarned} loyalty pts on payment
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
            {(["upi", "cash", "card"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPayMethod(m)}
                className={`min-h-[36px] rounded-full uppercase ${
                  payMethod === m ? "bg-slate-900 text-white" : "glass-pill text-slate-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {payMethod === "cash" && (
            <input
              type="number"
              min="0"
              value={tendered}
              onChange={(e) => setTendered(e.target.value)}
              placeholder={`Cash received (Change calc)`}
              className="glass-input min-h-[40px] w-full rounded-2xl px-3 text-xs"
            />
          )}

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={saving || cart.length === 0}
              onClick={() => void submitOrder(false)}
              className="glass-pill inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full text-xs font-bold text-slate-900 disabled:opacity-50"
            >
              <ChefHat className="h-4 w-4 text-amber-600" />
              Send to Kitchen (Bill Later)
            </button>
            <button
              type="button"
              disabled={saving || cart.length === 0}
              onClick={() => void submitOrder(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-xs font-bold text-white shadow-md disabled:opacity-50"
            >
              <ReceiptText className="h-4 w-4" />
              Pay {formatCafeInr(totals.totalAmount)} &amp; Print Receipt
            </button>
          </div>
        </LiquidGlass>
      </div>

      <CafeReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        cafeName={cafeName}
        city=""
        order={receiptOrder}
      />
    </div>
  );
}
