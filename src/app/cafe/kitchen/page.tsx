"use client";

import { useEffect, useState } from "react";
import { ChefHat, RefreshCw } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface KdsOrder {
  id: string;
  order_number: string;
  table_label: string | null;
  order_type: string;
  kitchen_status: "pending" | "preparing" | "ready" | "served" | "cancelled";
  payment_status: string;
  notes: string | null;
  created_at: string;
  items: Array<{ product_name: string; quantity: number }>;
}

const COLUMNS = [
  { key: "pending", title: "Pending", next: "preparing", nextLabel: "Start Preparing", badge: "bg-amber-100 text-amber-900" },
  { key: "preparing", title: "Preparing", next: "ready", nextLabel: "Mark Ready", badge: "bg-sky-100 text-sky-900" },
  { key: "ready", title: "Ready to Serve", next: "served", nextLabel: "Mark Served", badge: "bg-emerald-100 text-emerald-900" },
] as const;

export default function CafeKitchenPage() {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cafe/orders", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load KDS");
      setOrders(json.orders ?? []);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Load error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const advance = async (orderId: string, kitchen_status: string) => {
    const res = await fetch("/api/cafe/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "kitchen", orderId, kitchen_status }),
    });
    if (res.ok) void load();
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <ChefHat className="h-5 w-5 text-amber-600" />
              Kitchen Display System (KDS)
            </h1>
            <p className="text-xs text-slate-600">
              Live order tickets: Pending → Preparing → Ready → Served
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </LiquidGlass>

      {err && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.kitchen_status === col.key);
          return (
            <LiquidGlass key={col.key} radius={28} className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{col.title}</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${col.badge}`}>
                  {list.length}
                </span>
              </div>

              {list.length === 0 ? (
                <p className="rounded-2xl bg-white/45 p-4 text-center text-xs text-slate-500">
                  No tickets
                </p>
              ) : (
                <div className="space-y-2.5">
                  {list.map((o) => (
                    <div
                      key={o.id}
                      className="space-y-2 rounded-2xl border border-white/90 bg-white/75 p-3.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900">
                          {o.order_number}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {o.table_label || o.order_type}
                        </span>
                      </div>
                      <ul className="space-y-0.5 text-xs text-slate-800">
                        {o.items.map((it, i) => (
                          <li key={i}>
                            <strong>{it.quantity}×</strong> {it.product_name}
                          </li>
                        ))}
                      </ul>
                      {o.notes && (
                        <p className="rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-900">
                          Note: {o.notes}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => void advance(o.id, col.next)}
                        className="inline-flex min-h-[38px] w-full items-center justify-center rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-xs font-bold text-white shadow-sm"
                      >
                        {col.nextLabel}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </LiquidGlass>
          );
        })}
      </div>
    </div>
  );
}
