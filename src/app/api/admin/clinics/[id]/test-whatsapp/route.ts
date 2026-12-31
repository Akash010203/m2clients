import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { indianPhoneSchema, isUuid } from "@/lib/validation";
import { fast2smsProvider } from "@/lib/whatsapp/fast2sms";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

const testSendSchema = z.object({
  toPhone: indianPhoneSchema,
  templateField: z
    .enum([
      "tpl_recall_id",
      "tpl_feedback_id",
      "tpl_consent_id",
      "tpl_doctor_alert_id",
      "tpl_weekly_digest_id",
    ])
    .default("tpl_recall_id"),
  variables: z.array(z.string()).default(["Test Patient", "Test Clinic", "Checkup", "Tomorrow"]),
});

export async function POST(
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
    const parsed = testSendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid test payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: clinic, error } = await admin
      .from("clinics")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error || !clinic) {
      return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
    }

    const clinicRow = clinic as ClinicRow;
    const templateId = clinicRow[parsed.data.templateField];

    if (!clinicRow.fast2sms_phone_number_id || !templateId) {
      return NextResponse.json(
        {
          ok: false,
          error: `Configure fast2sms_phone_number_id and ${parsed.data.templateField} before running a live test.`,
        },
        { status: 400 }
      );
    }

    const result = await fast2smsProvider.sendTemplate({
      phoneNumberId: clinicRow.fast2sms_phone_number_id,
      templateId,
      toPhone10: parsed.data.toPhone,
      variables: parsed.data.variables,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  } catch (err) {
    return handleApiError(err);
  }
}
