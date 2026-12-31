import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { feedbackSubmitSchema } from "@/lib/validation";
import { sendDoctorAlert } from "@/lib/whatsapp/dispatcher";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json(
      { error: "Invalid feedback link" },
      { status: 404 }
    );
  }

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    const visit = store.visits.find((v) => v.feedback_token === token);
    if (!visit) {
      return NextResponse.json(
        { error: "Feedback link not found" },
        { status: 404 }
      );
    }
    const clinic = store.clinics.find((c) => c.id === visit.clinic_id);
    const patient = store.patients.find((p) => p.id === visit.patient_id);
    if (!clinic || !patient) {
      return NextResponse.json(
        { error: "Feedback link not found" },
        { status: 404 }
      );
    }
    const existing = store.feedback.find((f) => f.visit_id === visit.id);
    return NextResponse.json({
      clinicName: clinic.name,
      clinicLogoUrl: clinic.logo_url,
      patientName: patient.name.split(/\s+/)[0] || "Patient",
      language: patient.language,
      treatmentLabel: visit.treatment_label,
      alreadySubmitted: Boolean(existing),
      existingRating: existing?.rating ?? null,
      googleReviewUrl:
        existing && existing.rating <= 3 ? null : clinic.google_review_url,
    });
  }

  const admin = getSupabaseAdmin();
  const { data: visit, error } = await admin
    .from("visits_and_recalls")
    .select(
      `
      id,
      clinic_id,
      patient_id,
      treatment_label,
      clinics!inner (
        id,
        name,
        logo_url,
        google_review_url
      ),
      patients!inner (
        id,
        name,
        language
      )
    `
    )
    .eq("feedback_token", token)
    .maybeSingle();

  if (error || !visit) {
    return NextResponse.json(
      { error: "Feedback link not found" },
      { status: 404 }
    );
  }

  const clinic = Array.isArray(visit.clinics) ? visit.clinics[0] : visit.clinics;
  const patient = Array.isArray(visit.patients)
    ? visit.patients[0]
    : visit.patients;

  const { data: existing } = await admin
    .from("feedback")
    .select("rating, routed_to_google")
    .eq("visit_id", visit.id)
    .maybeSingle();

  return NextResponse.json({
    clinicName: clinic.name,
    clinicLogoUrl: clinic.logo_url,
    patientName: patient.name.split(/\s+/)[0] || "Patient",
    language: patient.language,
    treatmentLabel: visit.treatment_label,
    alreadySubmitted: Boolean(existing),
    existingRating: existing?.rating ?? null,
    // Never expose google_review_url on GET if an existing low rating was already submitted
    googleReviewUrl:
      existing && existing.rating <= 3 ? null : clinic.google_review_url,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json(
      { error: "Invalid feedback link" },
      { status: 404 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = feedbackSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid rating", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { rating, comment } = parsed.data;

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    const visit = store.visits.find((v) => v.feedback_token === token);
    if (!visit) {
      return NextResponse.json(
        { error: "Feedback link not found" },
        { status: 404 }
      );
    }
    const clinic = store.clinics.find((c) => c.id === visit.clinic_id);
    if (!clinic) {
      return NextResponse.json(
        { error: "Feedback link not found" },
        { status: 404 }
      );
    }
    const existing = store.feedback.find((f) => f.visit_id === visit.id);
    if (existing) {
      return NextResponse.json({
        alreadySubmitted: true,
        routedToGoogle: existing.routed_to_google,
        googleReviewUrl: existing.routed_to_google
          ? clinic.google_review_url
          : null,
        doctorAlerted: Boolean(existing.doctor_alerted_at),
      });
    }
    const routedToGoogle = rating >= 4;
    store.feedback.unshift({
      id: crypto.randomUUID(),
      clinic_id: visit.clinic_id,
      visit_id: visit.id,
      patient_id: visit.patient_id,
      rating,
      comment: comment || null,
      routed_to_google: routedToGoogle,
      doctor_alerted_at: routedToGoogle ? null : new Date().toISOString(),
      created_at: new Date().toISOString(),
    });
    return NextResponse.json(
      routedToGoogle
        ? { routedToGoogle: true, googleReviewUrl: clinic.google_review_url }
        : { routedToGoogle: false, doctorAlerted: true }
    );
  }

  const admin = getSupabaseAdmin();

  const { data: visit, error } = await admin
    .from("visits_and_recalls")
    .select(
      `
      id,
      clinic_id,
      patient_id,
      treatment_label,
      clinics!inner (*),
      patients!inner (
        id,
        name,
        phone
      )
    `
    )
    .eq("feedback_token", token)
    .maybeSingle();

  if (error || !visit) {
    return NextResponse.json(
      { error: "Feedback link not found" },
      { status: 404 }
    );
  }

  const clinic = (
    Array.isArray(visit.clinics) ? visit.clinics[0] : visit.clinics
  ) as ClinicRow;
  const patient = Array.isArray(visit.patients)
    ? visit.patients[0]
    : visit.patients;

  // Idempotent guard: prevent overwriting an existing rating or re-spamming doctor alerts
  const { data: existingFeedback } = await admin
    .from("feedback")
    .select("id, rating, routed_to_google, doctor_alerted_at")
    .eq("visit_id", visit.id)
    .maybeSingle();

  if (existingFeedback) {
    return NextResponse.json({
      alreadySubmitted: true,
      routedToGoogle: Boolean(existingFeedback.routed_to_google),
      googleReviewUrl: existingFeedback.routed_to_google
        ? clinic.google_review_url ?? null
        : null,
      doctorAlerted: Boolean(existingFeedback.doctor_alerted_at),
    });
  }

  const routedToGoogle = rating >= 4;

  const { data: saved, error: insertErr } = await admin
    .from("feedback")
    .insert({
      clinic_id: visit.clinic_id,
      visit_id: visit.id,
      patient_id: visit.patient_id,
      rating,
      comment: comment || null,
      routed_to_google: routedToGoogle,
    })
    .select("id")
    .single();

  if (insertErr || !saved) {
    return NextResponse.json(
      { error: insertErr?.message ?? "Could not save feedback" },
      { status: 500 }
    );
  }

  if (routedToGoogle) {
    return NextResponse.json({
      routedToGoogle: true,
      googleReviewUrl: clinic.google_review_url ?? null,
    });
  }

  // 1-3★: NEVER expose Google Review link; immediately alert clinic.doctor_whatsapp
  let doctorAlerted = false;
  const reason = `Low feedback (${rating}/5★) for ${visit.treatment_label}${
    comment ? `: "${comment.slice(0, 120)}"` : ""
  }`;

  if (clinic.whatsapp_mode === "fast2sms") {
    const alertRes = await sendDoctorAlert({
      clinic,
      patientId: patient.id,
      patientName: patient.name,
      patientPhone: patient.phone,
      reason,
    });
    doctorAlerted = alertRes.ok;
  }

  if (doctorAlerted) {
    await admin
      .from("feedback")
      .update({ doctor_alerted_at: new Date().toISOString() })
      .eq("id", saved.id);
  }

  return NextResponse.json({
    routedToGoogle: false,
    doctorAlerted,
  });
}
