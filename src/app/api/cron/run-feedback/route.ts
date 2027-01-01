import { NextResponse } from "next/server";
import { verifyBearerSecret } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  dispatchTemplateMessage,
  runInBatches,
} from "@/lib/whatsapp/dispatcher";
import type { ClinicRow, PatientRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!verifyBearerSecret(req, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  const nowIso = new Date().toISOString();
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const { data: clinics, error: clinicsErr } = await admin
    .from("clinics")
    .select("*")
    .eq("is_active", true)
    .eq("whatsapp_mode", "fast2sms");

  if (clinicsErr) {
    return NextResponse.json({ error: clinicsErr.message }, { status: 500 });
  }

  const activeClinics = ((clinics ?? []) as ClinicRow[]).filter(
    (c) => c.messaging_enabled !== false
  );
  const clinicMap = new Map(activeClinics.map((c) => [c.id, c]));
  const clinicIds = activeClinics.map((c) => c.id);

  if (clinicIds.length === 0) {
    return NextResponse.json({ ok: true, queued: 0, sent: 0 });
  }

  const { data: visits, error: visitsErr } = await admin
    .from("visits_and_recalls")
    .select(
      `
      id,
      clinic_id,
      feedback_token,
      patients!inner (
        id,
        name,
        phone,
        whatsapp_opt_out
      )
    `
    )
    .in("clinic_id", clinicIds)
    .eq("patients.whatsapp_opt_out", false)
    .is("feedback_sent_at", null)
    .not("feedback_token", "is", null)
    .not("feedback_due_at", "is", null)
    .lte("feedback_due_at", nowIso)
    .limit(200);

  if (visitsErr) {
    return NextResponse.json({ error: visitsErr.message }, { status: 500 });
  }

  const queue = (visits ?? []).filter((v) => {
    const clinic = clinicMap.get(v.clinic_id);
    return Boolean(clinic?.tpl_feedback_id && v.feedback_token);
  });

  let sentCount = 0;
  const batchSummary = await runInBatches(queue, 10, async (row) => {
    const clinic = clinicMap.get(row.clinic_id)!;
    const patient = (
      Array.isArray(row.patients) ? row.patients[0] : row.patients
    ) as Pick<PatientRow, "id" | "name" | "phone" | "whatsapp_opt_out">;

    const feedbackUrl = `${appUrl}/f/${row.feedback_token}`;

    const res = await dispatchTemplateMessage({
      clinic,
      patient,
      category: "utility_feedback",
      templateId: clinic.tpl_feedback_id,
      variables: [patient.name, clinic.name, feedbackUrl],
      payloadPreview: `2-hr feedback link for ${patient.name}`,
    });

    if (res.ok) {
      sentCount += 1;
      const { error: markErr } = await admin
        .from("visits_and_recalls")
        .update({ feedback_sent_at: new Date().toISOString() })
        .eq("id", row.id)
        .is("feedback_sent_at", null);
      if (markErr) {
        console.error(
          `[cron-feedback] failed to mark feedback_sent_at for ${row.id}:`,
          markErr.message
        );
      }
    }
  });

  return NextResponse.json({
    ok: true,
    queued: queue.length,
    sent: sentCount,
    batchSummary,
  });
}
