import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { indianPhoneSchema } from "@/lib/validation";
import {
  dispatchTemplateMessage,
  runInBatches,
} from "@/lib/whatsapp/dispatcher";
import { todayIstIso, formatDateIndian } from "@/lib/templates/presets";
import type { PatientRow } from "@/lib/types";

export const dynamic = "force-dynamic";

const autoSendBatchSchema = z.object({
  contacts: z
    .array(
      z.object({
        phone: indianPhoneSchema,
        name: z.string().trim().min(1).max(100),
        treatmentLabel: z.string().trim().min(1).max(120).default("Follow-up Recall"),
        language: z.enum(["en", "hi"]).default("en"),
      })
    )
    .min(1)
    .max(200),
});

/**
 * Upserts extracted Excel/PDF contacts and automatically dispatches WhatsApp recall templates
 * in 10x parallel batches (respecting opt-out & clinic monthly_msg_cap).
 */
export async function POST(req: Request) {
  try {
    const { userId, clinic } = await requireClinicMember();
    const body = await req.json().catch(() => null);
    const parsed = autoSendBatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid contacts list", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (clinic.whatsapp_mode !== "fast2sms" || !clinic.tpl_recall_id) {
      return NextResponse.json(
        {
          error:
            "Automatic WhatsApp sending requires Fast2SMS mode and an approved Recall Template ID in Admin.",
        },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: upserted, error: upsertErr } = await supabase
      .from("patients")
      .upsert(
        parsed.data.contacts.map((c) => ({
          clinic_id: clinic.id,
          phone: c.phone,
          name: c.name,
          language: c.language,
        })),
        { onConflict: "clinic_id,phone" }
      )
      .select("id, phone, name, whatsapp_opt_out");

    if (upsertErr || !upserted) {
      return NextResponse.json(
        { error: upsertErr?.message ?? "Failed to upsert patients" },
        { status: 500 }
      );
    }

    const byPhone = new Map(
      (upserted as Pick<PatientRow, "id" | "phone" | "name" | "whatsapp_opt_out">[]).map(
        (p) => [p.phone, p]
      )
    );

    const todayIso = todayIstIso();
    const todayLabel = formatDateIndian(todayIso);

    // Create linked visits_and_recalls rows (avoiding duplicates for same patient + label today)
    // so patient replies ("Confirm"/"Reschedule") attach cleanly to a recall record.
    const { data: existingToday } = await supabase
      .from("visits_and_recalls")
      .select("patient_id, treatment_label")
      .eq("clinic_id", clinic.id)
      .eq("visit_date", todayIso)
      .in("status", ["pending", "confirmed", "reschedule_requested"]);

    const existingKeys = new Set(
      (existingToday ?? []).map(
        (r) => `${r.patient_id}:${String(r.treatment_label).toLowerCase()}`
      )
    );

    const recallInserts = parsed.data.contacts
      .map((item) => {
        const patient = byPhone.get(item.phone);
        if (!patient) return null;
        const key = `${patient.id}:${item.treatmentLabel.toLowerCase()}`;
        if (existingKeys.has(key)) return null;
        existingKeys.add(key);
        return {
          clinic_id: clinic.id,
          patient_id: patient.id,
          treatment_tag: "CUSTOM",
          treatment_label: item.treatmentLabel,
          visit_date: todayIso,
          next_due_date: todayIso,
          status: "pending",
          feedback_token: crypto.randomBytes(24).toString("hex"),
          feedback_due_at: null,
          consent_required: false,
          created_by_clerk_user_id: userId,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (recallInserts.length > 0) {
      await supabase.from("visits_and_recalls").insert(recallInserts);
    }

    let sent = 0;
    let blocked = 0;

    const batchSummary = await runInBatches(
      parsed.data.contacts,
      10,
      async (item) => {
        const patient = byPhone.get(item.phone);
        if (!patient) return;

        const res = await dispatchTemplateMessage({
          clinic,
          patient,
          category: "utility_recall",
          templateId: clinic.tpl_recall_id,
          variables: [
            item.name,
            clinic.name,
            item.treatmentLabel,
            todayLabel,
          ],
          payloadPreview: `Bulk auto-send: ${item.treatmentLabel}`,
        });

        if (res.ok) sent += 1;
        else if (
          res.status === "blocked_optout" ||
          res.status === "blocked_quota"
        ) {
          blocked += 1;
        }
      }
    );

    return NextResponse.json({
      ok: true,
      total: parsed.data.contacts.length,
      sent,
      blocked,
      batchSummary,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
