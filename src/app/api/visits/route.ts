import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createVisitSchema } from "@/lib/validation";
import { todayIstIso } from "@/lib/templates/presets";
import { buildConsentWaLink, buildFeedbackWaLink } from "@/lib/whatsapp/wa-link";
import { usePreviewClientStore } from "@/lib/preview";
import { previewCreateVisit, previewUpsertPatient } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { userId, clinic } = await requireClinicMember();
    const body = await req.json();
    const parsed = createVisitSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const visitDate = input.visitDate ?? todayIstIso();
    const feedbackToken = input.sendFeedback
      ? crypto.randomBytes(24).toString("hex")
      : null;
    const feedbackDueAt = input.sendFeedback
      ? new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
      : null;
    const consentToken = input.consentRequired
      ? crypto.randomBytes(24).toString("hex")
      : null;

    const reqOrigin = new URL(req.url).origin;
    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.URL ||
      reqOrigin ||
      "http://localhost:3000"
    ).replace(/\/$/, "");

    if (usePreviewClientStore()) {
      const patient = previewUpsertPatient({
        clinicId: clinic.id,
        phone: input.phone,
        name: input.name,
        petName: clinic.specialty === "vet" ? input.petName || null : null,
        language: input.language,
      });
      const visit = previewCreateVisit({
        clinicId: clinic.id,
        patientId: patient.id,
        treatmentTag: input.treatmentTag,
        treatmentLabel: input.treatmentLabel,
        visitDate,
        nextDueDate: input.nextDueDate || null,
        feedbackToken,
        feedbackDueAt,
        consentRequired: input.consentRequired,
        consentToken,
        createdBy: userId,
      });

      const consentUrl = consentToken ? `${appUrl}/c/${consentToken}` : null;
      const feedbackUrl = feedbackToken ? `${appUrl}/f/${feedbackToken}` : null;

      return NextResponse.json(
        {
          visit,
          patient,
          consentUrl,
          feedbackUrl,
          manualConsentWaUrl: consentUrl
            ? buildConsentWaLink({
                phone: patient.phone,
                patientName: patient.name,
                clinicName: clinic.name,
                treatmentLabel: input.treatmentLabel,
                consentUrl,
                language: patient.language,
              })
            : null,
          manualFeedbackWaUrl: feedbackUrl
            ? buildFeedbackWaLink({
                phone: patient.phone,
                patientName: patient.name,
                clinicName: clinic.name,
                feedbackUrl,
                language: patient.language,
              })
            : null,
          consentDispatchStatus: null,
        },
        { status: 201 }
      );
    }

    const supabase = await createServerSupabaseClient();

    // 1. Upsert patient scoped to clinic_id + normalized 10-digit phone
    const { data: patient, error: patientErr } = await supabase
      .from("patients")
      .upsert(
        {
          clinic_id: clinic.id,
          phone: input.phone,
          name: input.name,
          pet_name: clinic.specialty === "vet" ? input.petName || null : null,
          language: input.language,
        },
        { onConflict: "clinic_id,phone" }
      )
      .select("*")
      .single();

    if (patientErr || !patient) {
      return NextResponse.json(
        { error: patientErr?.message ?? "Failed to save patient" },
        { status: 500 }
      );
    }

    const { data: visit, error: visitErr } = await supabase
      .from("visits_and_recalls")
      .insert({
        clinic_id: clinic.id,
        patient_id: patient.id,
        treatment_tag: input.treatmentTag,
        treatment_label: input.treatmentLabel,
        visit_date: visitDate,
        next_due_date: input.nextDueDate || null,
        status: "pending",
        feedback_token: feedbackToken,
        feedback_due_at: feedbackDueAt,
        consent_required: input.consentRequired,
        consent_token: consentToken,
        created_by_clerk_user_id: userId,
      })
      .select("*")
      .single();

    if (visitErr || !visit) {
      return NextResponse.json(
        { error: visitErr?.message ?? "Failed to save visit" },
        { status: 500 }
      );
    }

    const consentUrl = consentToken ? `${appUrl}/c/${consentToken}` : null;
    const feedbackUrl = feedbackToken ? `${appUrl}/f/${feedbackToken}` : null;

    const manualConsentWaUrl = consentUrl
      ? buildConsentWaLink({
          phone: patient.phone,
          patientName: patient.name,
          clinicName: clinic.name,
          treatmentLabel: input.treatmentLabel,
          consentUrl,
          language: patient.language,
        })
      : null;

    const manualFeedbackWaUrl = feedbackUrl
      ? buildFeedbackWaLink({
          phone: patient.phone,
          patientName: patient.name,
          clinicName: clinic.name,
          feedbackUrl,
          language: patient.language,
        })
      : null;

    // 3. If clinic is in automated fast2sms mode and consent is required, dispatch consent template
    let consentDispatchStatus: string | null = null;
    if (
      input.consentRequired &&
      consentUrl &&
      clinic.whatsapp_mode === "fast2sms" &&
      clinic.tpl_consent_id
    ) {
      try {
        const { dispatchTemplateMessage } = await import(
          "@/lib/whatsapp/dispatcher"
        );
        const dispatchRes = await dispatchTemplateMessage({
          clinic,
          patient,
          category: "utility_consent",
          templateId: clinic.tpl_consent_id,
          variables: [patient.name, input.treatmentLabel, consentUrl],
          payloadPreview: `Consent link for ${input.treatmentLabel}`,
        });
        consentDispatchStatus = dispatchRes.status;
      } catch (dispatchErr) {
        console.error("[Consent dispatch warning]", dispatchErr);
        consentDispatchStatus = "failed";
      }
    }

    return NextResponse.json(
      {
        visit,
        patient,
        consentUrl,
        feedbackUrl,
        manualConsentWaUrl,
        manualFeedbackWaUrl,
        consentDispatchStatus,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
