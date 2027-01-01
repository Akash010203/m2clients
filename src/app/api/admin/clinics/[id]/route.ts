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
      const nextSpecialty = (updates.specialty as string | undefined) ?? clinic.specialty;
      const nextSlug = "slug" in updates ? updates.slug : clinic.slug;
      const nextGoogleUrl =
        "google_review_url" in updates
          ? updates.google_review_url
          : clinic.google_review_url;
      const nextWhatsapp =
        "doctor_whatsapp" in updates
          ? updates.doctor_whatsapp
          : clinic.doctor_whatsapp;
      const nextMessaging =
        typeof updates.messaging_enabled === "boolean"
          ? updates.messaging_enabled
          : clinic.messaging_enabled !== false;
      const nextManagement =
        typeof updates.management_enabled === "boolean"
          ? updates.management_enabled
          : Boolean(clinic.management_enabled);
      const nextCashier =
        typeof updates.cashier_enabled === "boolean"
          ? updates.cashier_enabled
          : Boolean(clinic.cashier_enabled);
      if (!nextMessaging && !nextManagement && !nextCashier) {
        return NextResponse.json(
          {
            error: "Enable at least one module.",
          },
          { status: 400 }
        );
      }
      if (
        nextSpecialty === "cafe" &&
        (!nextSlug || !nextGoogleUrl || !nextWhatsapp)
      ) {
        return NextResponse.json(
          {
            error:
              "For cafes, Owner/Manager WhatsApp, Google Review URL, and Public Table QR Slug are compulsory.",
          },
          { status: 400 }
        );
      }
      Object.assign(clinic, updates);
      return NextResponse.json({ clinic });
    }

    const admin = getSupabaseAdmin();
    const { data: existing } = await admin
      .from("clinics")
      .select(
        "specialty, slug, google_review_url, doctor_whatsapp, messaging_enabled, management_enabled, cashier_enabled"
      )
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
    }

    const nextSpecialty =
      (updates.specialty as string | undefined) ?? existing.specialty;
    const nextSlug = "slug" in updates ? updates.slug : existing.slug;
    const nextGoogleUrl =
      "google_review_url" in updates
        ? updates.google_review_url
        : existing.google_review_url;
    const nextWhatsapp =
      "doctor_whatsapp" in updates
        ? updates.doctor_whatsapp
        : existing.doctor_whatsapp;
    const nextMessaging =
      typeof updates.messaging_enabled === "boolean"
        ? updates.messaging_enabled
        : existing.messaging_enabled !== false;
    const nextManagement =
      typeof updates.management_enabled === "boolean"
        ? updates.management_enabled
        : Boolean(existing.management_enabled);
    const nextCashier =
      typeof updates.cashier_enabled === "boolean"
        ? updates.cashier_enabled
        : Boolean(existing.cashier_enabled);

    if (!nextMessaging && !nextManagement && !nextCashier) {
      return NextResponse.json(
        { error: "Enable at least one module." },
        { status: 400 }
      );
    }

    if (
      nextSpecialty === "cafe" &&
      (!nextSlug || !nextGoogleUrl || !nextWhatsapp)
    ) {
      return NextResponse.json(
        {
          error:
            "For cafes, Owner/Manager WhatsApp, Google Review URL, and Public Table QR Slug are compulsory.",
        },
        { status: 400 }
      );
    }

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

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid clinic ID" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: existing } = await admin
      .from("clinics")
      .select("id, clerk_org_id, name")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 });
    }

    // Safety guardrail: only sample businesses can be deleted from this endpoint
    if (!existing.clerk_org_id?.startsWith("sample_")) {
      return NextResponse.json(
        { error: "Only sample businesses can be deleted here." },
        { status: 403 }
      );
    }

    const { error } = await admin.from("clinics").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    return handleApiError(err);
  }
}
