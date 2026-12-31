import { NextResponse } from "next/server";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { normalizeIndianPhone } from "@/lib/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { previewLookupPatient } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { clinic } = await requireClinicMember();
    const url = new URL(req.url);
    const rawPhone = url.searchParams.get("phone") ?? "";
    const phone = normalizeIndianPhone(rawPhone);

    if (!phone) {
      return NextResponse.json({ found: false }, { status: 200 });
    }

    if (usePreviewClientStore()) {
      const patient = previewLookupPatient(clinic.id, phone);
      if (!patient) {
        return NextResponse.json({ found: false }, { status: 200 });
      }
      return NextResponse.json({
        found: true,
        patient: {
          id: patient.id,
          name: patient.name,
          pet_name: patient.pet_name,
          language: patient.language,
          whatsapp_opt_out: patient.whatsapp_opt_out,
        },
      });
    }

    const supabase = await createServerSupabaseClient();
    const { data: patient, error } = await supabase
      .from("patients")
      .select("id, name, pet_name, language, whatsapp_opt_out")
      .eq("clinic_id", clinic.id)
      .eq("phone", phone)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!patient) {
      return NextResponse.json({ found: false }, { status: 200 });
    }

    return NextResponse.json({ found: true, patient }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
