import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import type { DcStaffRow } from "@/lib/clinic-os/types";
import { dcStaffSchema } from "@/lib/clinic-os/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  id: z.string().uuid(),
  is_active: z.boolean(),
});

export async function GET(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);

    let staff: DcStaffRow[] = [];
    if (usePreviewClientStore()) {
      staff = getClinicOsPreviewStore(clinic.specialty).staff;
    } else {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("dc_staff")
        .select("*")
        .eq("clinic_id", clinic.id)
        .order("name");
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      staff = (data ?? []) as DcStaffRow[];
    }

    return NextResponse.json({
      specialty: clinic.specialty,
      staff: staff.map((s) => ({ ...s, annual_salary: Number(s.annual_salary) || 0 })),
      annualPayroll: staff
        .filter((s) => s.is_active)
        .reduce((sum, s) => sum + (Number(s.annual_salary) || 0), 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcStaffSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid staff data" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const row: DcStaffRow = {
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        role: input.role,
        specialization: input.specialization || null,
        branch_city: input.branch_city || clinic.city,
        default_room: input.default_room || null,
        annual_salary: input.annual_salary,
        is_active: true,
        created_at: now,
      };
      store.staff.push(row);
      return NextResponse.json({ staff: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("dc_staff")
      .insert({
        clinic_id: clinic.id,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        role: input.role,
        specialization: input.specialization || null,
        branch_city: input.branch_city || clinic.city,
        default_room: input.default_room || null,
        annual_salary: input.annual_salary,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ staff: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = toggleSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const target = store.staff.find((s) => s.id === parsed.data.id);
      if (!target) return NextResponse.json({ error: "Staff not found" }, { status: 404 });
      target.is_active = parsed.data.is_active;
      return NextResponse.json({ ok: true });
    }

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("dc_staff")
      .update({ is_active: parsed.data.is_active })
      .eq("id", parsed.data.id)
      .eq("clinic_id", clinic.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
