import { NextResponse } from "next/server";
import { verifyBearerSecret } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  addDaysIso,
  diffDaysIso,
  formatDateIndian,
  todayIstIso,
} from "@/lib/templates/presets";
import {
  dispatchTemplateMessage,
  runInBatches,
} from "@/lib/whatsapp/dispatcher";
import type { ClinicRow, PatientRow } from "@/lib/types";

export const dynamic = "force-dynamic";

type MilestoneColumn =
  | "reminded_7d_at"
  | "reminded_2d_at"
  | "reminded_0d_at"
  | "reminded_overdue_at";

interface RecallTask {
  visitId: string;
  clinic: ClinicRow;
  patient: Pick<PatientRow, "id" | "name" | "pet_name" | "phone" | "whatsapp_opt_out">;
  treatmentLabel: string;
  nextDueDate: string;
  milestoneColumn: MilestoneColumn;
}

export async function POST(req: Request) {
  if (!verifyBearerSecret(req, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  const today = todayIstIso();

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
    return NextResponse.json({ ok: true, today, processed: 0, sent: 0 });
  }

  const milestoneDates = [
    addDaysIso(today, 7),
    addDaysIso(today, 2),
    today,
    addDaysIso(today, -3),
  ];

  const { data: visits, error: visitsErr } = await admin
    .from("visits_and_recalls")
    .select(
      `
      id,
      clinic_id,
      visit_date,
      next_due_date,
      treatment_label,
      reminded_7d_at,
      reminded_2d_at,
      reminded_0d_at,
      reminded_overdue_at,
      patients!inner (
        id,
        name,
        pet_name,
        phone,
        whatsapp_opt_out
      )
    `
    )
    .in("clinic_id", clinicIds)
    .in("status", ["pending", "confirmed", "reschedule_requested"])
    .eq("patients.whatsapp_opt_out", false)
    .in("next_due_date", milestoneDates)
    .limit(2000);

  if (visitsErr) {
    return NextResponse.json({ error: visitsErr.message }, { status: 500 });
  }

  const tasks: RecallTask[] = [];

  for (const row of visits ?? []) {
    const clinic = clinicMap.get(row.clinic_id);
    if (!clinic || !clinic.tpl_recall_id || !row.next_due_date) continue;

    const patient = Array.isArray(row.patients)
      ? row.patients[0]
      : row.patients;
    if (!patient || patient.whatsapp_opt_out) continue;

    const daysUntilDue = diffDaysIso(row.next_due_date, today);
    const initialGap = diffDaysIso(row.next_due_date, row.visit_date);

    let milestoneColumn: MilestoneColumn | null = null;
    if (daysUntilDue === 7 && initialGap >= 14 && !row.reminded_7d_at) {
      milestoneColumn = "reminded_7d_at";
    } else if (daysUntilDue === 2 && !row.reminded_2d_at) {
      milestoneColumn = "reminded_2d_at";
    } else if (daysUntilDue === 0 && !row.reminded_0d_at) {
      milestoneColumn = "reminded_0d_at";
    } else if (daysUntilDue === -3 && !row.reminded_overdue_at) {
      milestoneColumn = "reminded_overdue_at";
    }

    if (milestoneColumn) {
      tasks.push({
        visitId: row.id,
        clinic,
        patient,
        treatmentLabel: row.treatment_label,
        nextDueDate: row.next_due_date,
        milestoneColumn,
      });
    }
  }

  let sentCount = 0;
  const batchSummary = await runInBatches(tasks, 10, async (task) => {
    const displayName = task.patient.pet_name
      ? `${task.patient.name} (${task.patient.pet_name})`
      : task.patient.name;

    const res = await dispatchTemplateMessage({
      clinic: task.clinic,
      patient: task.patient,
      category: "utility_recall",
      templateId: task.clinic.tpl_recall_id,
      variables: [
        displayName,
        task.clinic.name,
        task.treatmentLabel,
        formatDateIndian(task.nextDueDate),
      ],
      payloadPreview: `Recall (${task.milestoneColumn}): ${task.treatmentLabel}`,
    });

    if (res.ok) {
      sentCount += 1;
      const { error: markErr } = await admin
        .from("visits_and_recalls")
        .update({ [task.milestoneColumn]: new Date().toISOString() })
        .eq("id", task.visitId)
        .is(task.milestoneColumn, null);
      if (markErr) {
        console.error(
          `[cron-recalls] failed to mark ${task.milestoneColumn} for ${task.visitId}:`,
          markErr.message
        );
      }
    }
  });

  return NextResponse.json({
    ok: true,
    today,
    queued: tasks.length,
    sent: sentCount,
    batchSummary,
  });
}
