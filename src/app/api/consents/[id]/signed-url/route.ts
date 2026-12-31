import { NextResponse } from "next/server";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/validation";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import { generateConsentPdf } from "@/lib/pdf/consent-pdf";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { clinic } = await requireClinicMember();
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid consent ID" }, { status: 400 });
    }

    if (usePreviewDataStore()) {
      const store = getPreviewStore();
      const consent = store.consents.find(
        (c) => c.id === id && c.clinic_id === clinic.id
      );
      if (!consent) {
        return NextResponse.json(
          { error: "Consent PDF not found" },
          { status: 404 }
        );
      }

      const url = new URL(req.url);
      if (url.searchParams.get("download") === "1") {
        let bytes = store.consentPdfs[consent.id];
        if (!bytes) {
          const patient = store.patients.find(
            (p) => p.id === consent.patient_id
          );
          bytes = await generateConsentPdf({
            consentId: consent.id,
            clinicName: clinic.name,
            clinicCity: clinic.city,
            patientName: patient?.name ?? "Patient",
            patientPhone: patient?.phone ?? "9826012345",
            procedureName: consent.procedure_name,
            method: consent.method,
            noticeVersion: consent.notice_version,
            agreedTreatment: consent.agreed_treatment,
            agreedReminders: consent.agreed_reminders,
            agreedPhotos: consent.agreed_photos,
            consentedAtIso: consent.consented_at,
            ipAddress: consent.ip_address,
            userAgent: consent.user_agent,
          });
          store.consentPdfs[consent.id] = bytes;
        }
        return new NextResponse(Buffer.from(bytes), {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `inline; filename="consent-${consent.id}.pdf"`,
          },
        });
      }

      return NextResponse.json({
        url: `/api/consents/${consent.id}/signed-url?download=1`,
      });
    }

    // Verify ownership strictly within the clinic via RLS client
    const supabase = await createServerSupabaseClient();
    const { data: consent, error } = await supabase
      .from("consents")
      .select("id, clinic_id, pdf_storage_path")
      .eq("id", id)
      .eq("clinic_id", clinic.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!consent || !consent.pdf_storage_path) {
      return NextResponse.json(
        { error: "Consent PDF not found" },
        { status: 404 }
      );
    }

    // Generate 120s signed download URL directly from private Supabase Storage (0 Netlify bandwidth)
    const admin = getSupabaseAdmin();
    const { data: signed, error: signErr } = await admin.storage
      .from("consent-pdfs")
      .createSignedUrl(consent.pdf_storage_path, 120);

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        { error: signErr?.message ?? "Failed to create signed URL" },
        { status: 500 }
      );
    }

    return NextResponse.json({ url: signed.signedUrl });
  } catch (err) {
    return handleApiError(err);
  }
}
