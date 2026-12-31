import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { consentSubmitSchema } from "@/lib/validation";
import { generateConsentPdf } from "@/lib/pdf/consent-pdf";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

function firstNameOnly(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || "Patient";
}

function getClientIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || null;
  return req.headers.get("x-nf-client-connection-ip") || null;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Invalid consent link" }, { status: 404 });
  }

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    const visit = store.visits.find((v) => v.consent_token === token);
    if (!visit) {
      return NextResponse.json(
        { error: "Consent link not found or expired" },
        { status: 404 }
      );
    }
    const clinic = store.clinics.find((c) => c.id === visit.clinic_id);
    const patient = store.patients.find((p) => p.id === visit.patient_id);
    if (!clinic || !patient) {
      return NextResponse.json(
        { error: "Consent link not found or expired" },
        { status: 404 }
      );
    }
    const existing = store.consents.find((c) => c.visit_id === visit.id);
    return NextResponse.json({
      clinicName: clinic.name,
      clinicCity: clinic.city,
      clinicLogoUrl: clinic.logo_url,
      specialty: clinic.specialty,
      patientFirstName: firstNameOnly(patient.name),
      language: patient.language,
      procedureName: visit.treatment_label,
      alreadySigned: Boolean(existing),
      consentedAt: existing?.consented_at ?? null,
      receiptUrl: existing
        ? `/api/consents/${existing.id}/signed-url?download=1`
        : null,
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
        city,
        logo_url,
        specialty
      ),
      patients!inner (
        id,
        name,
        language
      )
    `
    )
    .eq("consent_token", token)
    .maybeSingle();

  if (error || !visit) {
    return NextResponse.json(
      { error: "Consent link not found or expired" },
      { status: 404 }
    );
  }

  const clinic = Array.isArray(visit.clinics) ? visit.clinics[0] : visit.clinics;
  const patient = Array.isArray(visit.patients)
    ? visit.patients[0]
    : visit.patients;

  const { data: existingConsent } = await admin
    .from("consents")
    .select("id, pdf_storage_path, consented_at")
    .eq("visit_id", visit.id)
    .maybeSingle();

  let receiptUrl: string | null = null;
  if (existingConsent?.pdf_storage_path) {
    const { data: signed } = await admin.storage
      .from("consent-pdfs")
      .createSignedUrl(existingConsent.pdf_storage_path, 120);
    receiptUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json({
    clinicName: clinic.name,
    clinicCity: clinic.city,
    clinicLogoUrl: clinic.logo_url,
    specialty: clinic.specialty,
    patientFirstName: firstNameOnly(patient.name),
    language: patient.language,
    procedureName: visit.treatment_label,
    alreadySigned: Boolean(existingConsent),
    consentedAt: existingConsent?.consented_at ?? null,
    receiptUrl,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Invalid consent link" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = consentSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check required consent box and draw your signature.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    const visit = store.visits.find((v) => v.consent_token === token);
    if (!visit) {
      return NextResponse.json(
        { error: "Consent link not found" },
        { status: 404 }
      );
    }
    const clinic = store.clinics.find((c) => c.id === visit.clinic_id);
    const patient = store.patients.find((p) => p.id === visit.patient_id);
    if (!clinic || !patient) {
      return NextResponse.json(
        { error: "Consent link not found" },
        { status: 404 }
      );
    }
    const existing = store.consents.find((c) => c.visit_id === visit.id);
    if (existing) {
      return NextResponse.json({
        ok: true,
        alreadySigned: true,
        receiptUrl: `/api/consents/${existing.id}/signed-url?download=1`,
      });
    }
    const consentId = crypto.randomUUID();
    const consentedAtIso = new Date().toISOString();
    const pdfBytes = await generateConsentPdf({
      consentId,
      clinicName: clinic.name,
      clinicCity: clinic.city,
      patientName: patient.name,
      patientPhone: patient.phone,
      procedureName: visit.treatment_label,
      method: "web_signature",
      noticeVersion: "dpdp-v1-hi-en",
      agreedTreatment: parsed.data.agreedTreatment,
      agreedReminders: true,
      agreedPhotos: parsed.data.agreedPhotos,
      consentedAtIso,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") ?? null,
      signatureDataUrl: parsed.data.signatureDataUrl,
    });
    store.consentPdfs[consentId] = pdfBytes;
    store.consents.unshift({
      id: consentId,
      clinic_id: visit.clinic_id,
      patient_id: visit.patient_id,
      visit_id: visit.id,
      method: "web_signature",
      procedure_name: visit.treatment_label,
      notice_version: "dpdp-v1-hi-en",
      agreed_treatment: parsed.data.agreedTreatment,
      agreed_reminders: true,
      agreed_photos: parsed.data.agreedPhotos,
      pdf_storage_path: `${visit.clinic_id}/${consentId}.pdf`,
      ip_address: getClientIp(req),
      user_agent: req.headers.get("user-agent") ?? null,
      consented_at: consentedAtIso,
      withdrawn_at: null,
    });
    return NextResponse.json(
      {
        ok: true,
        consentId,
        receiptUrl: `/api/consents/${consentId}/signed-url?download=1`,
      },
      { status: 201 }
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
      clinics!inner (
        id,
        name,
        city
      ),
      patients!inner (
        id,
        name,
        phone
      )
    `
    )
    .eq("consent_token", token)
    .maybeSingle();

  if (error || !visit) {
    return NextResponse.json(
      { error: "Consent link not found" },
      { status: 404 }
    );
  }

  const clinic = Array.isArray(visit.clinics) ? visit.clinics[0] : visit.clinics;
  const patient = Array.isArray(visit.patients)
    ? visit.patients[0]
    : visit.patients;

  // Idempotent guard if already signed
  const { data: existing } = await admin
    .from("consents")
    .select("id, pdf_storage_path")
    .eq("visit_id", visit.id)
    .maybeSingle();

  if (existing?.pdf_storage_path) {
    const { data: signed } = await admin.storage
      .from("consent-pdfs")
      .createSignedUrl(existing.pdf_storage_path, 120);
    return NextResponse.json({
      ok: true,
      alreadySigned: true,
      receiptUrl: signed?.signedUrl ?? null,
    });
  }

  const consentId = crypto.randomUUID();
  const consentedAtIso = new Date().toISOString();
  const ipAddress = getClientIp(req);
  const userAgent = req.headers.get("user-agent") ?? null;
  const storagePath = `${visit.clinic_id}/${consentId}.pdf`;

  const pdfBytes = await generateConsentPdf({
    consentId,
    clinicName: clinic.name,
    clinicCity: clinic.city,
    patientName: patient.name,
    patientPhone: patient.phone,
    procedureName: visit.treatment_label,
    method: "web_signature",
    noticeVersion: "dpdp-v1-hi-en",
    agreedTreatment: parsed.data.agreedTreatment,
    agreedReminders: true,
    agreedPhotos: parsed.data.agreedPhotos,
    consentedAtIso,
    ipAddress,
    userAgent,
    signatureDataUrl: parsed.data.signatureDataUrl,
  });

  const { error: uploadErr } = await admin.storage
    .from("consent-pdfs")
    .upload(storagePath, pdfBytes, {
      contentType: "application/pdf",
      upsert: true,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Failed to store consent PDF: ${uploadErr.message}` },
      { status: 500 }
    );
  }

  const { error: insertErr } = await admin.from("consents").insert({
    id: consentId,
    clinic_id: visit.clinic_id,
    patient_id: visit.patient_id,
    visit_id: visit.id,
    method: "web_signature",
    procedure_name: visit.treatment_label,
    notice_version: "dpdp-v1-hi-en",
    agreed_treatment: parsed.data.agreedTreatment,
    agreed_reminders: true,
    agreed_photos: parsed.data.agreedPhotos,
    pdf_storage_path: storagePath,
    ip_address: ipAddress,
    user_agent: userAgent,
    consented_at: consentedAtIso,
  });

  if (insertErr) {
    await admin.storage.from("consent-pdfs").remove([storagePath]);
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  const { data: signed } = await admin.storage
    .from("consent-pdfs")
    .createSignedUrl(storagePath, 120);

  return NextResponse.json(
    {
      ok: true,
      consentId,
      receiptUrl: signed?.signedUrl ?? null,
    },
    { status: 201 }
  );
}
