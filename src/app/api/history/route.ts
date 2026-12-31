import { NextResponse } from "next/server";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { usePreviewClientStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { clinic } = await requireClinicMember();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();

    if (usePreviewClientStore()) {
      const store = getPreviewStore();
      const lower = q.toLowerCase();
      const matched = store.patients
        .filter((p) => {
          if (p.clinic_id !== clinic.id) return false;
          if (!lower) return true;
          return (
            p.name.toLowerCase().includes(lower) ||
            p.phone.includes(lower) ||
            (p.pet_name ?? "").toLowerCase().includes(lower)
          );
        })
        .map((p) => ({
          id: p.id,
          name: p.name,
          pet_name: p.pet_name,
          phone: p.phone,
          language: p.language,
          whatsapp_opt_out: p.whatsapp_opt_out,
          created_at: p.created_at,
          visits_and_recalls: store.visits
            .filter((v) => v.patient_id === p.id)
            .map((v) => ({
              id: v.id,
              treatment_label: v.treatment_label,
              visit_date: v.visit_date,
              next_due_date: v.next_due_date,
              status: v.status,
              consent_required: v.consent_required,
              consent_token: v.consent_token,
              created_at: v.created_at,
            })),
          consents: store.consents
            .filter((c) => c.patient_id === p.id)
            .map((c) => ({
              id: c.id,
              method: c.method,
              procedure_name: c.procedure_name,
              agreed_photos: c.agreed_photos,
              pdf_storage_path: c.pdf_storage_path,
              consented_at: c.consented_at,
            })),
          feedback: store.feedback
            .filter((f) => f.patient_id === p.id)
            .map((f) => ({
              id: f.id,
              rating: f.rating,
              comment: f.comment,
              routed_to_google: f.routed_to_google,
              created_at: f.created_at,
            })),
        }));

      return NextResponse.json({
        specialty: clinic.specialty,
        patients: matched,
      });
    }

    const supabase = await createServerSupabaseClient();

    let patientQuery = supabase
      .from("patients")
      .select(
        `
        id,
        name,
        pet_name,
        phone,
        language,
        whatsapp_opt_out,
        created_at,
        visits_and_recalls (
          id,
          treatment_label,
          visit_date,
          next_due_date,
          status,
          consent_required,
          consent_token,
          created_at
        ),
        consents (
          id,
          method,
          procedure_name,
          agreed_photos,
          pdf_storage_path,
          consented_at
        ),
        feedback (
          id,
          rating,
          comment,
          routed_to_google,
          created_at
        )
      `
      )
      .eq("clinic_id", clinic.id)
      .order("created_at", { ascending: false })
      .order("created_at", {
        referencedTable: "visits_and_recalls",
        ascending: false,
      })
      .order("consented_at", {
        referencedTable: "consents",
        ascending: false,
      })
      .order("created_at", {
        referencedTable: "feedback",
        ascending: false,
      })
      .limit(40);

    if (q) {
      const safeQ = q.replace(/[%_,()"'\\*]/g, "").trim();
      if (safeQ) {
        patientQuery = patientQuery.or(
          `name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,pet_name.ilike.%${safeQ}%`
        );
      }
    }

    const { data, error } = await patientQuery;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      specialty: clinic.specialty,
      patients: data ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
