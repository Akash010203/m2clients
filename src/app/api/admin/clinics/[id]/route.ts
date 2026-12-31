import { NextResponse } from "next/server";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { clinicPatchSchema, isUuid } from "@/lib/validation";
import { getClinicMonthlyOutboundCount } from "@/lib/whatsapp/dispatcher";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid clinic ID" }, { status: 400 });
    }

    if (usePreviewDataStore()) {
      const store = getPreviewStore();
      const clinic = store.clinics.find((c) => c.id === id);
      if (!clinic) {
        return NextResponse.json(
          { error: "Clinic not found" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        clinic: { ...clinic, monthly_msg_used: store.clinicUsage[id] ?? 0 },
      });
    }

    const admin = getSupabaseAdmin();

    const { data: clinic, error } = await admin
      .from("clinics")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
    }

    const monthlyUsed = (await getClinicMonthlyOutboundCount(clinic.id)) ?? 0;
    return NextResponse.json({
      clinic: { ...clinic, monthly_msg_used: monthlyUsed },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid clinic ID" }, { status: 400 });
    }
    const body = await req.json().catch(() => null);
    const parsed = clinicPatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid clinic update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = { ...parsed.data };
    if ("slug" in updates) {
      updates.slug = updates.slug || null;
    }
    if ("logo_url" in updates) {
      updates.logo_url = updates.logo_url || null;
    }
    if ("google_review_url" in updates) {
      updates.google_review_url = updates.google_review_url || null;
    }

    if (usePreviewDataStore()) {
      const store = getPreviewStore();
      const clinic = store.clinics.find((c) => c.id === id);
      if (!clinic) {
        return NextResponse.json(
          { error: "Clinic not found" },
          { status: 404 }
        );
      }
      Object.assign(clinic, updates);
      return NextResponse.json({ clinic });
    }

    const admin = getSupabaseAdmin();
    const { data: updated, error } = await admin
      .from("clinics")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ clinic: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
