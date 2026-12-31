import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import type { GymExpenseRow } from "@/lib/gym/types";
import { gymExpenseSchema } from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

const patchExpenseSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "paid", "overdue"]),
});

export async function GET() {
  try {
    const { gym } = await requireGymContext();

    let expenses: GymExpenseRow[] = [];
    if (usePreviewClientStore()) {
      expenses = getGymPreviewStore().expenses;
    } else {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("gym_expenses")
        .select("*")
        .eq("clinic_id", gym.id)
        .order("expense_date", { ascending: false });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      expenses = (data ?? []) as GymExpenseRow[];
    }

    const byCategory = new Map<string, number>();
    let totalAmount = 0;
    let paidAmount = 0;
    let pendingAmount = 0;

    for (const e of expenses) {
      const amt = Number(e.amount) || 0;
      totalAmount += amt;
      if (e.status === "paid") paidAmount += amt;
      else pendingAmount += amt;
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + amt);
    }

    const categories = Array.from(byCategory.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    return NextResponse.json({
      expenses: expenses.map((e) => ({ ...e, amount: Number(e.amount) || 0 })),
      summary: { totalAmount, paidAmount, pendingAmount },
      categories,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymExpenseSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      const row: GymExpenseRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        name: input.name,
        category: input.category,
        vendor: input.vendor || null,
        amount: input.amount,
        expense_date: input.expense_date || today,
        due_date: input.due_date || null,
        payment_method: input.payment_method,
        status: input.status,
        paid_at: input.status === "paid" ? nowIso : null,
        notes: input.notes || null,
        created_at: nowIso,
      };
      store.expenses.unshift(row);
      return NextResponse.json({ expense: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("gym_expenses")
      .insert({
        clinic_id: gym.id,
        name: input.name,
        category: input.category,
        vendor: input.vendor || null,
        amount: input.amount,
        expense_date: input.expense_date || today,
        due_date: input.due_date || null,
        payment_method: input.payment_method,
        status: input.status,
        paid_at: input.status === "paid" ? nowIso : null,
        notes: input.notes || null,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ expense: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = patchExpenseSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status update" },
        { status: 400 }
      );
    }

    const { id, status } = parsed.data;
    const paidAt = status === "paid" ? new Date().toISOString() : null;

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      const target = store.expenses.find((e) => e.id === id && e.clinic_id === gym.id);
      if (!target) return NextResponse.json({ error: "Expense not found" }, { status: 404 });
      target.status = status;
      target.paid_at = paidAt;
      return NextResponse.json({ ok: true, expense: target });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("gym_expenses")
      .update({ status, paid_at: paidAt })
      .eq("id", id)
      .eq("clinic_id", gym.id)
      .select("*")
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    return NextResponse.json({ ok: true, expense: data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid expense id" }, { status: 400 });
    }

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      store.expenses = store.expenses.filter(
        (e) => !(e.id === id && e.clinic_id === gym.id)
      );
      return NextResponse.json({ ok: true });
    }

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("gym_expenses")
      .delete()
      .eq("id", id)
      .eq("clinic_id", gym.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
