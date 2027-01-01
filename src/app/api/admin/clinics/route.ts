import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { clinicConfigSchema } from "@/lib/validation";
import { getClinicMonthlyOutboundCount } from "@/lib/whatsapp/dispatcher";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin();

    if (usePreviewDataStore()) {
      const store = getPreviewStore();
      const enriched = store.clinics.map((c) => ({
        ...c,
        monthly_msg_used: store.clinicUsage[c.id] ?? 0,
      }));
      return NextResponse.json({ clinics: enriched });
    }

    const admin = getSupabaseAdmin();

    const { data: clinics, error } = await admin
      .from("clinics")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const clinicList = (clinics ?? []) as ClinicRow[];
    const enriched = await Promise.all(
      clinicList.map(async (c) => ({
        ...c,
        monthly_msg_used: (await getClinicMonthlyOutboundCount(c.id)) ?? 0,
      }))
    );

    return NextResponse.json({ clinics: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireSuperAdmin();
    const body = await req.json().catch(() => null);
    const parsed = clinicConfigSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid clinic configuration", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;

    if (usePreviewDataStore()) {
      const store = getPreviewStore();
      const created: ClinicRow = {
        id: crypto.randomUUID(),
        ...input,
        slug: input.slug || null,
        logo_url: input.logo_url || null,
        google_review_url: input.google_review_url || null,
        clinic_timings_text: input.clinic_timings_text ?? null,
        clinic_address_text: input.clinic_address_text ?? null,
        fast2sms_phone_number_id: input.fast2sms_phone_number_id ?? null,
        tpl_recall_id: input.tpl_recall_id ?? null,
        tpl_feedback_id: input.tpl_feedback_id ?? null,
        tpl_consent_id: input.tpl_consent_id ?? null,
        tpl_doctor_alert_id: input.tpl_doctor_alert_id ?? null,
        tpl_weekly_digest_id: input.tpl_weekly_digest_id ?? null,
        messaging_enabled: input.messaging_enabled,
        management_enabled: input.management_enabled,
        cashier_enabled: input.cashier_enabled,
        created_at: new Date().toISOString(),
      };
      store.clinics.unshift(created);
      store.clinicUsage[created.id] = 0;
      return NextResponse.json({ clinic: created }, { status: 201 });
    }

    const admin = getSupabaseAdmin();

    const { data: created, error } = await admin
      .from("clinics")
      .insert({
        ...input,
        slug: input.slug || null,
        logo_url: input.logo_url || null,
        google_review_url: input.google_review_url || null,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ clinic: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
