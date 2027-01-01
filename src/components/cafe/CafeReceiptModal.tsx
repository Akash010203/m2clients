"use client";

import { Printer } from "lucide-react";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import { formatCafeInr } from "@/lib/cafe/validation";

export interface ReceiptOrder {
  order_number: string;
  table_label: string | null;
  order_type: string;
  customer_name: string | null;
  customer_phone: string | null;
  payment_status: string;
  payment_method: string | null;
  subtotal: number;
  discount_amount: number;
  points_redeemed: number;
  points_earned: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  total_amount: number;
  amount_tendered: number;
  change_due: number;
  cash_paid: number;
  upi_paid: number;
  card_paid: number;
  created_at: string;
  items: Array<{
    product_name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
}

export function CafeReceiptModal({
  open,
  onClose,
  cafeName,
  city,
  address,
  order,
}: {
  open: boolean;
  onClose: () => void;
  cafeName: string;
  city: string;
  address?: string | null;
  order: ReceiptOrder | null;
}) {
  if (!order) return null;

  const dt = new Date(order.created_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <GymPortalModal
      open={open}
      onClose={onClose}
      title={`Receipt • ${order.order_number}`}
      subtitle="Print-ready thermal GST receipt"
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-3 font-mono text-xs text-slate-800">
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4">
          <div className="text-center">
            <p className="text-sm font-bold uppercase text-slate-900">{cafeName}</p>
            <p className="text-[11px] text-slate-600">
              {address ? `${address}, ` : ""}
              {city}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">TAX INVOICE / RECEIPT</p>
          </div>

          <div className="my-3 border-t border-dashed border-slate-300 pt-2 text-[11px]">
            <div className="flex justify-between">
              <span>Bill #:</span>
              <strong>{order.order_number}</strong>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{dt}</span>
            </div>
            <div className="flex justify-between">
              <span>Table:</span>
              <span>{order.table_label || order.order_type}</span>
            </div>
            {order.customer_name && (
              <div className="flex justify-between">
                <span>Guest:</span>
                <span>
                  {order.customer_name}
                  {order.customer_phone ? ` (${order.customer_phone})` : ""}
                </span>
              </div>
            )}
          </div>

          <div className="border-y border-dashed border-slate-300 py-2">
            {order.items.map((it, idx) => (
              <div key={idx} className="flex justify-between gap-2 py-0.5 text-[11px]">
                <span className="truncate">
                  {it.quantity}× {it.product_name}
                </span>
                <span className="shrink-0">{formatCafeInr(it.line_total)}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1 pt-2 text-[11px]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatCafeInr(order.subtotal)}</span>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>-{formatCafeInr(order.discount_amount)}</span>
              </div>
            )}
            {order.points_redeemed > 0 && (
              <div className="flex justify-between text-amber-700">
                <span>Points Redeemed ({order.points_redeemed} pts)</span>
                <span>-{formatCafeInr(order.points_redeemed)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>CGST ({order.gst_rate / 2}%)</span>
              <span>{formatCafeInr(order.cgst_amount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>SGST ({order.gst_rate / 2}%)</span>
              <span>{formatCafeInr(order.sgst_amount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-slate-900">
              <span>TOTAL</span>
              <span>{formatCafeInr(order.total_amount)}</span>
            </div>
          </div>

          {order.payment_status === "paid" && (
            <div className="mt-2 space-y-0.5 border-t border-dashed border-slate-300 pt-2 text-[11px]">
              <div className="flex justify-between">
                <span>Paid Via:</span>
                <strong className="uppercase">{order.payment_method}</strong>
              </div>
              {order.cash_paid > 0 && (
                <div className="flex justify-between">
                  <span>Cash</span>
                  <span>{formatCafeInr(order.cash_paid)}</span>
                </div>
              )}
              {order.upi_paid > 0 && (
                <div className="flex justify-between">
                  <span>UPI</span>
                  <span>{formatCafeInr(order.upi_paid)}</span>
                </div>
              )}
              {order.card_paid > 0 && (
                <div className="flex justify-between">
                  <span>Card</span>
                  <span>{formatCafeInr(order.card_paid)}</span>
                </div>
              )}
              {order.amount_tendered > order.total_amount && (
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Tendered / Change</span>
                  <span>
                    {formatCafeInr(order.amount_tendered)} / {formatCafeInr(order.change_due)}
                  </span>
                </div>
              )}
            </div>
          )}

          {order.points_earned > 0 && (
            <p className="mt-2 rounded-lg bg-amber-50 p-1.5 text-center text-[10px] font-bold text-amber-800">
              Earned {order.points_earned} Loyalty Points!
            </p>
          )}

          <p className="mt-3 text-center text-[10px] text-slate-500">
            Thank you for visiting! Please visit again.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 font-sans text-sm font-bold text-white shadow-md print:hidden"
        >
          <Printer className="h-4 w-4" />
          Print Thermal Receipt
        </button>
      </div>
    </GymPortalModal>
  );
}
