import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import { gymPlanSchema, gymServiceSchema } from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

const createBodySchema = z.discriminatedUnion("entity", [
  gymServiceSchema.extend({ entity: z.literal("service") }),
  gymPlanSchema.extend({ entity: z.literal("plan") }),
]);

const patchBodySchema = z.discriminatedUnion("entity", [
  gymServiceSchema.partial().extend({
    entity: z.literal("service"),
    id: z.string().uuid(),
  }),
  gymPlanSchema.partial().extend({
    entity: z.literal("plan"),
    id: z.string().uuid(),
  }),
]);

export async function GET() {
  try {
    const { gym } = await requireGymContext();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      return NextResponse.json({
        services: store.services,
        plans: store.plans,
      });
    }

    const supabase = await createServerSupabaseClient();
    const [svcRes, planRes] = await Promise.all([
      supabase.from("gym_services").select("*").eq("clinic_id", gym.id).order("name"),
      supabase
        .from("gym_plans")
        .select("*")
        .eq("clinic_id", gym.id)
        .order("duration_days", { ascending: true }),
    ]);

    if (svcRes.error || planRes.error) {
      return NextResponse.json(
        { error: svcRes.error?.message || planRes.error?.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      services: svcRes.data ?? [],
      plans: planRes.data ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = createBodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      if (data.entity === "service") {
        const row = {
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          name: data.name,
          description: data.description ?? null,
          is_active: data.is_active,
          created_at: nowIso,
        };
        store.services.push(row);
        return NextResponse.json({ item: row }, { status: 201 });
      }
      const row = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        service_id: data.service_id ?? null,
        code: data.code ?? null,
        name: data.name,
        duration_days: data.duration_days,
        fee_inr: data.fee_inr,
        admission_fee_inr: data.admission_fee_inr,
        description: data.description ?? null,
        is_active: data.is_active,
        created_at: nowIso,
      };
      store.plans.push(row);
      return NextResponse.json({ item: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    if (data.entity === "service") {
      const { data: inserted, error } = await supabase
        .from("gym_services")
        .insert({
          clinic_id: gym.id,
          name: data.name,
          description: data.description ?? null,
          is_active: data.is_active,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item: inserted }, { status: 201 });
    }

    const { data: inserted, error } = await supabase
      .from("gym_plans")
      .insert({
        clinic_id: gym.id,
        service_id: data.service_id ?? null,
        code: data.code ?? null,
        name: data.name,
        duration_days: data.duration_days,
        fee_inr: data.fee_inr,
        admission_fee_inr: data.admission_fee_inr,
        description: data.description ?? null,
        is_active: data.is_active,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: inserted }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = patchBodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const { entity, id, ...fields } = parsed.data;

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      if (entity === "service") {
        const target = store.services.find((s) => s.id === id && s.clinic_id === gym.id);
        if (!target) return NextResponse.json({ error: "Service not found" }, { status: 404 });
        Object.assign(target, fields);
        return NextResponse.json({ item: target });
      }
      const target = store.plans.find((p) => p.id === id && p.clinic_id === gym.id);
      if (!target) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
      Object.assign(target, fields);
      return NextResponse.json({ item: target });
    }

    const supabase = await createServerSupabaseClient();
    const table = entity === "service" ? "gym_services" : "gym_plans";
    const { data: updated, error } = await supabase
      .from(table)
      .update(fields)
      .eq("id", id)
      .eq("clinic_id", gym.id)
      .select("*")
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ item: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const url = new URL(req.url);
    const entity = url.searchParams.get("entity");
    const id = url.searchParams.get("id") ?? "";

    if ((entity !== "service" && entity !== "plan") || !isUuid(id)) {
      return NextResponse.json(
        { error: "Provide valid entity (service|plan) and uuid id" },
        { status: 400 }
      );
    }

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      if (entity === "service") {
        store.services = store.services.filter((s) => !(s.id === id && s.clinic_id === gym.id));
        store.plans = store.plans.map((p) =>
          p.service_id === id ? { ...p, service_id: null } : p
        );
      } else {
        store.plans = store.plans.filter((p) => !(p.id === id && p.clinic_id === gym.id));
      }
      return NextResponse.json({ ok: true });
    }

    const supabase = await createServerSupabaseClient();
    const table = entity === "service" ? "gym_services" : "gym_plans";
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("id", id)
      .eq("clinic_id", gym.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
