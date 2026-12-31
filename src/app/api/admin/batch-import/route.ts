import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { batchImportSchema } from "@/lib/validation";
import { todayIstIso } from "@/lib/templates/presets";
import { usePreviewDataStore } from "@/lib/preview";
import {
  getPreviewStore,
  previewCreateVisit,
  previewUpsertPatient,
} from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { userId } = await requireSuperAdmin();
    const body = await req.json().catch(() => null);
    const parsed = batchImportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid batch rows — fix invalid phone numbers first", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { clinicId, rows } = parsed.data;

    if (usePreviewDataStore()) {
      const store = getPreviewStore();
      const clinic = store.clinics.find((c) => c.id === clinicId);
      if (!clinic) {
        return NextResponse.json(
          { error: "Clinic not found" },
          { status: 404 }
        );
      }
      const uniquePhones = new Set<string>();
      const today = todayIstIso();
      for (const r of rows) {
        uniquePhones.add(r.phone);
        const patient = previewUpsertPatient({
          clinicId,
          phone: r.phone,
          name: r.name,
          petName: clinic.specialty === "vet" ? r.petName || null : null,
          language: r.language,
        });
        previewCreateVisit({
          clinicId,
          patientId: patient.id,
          treatmentTag: r.treatmentTag,
          treatmentLabel: r.treatmentLabel,
          visitDate: r.visitDate || today,
          nextDueDate: r.nextDueDate || null,
          feedbackToken: crypto.randomBytes(24).toString("hex"),
          feedbackDueAt: null,
          consentRequired: false,
          consentToken: null,
          createdBy: userId,
        });
      }
      return NextResponse.json(
        {
          ok: true,
          patientsUpserted: uniquePhones.size,
          visitsInserted: rows.length,
        },
        { status: 201 }
      );
    }

    const admin = getSupabaseAdmin();

    const { data: clinic } = await admin
      .from("clinics")
      .select("id, specialty")
      .eq("id", clinicId)
      .maybeSingle();

    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
    }

    // Deduplicate patients by phone for bulk upsert
    const uniquePatientsMap = new Map<
      string,
      {
        clinic_id: string;
        phone: string;
        name: string;
        pet_name: string | null;
        language: "hi" | "en";
      }
    >();

    for (const r of rows) {
      uniquePatientsMap.set(r.phone, {
        clinic_id: clinicId,
        phone: r.phone,
        name: r.name,
        pet_name: clinic.specialty === "vet" ? r.petName || null : null,
        language: r.language,
      });
    }

    const { data: upsertedPatients, error: patErr } = await admin
      .from("patients")
      .upsert(Array.from(uniquePatientsMap.values()), {
        onConflict: "clinic_id,phone",
      })
      .select("id, phone");

    if (patErr || !upsertedPatients) {
      return NextResponse.json(
        { error: patErr?.message ?? "Failed to upsert patients" },
        { status: 500 }
      );
    }

    const phoneToPatientId = new Map(
      upsertedPatients.map((p) => [p.phone, p.id])
    );

    const today = todayIstIso();
    const visitRows = rows
      .map((r) => {
        const patientId = phoneToPatientId.get(r.phone);
        if (!patientId) return null;
        return {
          clinic_id: clinicId,
          patient_id: patientId,
          treatment_tag: r.treatmentTag,
          treatment_label: r.treatmentLabel,
          visit_date: r.visitDate || today,
          next_due_date: r.nextDueDate || null,
          status: "pending",
          feedback_token: crypto.randomBytes(24).toString("hex"),
          feedback_due_at: null, // Historical register imports do not fire immediate 2-hr feedback blasts
          consent_required: false,
          created_by_clerk_user_id: userId,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const { error: visitErr } = await admin
      .from("visits_and_recalls")
      .insert(visitRows);

    if (visitErr) {
      return NextResponse.json({ error: visitErr.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        ok: true,
        patientsUpserted: upsertedPatients.length,
        visitsInserted: visitRows.length,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
