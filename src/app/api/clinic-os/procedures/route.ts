import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import { dcProcedureSchema } from "@/lib/clinic-os/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);

    if (usePreviewClientStore()) {
      return NextResponse.json({
        specialty: clinic.specialty,
        procedures: getClinicOsPreviewStore(clinic.specialty).procedures,
      });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("dc_procedures")
      .select("*")
      .eq("clinic_id", clinic.id)
      .order("code");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ specialty: clinic.specialty, procedures: data ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcProcedureSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid procedure" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const row = {
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        code: input.code.toUpperCase(),
        name: input.name,
        category: input.category,
        default_fee: input.default_fee,
        duration_mins: input.duration_mins,
        is_active: true,
        created_at: now,
      };
      store.procedures.push(row);
      return NextResponse.json({ procedure: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("dc_procedures")
      .insert({
        clinic_id: clinic.id,
        code: input.code.toUpperCase(),
        name: input.name,
        category: input.category,
        default_fee: input.default_fee,
        duration_mins: input.duration_mins,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ procedure: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const niche = url.searchParams.get("niche");
    const id = url.searchParams.get("id") ?? "";
    const { clinic } = await requireClinicOsContext(niche);
    if (!isUuid(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      store.procedures = store.procedures.filter((p) => p.id !== id);
      return NextResponse.json({ ok: true });
    }

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("dc_procedures")
      .delete()
      .eq("id", id)
      .eq("clinic_id", clinic.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
