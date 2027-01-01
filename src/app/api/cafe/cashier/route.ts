import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireCafeContext } from "@/lib/cafe/auth";
import { getCafePosPreviewStore } from "@/lib/cafe/preview-store";
import type {
  CafeCashShiftRow,
  CafeDrawerEntryRow,
  CafeOrderRow,
} from "@/lib/cafe/types";
import { cafeShiftActionSchema } from "@/lib/cafe/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { cafe } = await requireCafeContext("cashier");

    let shifts: CafeCashShiftRow[] = [];
    let entries: CafeDrawerEntryRow[] = [];
    let orders: CafeOrderRow[] = [];

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      shifts = store.shifts;
      entries = store.drawerEntries;
      orders = store.orders;
    } else {
      const supabase = await createServerSupabaseClient();
      const [sRes, dRes, oRes] = await Promise.all([
        supabase
          .from("cafe_cash_shifts")
          .select("*")
          .eq("clinic_id", cafe.id)
          .order("opened_at", { ascending: false })
          .limit(20),
        supabase
          .from("cafe_drawer_entries")
          .select("*")
          .eq("clinic_id", cafe.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("cafe_orders")
          .select("*")
          .eq("clinic_id", cafe.id)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);
      shifts = (sRes.data ?? []) as CafeCashShiftRow[];
      entries = (dRes.data ?? []) as CafeDrawerEntryRow[];
      orders = (oRes.data ?? []) as CafeOrderRow[];
    }

    const activeShift = shifts.find((s) => s.status === "open") ?? null;
    const activeEntries = activeShift
      ? entries.filter((e) => e.shift_id === activeShift.id)
      : [];

    const cashInTotal = activeEntries
      .filter((e) => e.entry_type === "cash_in")
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const cashOutTotal = activeEntries
      .filter((e) => e.entry_type === "cash_out")
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);

    const paidOrders = orders.filter((o) => o.payment_status === "paid");
    const refundedOrders = orders.filter((o) => o.payment_status === "refunded");

    const shiftCashSales = activeShift
      ? paidOrders
          .filter((o) => (o.paid_at ?? o.created_at) >= activeShift.opened_at)
          .reduce((s, o) => s + (Number(o.cash_paid) || 0), 0)
      : 0;

    const expectedCash = activeShift
      ? Math.round(
          ((Number(activeShift.opening_float) || 0) +
            shiftCashSales +
            cashInTotal -
            cashOutTotal) *
            100
        ) / 100
      : 0;

    const summary = {
      collectedTotal: paidOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0),
      refundedTotal: refundedOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0),
      cashTotal: paidOrders.reduce((s, o) => s + (Number(o.cash_paid) || 0), 0),
      upiTotal: paidOrders.reduce((s, o) => s + (Number(o.upi_paid) || 0), 0),
      cardTotal: paidOrders.reduce((s, o) => s + (Number(o.card_paid) || 0), 0),
      gstTotal: paidOrders.reduce(
        (s, o) => s + (Number(o.cgst_amount) || 0) + (Number(o.sgst_amount) || 0),
        0
      ),
      unpaidCount: orders.filter(
        (o) => o.payment_status === "unpaid" && o.kitchen_status !== "cancelled"
      ).length,
      cashInTotal,
      cashOutTotal,
      shiftCashSales,
      expectedCash,
    };

    return NextResponse.json({
      cafeName: cafe.name,
      city: cafe.city,
      address: cafe.clinic_address_text,
      activeShift,
      activeEntries,
      closedShifts: shifts.filter((s) => s.status === "closed"),
      summary,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { cafe } = await requireCafeContext("cashier");
    const parsed = cafeShiftActionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid cashier action" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      if (input.action === "open") {
        if (store.shifts.some((s) => s.status === "open")) {
          return NextResponse.json(
            { error: "A register shift is already open" },
            { status: 409 }
          );
        }
        const shift: CafeCashShiftRow = {
          id: crypto.randomUUID(),
          clinic_id: cafe.id,
          cashier_name: input.cashier_name,
          status: "open",
          opening_float: input.opening_float,
          closing_counted: null,
          expected_cash: null,
          variance: null,
          notes: input.notes || null,
          opened_at: now,
          closed_at: null,
        };
        store.shifts.unshift(shift);
        return NextResponse.json({ shift }, { status: 201 });
      }
      if (input.action === "drawer_entry") {
        const entry: CafeDrawerEntryRow = {
          id: crypto.randomUUID(),
          clinic_id: cafe.id,
          shift_id: input.shiftId,
          entry_type: input.entry_type,
          amount: input.amount,
          reason: input.reason,
          created_at: now,
        };
        store.drawerEntries.unshift(entry);
        return NextResponse.json({ entry }, { status: 201 });
      }

      // close shift
      const shift = store.shifts.find((s) => s.id === input.shiftId);
      if (!shift) return NextResponse.json({ error: "Shift not found" }, { status: 404 });
      const entries = store.drawerEntries.filter((e) => e.shift_id === shift.id);
      const cashIn = entries
        .filter((e) => e.entry_type === "cash_in")
        .reduce((s, e) => s + Number(e.amount), 0);
      const cashOut = entries
        .filter((e) => e.entry_type === "cash_out")
        .reduce((s, e) => s + Number(e.amount), 0);
      const cashSales = store.orders
        .filter(
          (o) => o.payment_status === "paid" && (o.paid_at ?? o.created_at) >= shift.opened_at
        )
        .reduce((s, o) => s + Number(o.cash_paid), 0);
      const expected = Math.round((Number(shift.opening_float) + cashSales + cashIn - cashOut) * 100) / 100;
      shift.status = "closed";
      shift.closing_counted = input.closing_counted;
      shift.expected_cash = expected;
      shift.variance = Math.round((input.closing_counted - expected) * 100) / 100;
      shift.notes = input.notes || shift.notes;
      shift.closed_at = now;
      return NextResponse.json({ ok: true, shift });
    }

    const supabase = await createServerSupabaseClient();
    if (input.action === "open") {
      const { data: openRow } = await supabase
        .from("cafe_cash_shifts")
        .select("id")
        .eq("clinic_id", cafe.id)
        .eq("status", "open")
        .maybeSingle();
      if (openRow) {
        return NextResponse.json({ error: "A register shift is already open" }, { status: 409 });
      }
      const { data, error } = await supabase
        .from("cafe_cash_shifts")
        .insert({
          clinic_id: cafe.id,
          cashier_name: input.cashier_name,
          status: "open",
          opening_float: input.opening_float,
          notes: input.notes || null,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ shift: data }, { status: 201 });
    }

    if (input.action === "drawer_entry") {
      const { data, error } = await supabase
        .from("cafe_drawer_entries")
        .insert({
          clinic_id: cafe.id,
          shift_id: input.shiftId,
          entry_type: input.entry_type,
          amount: input.amount,
          reason: input.reason,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ entry: data }, { status: 201 });
    }

    // close
    const [{ data: shift }, { data: entries }, { data: paidOrders }] = await Promise.all([
      supabase.from("cafe_cash_shifts").select("*").eq("id", input.shiftId).eq("clinic_id", cafe.id).maybeSingle(),
      supabase.from("cafe_drawer_entries").select("*").eq("shift_id", input.shiftId),
      supabase.from("cafe_orders").select("cash_paid, paid_at, created_at").eq("clinic_id", cafe.id).eq("payment_status", "paid"),
    ]);
    if (!shift) return NextResponse.json({ error: "Shift not found" }, { status: 404 });
    const cashIn = (entries ?? []).filter((e) => e.entry_type === "cash_in").reduce((s, e) => s + Number(e.amount), 0);
    const cashOut = (entries ?? []).filter((e) => e.entry_type === "cash_out").reduce((s, e) => s + Number(e.amount), 0);
    const cashSales = (paidOrders ?? [])
      .filter((o) => (o.paid_at ?? o.created_at) >= shift.opened_at)
      .reduce((s, o) => s + Number(o.cash_paid), 0);
    const expected = Math.round((Number(shift.opening_float) + cashSales + cashIn - cashOut) * 100) / 100;
    const variance = Math.round((input.closing_counted - expected) * 100) / 100;

    const { data: closed, error } = await supabase
      .from("cafe_cash_shifts")
      .update({
        status: "closed",
        closing_counted: input.closing_counted,
        expected_cash: expected,
        variance,
        notes: input.notes || shift.notes,
        closed_at: now,
      })
      .eq("id", shift.id)
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, shift: closed });
  } catch (err) {
    return handleApiError(err);
  }
}
