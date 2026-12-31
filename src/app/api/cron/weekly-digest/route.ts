import { NextResponse } from "next/server";
import { verifyBearerSecret } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  dispatchTemplateMessage,
  runInBatches,
} from "@/lib/whatsapp/dispatcher";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!verifyBearerSecret(req, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  const sevenDaysAgoIso = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: clinics, error } = await admin
    .from("clinics")
    .select("*")
    .eq("is_active", true)
    .eq("whatsapp_mode", "fast2sms");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const activeClinics = ((clinics ?? []) as ClinicRow[]).filter(
    (c) => Boolean(c.tpl_weekly_digest_id && c.doctor_whatsapp)
  );

  let sentCount = 0;

  const batchSummary = await runInBatches(activeClinics, 10, async (clinic) => {
    const [
      remindersRes,
      completedByCompletedAtRes,
      googleRes,
      lowRes,
      qrTotalRes,
      qrGoogleRes,
      qrAlertsRes,
    ] = await Promise.all([
      admin
        .from("message_logs")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("direction", "outbound")
        .eq("category", "utility_recall")
        .in("status", ["sent", "delivered"])
        .gte("created_at", sevenDaysAgoIso),
      admin
        .from("visits_and_recalls")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("status", "completed")
        .gte("completed_at", sevenDaysAgoIso),
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("routed_to_google", true)
        .gte("created_at", sevenDaysAgoIso),
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("routed_to_google", false)
        .gte("created_at", sevenDaysAgoIso),
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("source", "static_qr")
        .gte("created_at", sevenDaysAgoIso),
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("source", "static_qr")
        .eq("routed_to_google", true)
        .gte("created_at", sevenDaysAgoIso),
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("source", "static_qr")
        .eq("routed_to_google", false)
        .gte("created_at", sevenDaysAgoIso),
    ]);

    let recallsCompleted = completedByCompletedAtRes.count ?? 0;
    if (completedByCompletedAtRes.error) {
      // Fallback if running against an older DB without completed_at column
      const fallbackRes = await admin
        .from("visits_and_recalls")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinic.id)
        .eq("status", "completed")
        .gte("created_at", sevenDaysAgoIso);
      recallsCompleted = fallbackRes.count ?? 0;
    }

    const remindersSent = remindersRes.count ?? 0;
    const googleReviews = googleRes.count ?? 0;
    const complaintsCaught = lowRes.count ?? 0;
    const qrTotalScans = qrTotalRes.error ? 0 : qrTotalRes.count ?? 0;
    const qrGoogleRoutes = qrGoogleRes.error ? 0 : qrGoogleRes.count ?? 0;
    const qrManagerAlerts = qrAlertsRes.error ? 0 : qrAlertsRes.count ?? 0;

    // For review-only cafes, send static QR scan metrics inside existing 6-variable template slot
    const isCafe = clinic.specialty === "cafe";
    const varRemindersOrScans = isCafe ? qrTotalScans : remindersSent;
    const varCompleted = isCafe ? 0 : recallsCompleted;
    const varGoogle = isCafe ? qrGoogleRoutes : googleReviews;
    const varCaught = isCafe ? qrManagerAlerts : complaintsCaught;

    const res = await dispatchTemplateMessage({
      clinic,
      patient: null,
      overrideToPhone: clinic.doctor_whatsapp,
      category: "weekly_digest",
      templateId: clinic.tpl_weekly_digest_id,
      variables: [
        clinic.doctor_name,
        clinic.name,
        String(varRemindersOrScans),
        String(varCompleted),
        String(varGoogle),
        String(varCaught),
      ],
      payloadPreview: `Weekly digest: ${remindersSent} reminders, ${recallsCompleted} completed, ${googleReviews} 4-5★, ${complaintsCaught} 1-3★ | Static QR: ${qrTotalScans} scans (${qrGoogleRoutes} 4-5★, ${qrManagerAlerts} alerts)`,
    });

    if (res.ok) sentCount += 1;
  });

  return NextResponse.json({
    ok: true,
    clinicsProcessed: activeClinics.length,
    sent: sentCount,
    batchSummary,
  });
}
