import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import type {
  DcPatientRow,
  DcProcedureRow,
  DcStaffRow,
  DcTreatmentRow,
} from "@/lib/clinic-os/types";
import { dcTreatmentSchema } from "@/lib/clinic-os/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const niche = url.searchParams.get("niche");
    const patientIdFilter = url.searchParams.get("patientId");
    const { clinic } = await requireClinicOsContext(niche);

    let treatments: DcTreatmentRow[] = [];
    let patients: DcPatientRow[] = [];
    let staff: DcStaffRow[] = [];
    let procedures: DcProcedureRow[] = [];

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      treatments = store.treatments;
      patients = store.patients;
      staff = store.staff;
      procedures = store.procedures;
    } else {
      const supabase = await createServerSupabaseClient();
      const [tRes, pRes, sRes, prRes] = await Promise.all([
        supabase
          .from("dc_treatments")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("treated_on", { ascending: false }),
        supabase
          .from("dc_patients")
          .select("id, name, patient_code, pet_name, allergies, medical_history")
          .eq("clinic_id", clinic.id),
        supabase
          .from("dc_staff")
          .select("id, name, role, is_active")
          .eq("clinic_id", clinic.id),
        supabase
          .from("dc_procedures")
          .select("id, code, name, default_fee")
          .eq("clinic_id", clinic.id)
          .eq("is_active", true),
      ]);
      if (tRes.error) return NextResponse.json({ error: tRes.error.message }, { status: 500 });
      treatments = (tRes.data ?? []) as DcTreatmentRow[];
      patients = (pRes.data ?? []) as DcPatientRow[];
      staff = (sRes.data ?? []) as DcStaffRow[];
      procedures = (prRes.data ?? []) as DcProcedureRow[];
    }

    const patById = new Map(patients.map((p) => [p.id, p]));
    const docById = new Map(staff.map((s) => [s.id, s]));

    const enriched = treatments
      .filter((t) => (patientIdFilter ? t.patient_id === patientIdFilter : true))
      .map((t) => {
        const pat = patById.get(t.patient_id);
        return {
          ...t,
          patientName: pat?.name ?? "Patient",
          petName: pat?.pet_name ?? null,
          allergies: pat?.allergies ?? null,
          doctorName: t.doctor_id ? docById.get(t.doctor_id)?.name ?? "Doctor" : "Clinic",
        };
      });

    return NextResponse.json({
      specialty: clinic.specialty,
      treatments: enriched,
      patients: patients.map((p) => ({
        id: p.id,
        name: p.name,
        patient_code: p.patient_code,
        pet_name: p.pet_name,
        allergies: p.allergies,
      })),
      doctors: staff.filter((s) => s.is_active && (s.role === "doctor" || s.role === "hygienist")),
      procedures,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcTreatmentSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid clinical entry" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const row: DcTreatmentRow = {
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        patient_id: input.patient_id,
        appointment_id: input.appointment_id || null,
        doctor_id: input.doctor_id || null,
        treatment_type: input.treatment_type,
        tooth_or_area: input.tooth_or_area || null,
        symptoms: input.symptoms || null,
        medication: input.medication || null,
        comments: input.comments || null,
        treated_on: input.treated_on || today,
        created_at: now,
      };
      store.treatments.unshift(row);
      return NextResponse.json({ treatment: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("dc_treatments")
      .insert({
        clinic_id: clinic.id,
        patient_id: input.patient_id,
        appointment_id: input.appointment_id || null,
        doctor_id: input.doctor_id || null,
        treatment_type: input.treatment_type,
        tooth_or_area: input.tooth_or_area || null,
        symptoms: input.symptoms || null,
        medication: input.medication || null,
        comments: input.comments || null,
        treated_on: input.treated_on || today,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ treatment: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
