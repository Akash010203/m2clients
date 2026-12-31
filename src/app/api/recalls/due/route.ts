import { NextResponse } from "next/server";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { addDaysIso, todayIstIso } from "@/lib/templates/presets";
import { buildRecallWaLink } from "@/lib/whatsapp/wa-link";
import { usePreviewClientStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import type { Language, RecallStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

interface DueRecallItem {
  id: string;
  treatment_tag: string;
  treatment_label: string;
  visit_date: string;
  next_due_date: string;
  status: RecallStatus;
  reschedule_note: string | null;
  patient: {
    id: string;
    name: string;
    pet_name: string | null;
    phone: string;
    language: Language;
    whatsapp_opt_out: boolean;
  };
  manualWaUrl: string;
}

export async function GET() {
  try {
    const { clinic } = await requireClinicMember();
    const today = todayIstIso();
    const sevenDaysAhead = addDaysIso(today, 7);

    if (usePreviewClientStore()) {
      const store = getPreviewStore();
      const overdue: DueRecallItem[] = [];
      const dueToday: DueRecallItem[] = [];
      const upcoming7d: DueRecallItem[] = [];

      for (const row of store.visits) {
        if (
          row.clinic_id !== clinic.id ||
          !["pending", "confirmed", "reschedule_requested"].includes(
            row.status
          ) ||
          !row.next_due_date ||
          row.next_due_date > sevenDaysAhead
        ) {
          continue;
        }
        const patient = store.patients.find((p) => p.id === row.patient_id);
        if (!patient) continue;
        const item: DueRecallItem = {
          id: row.id,
          treatment_tag: row.treatment_tag,
          treatment_label: row.treatment_label,
          visit_date: row.visit_date,
          next_due_date: row.next_due_date,
          status: row.status,
          reschedule_note: row.reschedule_note,
          patient: {
            id: patient.id,
            name: patient.name,
            pet_name: patient.pet_name,
            phone: patient.phone,
            language: patient.language,
            whatsapp_opt_out: patient.whatsapp_opt_out,
          },
          manualWaUrl: buildRecallWaLink({
            phone: patient.phone,
            patientName: patient.name,
            petName: patient.pet_name,
            clinicName: clinic.name,
            treatmentLabel: row.treatment_label,
            nextDueDate: row.next_due_date,
            language: patient.language,
          }),
        };
        if (row.next_due_date < today) overdue.push(item);
        else if (row.next_due_date === today) dueToday.push(item);
        else upcoming7d.push(item);
      }

      return NextResponse.json({
        specialty: clinic.specialty,
        whatsappMode: clinic.whatsapp_mode,
        today: dueToday,
        overdue,
        todayDate: today,
        todayItems: dueToday,
        upcoming7d,
      });
    }

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from("visits_and_recalls")
      .select(
        `
        id,
        treatment_tag,
        treatment_label,
        visit_date,
        next_due_date,
        status,
        reschedule_note,
        patients!inner (
          id,
          name,
          pet_name,
          phone,
          language,
          whatsapp_opt_out
        )
      `
      )
      .eq("clinic_id", clinic.id)
      .in("status", ["pending", "confirmed", "reschedule_requested"])
      .not("next_due_date", "is", null)
      .lte("next_due_date", sevenDaysAhead)
      .order("next_due_date", { ascending: true })
      .limit(200);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const overdue: DueRecallItem[] = [];
    const dueToday: DueRecallItem[] = [];
    const upcoming7d: DueRecallItem[] = [];

    for (const row of data ?? []) {
      const patientRaw = Array.isArray(row.patients)
        ? row.patients[0]
        : row.patients;
      if (!patientRaw || !row.next_due_date) continue;

      const item: DueRecallItem = {
        id: row.id,
        treatment_tag: row.treatment_tag,
        treatment_label: row.treatment_label,
        visit_date: row.visit_date,
        next_due_date: row.next_due_date,
        status: row.status as RecallStatus,
        reschedule_note: row.reschedule_note,
        patient: {
          id: patientRaw.id,
          name: patientRaw.name,
          pet_name: patientRaw.pet_name,
          phone: patientRaw.phone,
          language: patientRaw.language as Language,
          whatsapp_opt_out: Boolean(patientRaw.whatsapp_opt_out),
        },
        manualWaUrl: buildRecallWaLink({
          phone: patientRaw.phone,
          patientName: patientRaw.name,
          petName: patientRaw.pet_name,
          clinicName: clinic.name,
          treatmentLabel: row.treatment_label,
          nextDueDate: row.next_due_date,
          language: patientRaw.language as Language,
        }),
      };

      if (row.next_due_date < today) {
        overdue.push(item);
      } else if (row.next_due_date === today) {
        dueToday.push(item);
      } else {
        upcoming7d.push(item);
      }
    }

    return NextResponse.json({
      specialty: clinic.specialty,
      whatsappMode: clinic.whatsapp_mode,
      today: dueToday,
      overdue,
      todayDate: today,
      todayItems: dueToday,
      upcoming7d,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
