import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import type {
  DcAppointmentRow,
  DcPatientRow,
  DcProcedureRow,
  DcStaffRow,
} from "@/lib/clinic-os/types";
import {
  dcAppointmentPatchSchema,
  dcAppointmentSchema,
  formatClinicWaUrl,
} from "@/lib/clinic-os/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatDateIndian } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const niche = url.searchParams.get("niche");
    const statusFilter = (url.searchParams.get("status") ?? "all").trim();
    const { clinic } = await requireClinicOsContext(niche);

    let appointments: DcAppointmentRow[] = [];
    let patients: DcPatientRow[] = [];
    let staff: DcStaffRow[] = [];
    let procedures: DcProcedureRow[] = [];

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      appointments = store.appointments;
      patients = store.patients;
      staff = store.staff;
      procedures = store.procedures;
    } else {
      const supabase = await createServerSupabaseClient();
      const [aRes, pRes, sRes, prRes] = await Promise.all([
        supabase
          .from("dc_appointments")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("appointment_date", { ascending: false }),
        supabase
          .from("dc_patients")
          .select("id, name, phone, patient_code, pet_name")
          .eq("clinic_id", clinic.id),
        supabase
          .from("dc_staff")
          .select("id, name, role, default_room, is_active")
          .eq("clinic_id", clinic.id),
        supabase
          .from("dc_procedures")
          .select("id, code, name, default_fee")
          .eq("clinic_id", clinic.id)
          .eq("is_active", true),
      ]);
      if (aRes.error) return NextResponse.json({ error: aRes.error.message }, { status: 500 });
      appointments = (aRes.data ?? []) as DcAppointmentRow[];
      patients = (pRes.data ?? []) as DcPatientRow[];
      staff = (sRes.data ?? []) as DcStaffRow[];
      procedures = (prRes.data ?? []) as DcProcedureRow[];
    }

    const patById = new Map(patients.map((p) => [p.id, p]));
    const docById = new Map(staff.map((s) => [s.id, s]));

    const enriched = appointments
      .filter((a) => (statusFilter === "all" ? true : a.status === statusFilter))
      .map((a) => {
        const pat = patById.get(a.patient_id);
        const doc = a.doctor_id ? docById.get(a.doctor_id) : null;
        const subject = pat?.pet_name ? `${pat.name} (${pat.pet_name})` : pat?.name ?? "Patient";
        return {
          ...a,
          penalty_fee: Number(a.penalty_fee) || 0,
          patientName: pat?.name ?? "Patient",
          patientCode: pat?.patient_code ?? "",
          petName: pat?.pet_name ?? null,
          phone: pat?.phone ?? "",
          doctorName: doc?.name ?? "Unassigned",
          waUrl: pat
            ? formatClinicWaUrl(
                pat.phone,
                `Hi ${subject}, reminder from ${clinic.name}: your "${a.procedure_type}" appointment is scheduled on ${formatDateIndian(a.appointment_date)} at ${a.start_time} (${a.room}). Reply to confirm or reschedule.`
              )
            : null,
        };
      });

    return NextResponse.json({
      specialty: clinic.specialty,
      appointments: enriched,
      patients: patients.map((p) => ({
        id: p.id,
        name: p.name,
        patient_code: p.patient_code,
        pet_name: p.pet_name,
      })),
      doctors: staff.filter(
        (s) => s.is_active && (s.role === "doctor" || s.role === "hygienist" || s.role === "vet_tech")
      ),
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
    const parsed = dcAppointmentSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid appointment" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const row: DcAppointmentRow = {
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        patient_id: input.patient_id,
        doctor_id: input.doctor_id || null,
        appointment_date: input.appointment_date,
        start_time: input.start_time,
        end_time: input.end_time,
        room: input.room,
        procedure_type: input.procedure_type,
        status: "booked",
        penalty_fee: 0,
        notes: input.notes || null,
        created_at: now,
      };
      store.appointments.unshift(row);
      return NextResponse.json({ appointment: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("dc_appointments")
      .insert({
        clinic_id: clinic.id,
        patient_id: input.patient_id,
        doctor_id: input.doctor_id || null,
        appointment_date: input.appointment_date,
        start_time: input.start_time,
        end_time: input.end_time,
        room: input.room,
        procedure_type: input.procedure_type,
        status: "booked",
        notes: input.notes || null,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ appointment: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcAppointmentPatchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status update" },
        { status: 400 }
      );
    }

    const { id, status, penalty_fee } = parsed.data;

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const appt = store.appointments.find((a) => a.id === id);
      if (!appt) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
      appt.status = status;
      if (penalty_fee !== undefined) appt.penalty_fee = penalty_fee;
      return NextResponse.json({ ok: true, appointment: appt });
    }

    const supabase = await createServerSupabaseClient();
    const patch: Record<string, unknown> = { status };
    if (penalty_fee !== undefined) patch.penalty_fee = penalty_fee;
    const { data, error } = await supabase
      .from("dc_appointments")
      .update(patch)
      .eq("id", id)
      .eq("clinic_id", clinic.id)
      .select("*")
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    return NextResponse.json({ ok: true, appointment: data });
  } catch (err) {
    return handleApiError(err);
  }
}
