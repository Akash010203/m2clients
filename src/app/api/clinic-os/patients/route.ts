import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import type { DcPatientRow, DcTreatmentRow } from "@/lib/clinic-os/types";
import {
  ageYearsFromDob,
  dcPatientSchema,
  formatClinicCode,
  parseClinicMaxSeq,
} from "@/lib/clinic-os/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const niche = url.searchParams.get("niche");
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const { clinic } = await requireClinicOsContext(niche);
    const today = todayIstIso();

    let patients: DcPatientRow[] = [];
    let treatments: DcTreatmentRow[] = [];

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      patients = store.patients;
      treatments = store.treatments;
    } else {
      const supabase = await createServerSupabaseClient();
      const [pRes, tRes] = await Promise.all([
        supabase
          .from("dc_patients")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("dc_treatments")
          .select("patient_id")
          .eq("clinic_id", clinic.id),
      ]);
      if (pRes.error) return NextResponse.json({ error: pRes.error.message }, { status: 500 });
      patients = (pRes.data ?? []) as DcPatientRow[];
      treatments = (tRes.data ?? []) as DcTreatmentRow[];
    }

    const txCount = new Map<string, number>();
    for (const t of treatments) {
      txCount.set(t.patient_id, (txCount.get(t.patient_id) ?? 0) + 1);
    }

    const enriched = patients
      .map((p) => {
        const ageYears = ageYearsFromDob(p.dob, today);
        return {
          ...p,
          pet_weight_kg: p.pet_weight_kg !== null ? Number(p.pet_weight_kg) : null,
          ageYears,
          isMinor: clinic.specialty === "dental" && ageYears !== null && ageYears < 15,
          treatmentCount: txCount.get(p.id) ?? 0,
        };
      })
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.phone.includes(q) ||
          p.patient_code.toLowerCase().includes(q) ||
          (p.pet_name ?? "").toLowerCase().includes(q)
        );
      });

    return NextResponse.json({ specialty: clinic.specialty, patients: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcPatientSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid patient data" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const age = ageYearsFromDob(input.dob, today);
    if (
      clinic.specialty === "dental" &&
      age !== null &&
      age < 15 &&
      !input.rep_name?.trim()
    ) {
      return NextResponse.json(
        { error: "Patients under 15 years require a Guardian / Representative name." },
        { status: 400 }
      );
    }

    const prefix = clinic.specialty === "vet" ? "VET" : "DEN";
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const dup = store.patients.find((p) => p.phone === input.phone);
      if (dup) {
        return NextResponse.json(
          { error: `Patient with phone ${input.phone} already exists (${dup.patient_code}).` },
          { status: 409 }
        );
      }
      store.patientSeq += 1;
      const row: DcPatientRow = {
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        patient_code: formatClinicCode(prefix, store.patientSeq),
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        gender: input.gender,
        dob: input.dob || null,
        address: input.address || null,
        allergies: input.allergies || null,
        medical_history: input.medical_history || null,
        insurance_company: input.insurance_company || null,
        insurance_policy_no: input.insurance_policy_no || null,
        rep_name: input.rep_name || null,
        rep_phone: input.rep_phone || null,
        rep_relation: input.rep_relation || null,
        pet_name: input.pet_name || null,
        pet_species: input.pet_species || null,
        pet_breed: input.pet_breed || null,
        pet_weight_kg: input.pet_weight_kg ?? null,
        created_at: now,
      };
      store.patients.unshift(row);
      return NextResponse.json({ patient: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const [{ data: existing }, { data: codes }] = await Promise.all([
      supabase
        .from("dc_patients")
        .select("id, patient_code")
        .eq("clinic_id", clinic.id)
        .eq("phone", input.phone)
        .maybeSingle(),
      supabase.from("dc_patients").select("patient_code").eq("clinic_id", clinic.id),
    ]);

    if (existing) {
      return NextResponse.json(
        { error: `Patient with phone ${input.phone} already exists (${existing.patient_code}).` },
        { status: 409 }
      );
    }

    const nextSeq = parseClinicMaxSeq((codes ?? []).map((c) => c.patient_code)) + 1;
    const { data, error } = await supabase
      .from("dc_patients")
      .insert({
        clinic_id: clinic.id,
        patient_code: formatClinicCode(prefix, nextSeq),
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        gender: input.gender,
        dob: input.dob || null,
        address: input.address || null,
        allergies: input.allergies || null,
        medical_history: input.medical_history || null,
        insurance_company: input.insurance_company || null,
        insurance_policy_no: input.insurance_policy_no || null,
        rep_name: input.rep_name || null,
        rep_phone: input.rep_phone || null,
        rep_relation: input.rep_relation || null,
        pet_name: input.pet_name || null,
        pet_species: input.pet_species || null,
        pet_breed: input.pet_breed || null,
        pet_weight_kg: input.pet_weight_kg ?? null,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ patient: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
