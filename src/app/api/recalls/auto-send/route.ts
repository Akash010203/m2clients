import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  dispatchTemplateMessage,
  runInBatches,
} from "@/lib/whatsapp/dispatcher";
import { formatDateIndian } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

const recallAutoSendSchema = z.object({
  recallIds: z.array(z.string().uuid()).min(1).max(100),
});

/**
 * Allows reception to trigger immediate automatic Fast2SMS WhatsApp recall sends
 * for selected due recalls (respecting opt-out and monthly_msg_cap).
 */
export async function POST(req: Request) {
  try {
    const { clinic } = await requireClinicMember();
    const body = await req.json().catch(() => null);
    const parsed = recallAutoSendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide valid recallIds", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (clinic.whatsapp_mode !== "fast2sms" || !clinic.tpl_recall_id) {
      return NextResponse.json(
        {
          error:
            "Switch clinic to Fast2SMS mode with a Recall Template ID in Admin to use Automatic Send.",
        },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: rows, error } = await supabase
      .from("visits_and_recalls")
      .select(
        `
        id,
        treatment_label,
        next_due_date,
        patients!inner (
          id,
          name,
          pet_name,
          phone,
          whatsapp_opt_out
        )
      `
      )
      .eq("clinic_id", clinic.id)
      .in("status", ["pending", "confirmed", "reschedule_requested"])
      .eq("patients.whatsapp_opt_out", false)
      .in("id", parsed.data.recallIds);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let sent = 0;
    await runInBatches(rows ?? [], 10, async (row) => {
      const patient = Array.isArray(row.patients)
        ? row.patients[0]
        : row.patients;
      if (!patient) return;

      const displayName = patient.pet_name
        ? `${patient.name} (${patient.pet_name})`
        : patient.name;

      const res = await dispatchTemplateMessage({
        clinic,
        patient,
        category: "utility_recall",
        templateId: clinic.tpl_recall_id,
        variables: [
          displayName,
          clinic.name,
          row.treatment_label,
          formatDateIndian(row.next_due_date),
        ],
        payloadPreview: `Reception Auto-Send: ${row.treatment_label}`,
      });

      if (res.ok) sent += 1;
    });

    return NextResponse.json({
      ok: true,
      requested: parsed.data.recallIds.length,
      sent,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
