import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/auth";
import { requireCafeContext } from "@/lib/cafe/auth";
import { getCafePosPreviewStore } from "@/lib/cafe/preview-store";
import {
  cafeCustomerSchema,
  cafeProductSchema,
  cafeTableSchema,
} from "@/lib/cafe/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

const postSchema = z.discriminatedUnion("entity", [
  cafeProductSchema.extend({ entity: z.literal("product") }),
  cafeTableSchema.extend({ entity: z.literal("table") }),
  cafeCustomerSchema.extend({ entity: z.literal("customer") }),
]);

const patchSchema = z.discriminatedUnion("entity", [
  z.object({
    entity: z.literal("table"),
    id: z.string().uuid(),
    status: z.enum(["available", "occupied", "reserved"]),
  }),
  z.object({
    entity: z.literal("product"),
    id: z.string().uuid(),
    is_active: z.boolean().optional(),
    stock_qty: z.coerce.number().int().min(0).optional(),
  }),
]);

export async function GET() {
  try {
    const { cafe } = await requireCafeContext("any");

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      return NextResponse.json({
        cafeName: cafe.name,
        products: store.products.map((p) => ({ ...p, price_inr: Number(p.price_inr) })),
        tables: store.tables,
        customers: store.customers.map((c) => ({
          ...c,
          total_spent: Number(c.total_spent),
        })),
      });
    }

    const supabase = await createServerSupabaseClient();
    const [pRes, tRes, cRes] = await Promise.all([
      supabase.from("cafe_products").select("*").eq("clinic_id", cafe.id).order("category"),
      supabase.from("cafe_tables").select("*").eq("clinic_id", cafe.id).order("label"),
      supabase
        .from("cafe_customers")
        .select("*")
        .eq("clinic_id", cafe.id)
        .order("total_spent", { ascending: false }),
    ]);

    return NextResponse.json({
      cafeName: cafe.name,
      products: (pRes.data ?? []).map((p) => ({ ...p, price_inr: Number(p.price_inr) })),
      tables: tRes.data ?? [],
      customers: (cRes.data ?? []).map((c) => ({
        ...c,
        total_spent: Number(c.total_spent),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { cafe } = await requireCafeContext("pos");
    const parsed = postSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      if (data.entity === "product") {
        const row = {
          id: crypto.randomUUID(),
          clinic_id: cafe.id,
          sku: data.sku || null,
          name: data.name,
          category: data.category,
          price_inr: data.price_inr,
          stock_qty: data.stock_qty,
          is_veg: data.is_veg,
          is_active: data.is_active,
          created_at: now,
        };
        store.products.push(row);
        return NextResponse.json({ item: row }, { status: 201 });
      }
      if (data.entity === "table") {
        const row = {
          id: crypto.randomUUID(),
          clinic_id: cafe.id,
          zone: data.zone,
          label: data.label,
          capacity: data.capacity,
          status: "available" as const,
          created_at: now,
        };
        store.tables.push(row);
        return NextResponse.json({ item: row }, { status: 201 });
      }
      const existing = store.customers.find((c) => c.phone === data.phone);
      if (existing) {
        return NextResponse.json({ item: existing });
      }
      const row = {
        id: crypto.randomUUID(),
        clinic_id: cafe.id,
        name: data.name,
        phone: data.phone,
        loyalty_points: 0,
        total_spent: 0,
        visit_count: 0,
        created_at: now,
      };
      store.customers.unshift(row);
      return NextResponse.json({ item: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    if (data.entity === "product") {
      const { data: row, error } = await supabase
        .from("cafe_products")
        .insert({
          clinic_id: cafe.id,
          sku: data.sku || null,
          name: data.name,
          category: data.category,
          price_inr: data.price_inr,
          stock_qty: data.stock_qty,
          is_veg: data.is_veg,
          is_active: data.is_active,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item: row }, { status: 201 });
    }
    if (data.entity === "table") {
      const { data: row, error } = await supabase
        .from("cafe_tables")
        .insert({
          clinic_id: cafe.id,
          zone: data.zone,
          label: data.label,
          capacity: data.capacity,
          status: "available",
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item: row }, { status: 201 });
    }
    const { data: row, error } = await supabase
      .from("cafe_customers")
      .upsert(
        { clinic_id: cafe.id, name: data.name, phone: data.phone },
        { onConflict: "clinic_id,phone" }
      )
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: row }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { cafe } = await requireCafeContext("pos");
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      if (input.entity === "table") {
        const t = store.tables.find((x) => x.id === input.id);
        if (!t) return NextResponse.json({ error: "Table not found" }, { status: 404 });
        t.status = input.status;
        return NextResponse.json({ ok: true, item: t });
      }
      const p = store.products.find((x) => x.id === input.id);
      if (!p) return NextResponse.json({ error: "Product not found" }, { status: 404 });
      if (input.is_active !== undefined) p.is_active = input.is_active;
      if (input.stock_qty !== undefined) p.stock_qty = input.stock_qty;
      return NextResponse.json({ ok: true, item: p });
    }

    const supabase = await createServerSupabaseClient();
    const table = input.entity === "table" ? "cafe_tables" : "cafe_products";
    const fields =
      input.entity === "table"
        ? { status: input.status }
        : {
            ...(input.is_active !== undefined ? { is_active: input.is_active } : {}),
            ...(input.stock_qty !== undefined ? { stock_qty: input.stock_qty } : {}),
          };
    const { error } = await supabase
      .from(table)
      .update(fields)
      .eq("id", input.id)
      .eq("clinic_id", cafe.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const entity = url.searchParams.get("entity");
    const id = url.searchParams.get("id") ?? "";
    const { cafe } = await requireCafeContext("pos");

    if ((entity !== "product" && entity !== "table") || !isUuid(id)) {
      return NextResponse.json({ error: "Invalid delete params" }, { status: 400 });
    }

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      if (entity === "product") store.products = store.products.filter((p) => p.id !== id);
      else store.tables = store.tables.filter((t) => t.id !== id);
      return NextResponse.json({ ok: true });
    }

    const supabase = await createServerSupabaseClient();
    const table = entity === "product" ? "cafe_products" : "cafe_tables";
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("id", id)
      .eq("clinic_id", cafe.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
