import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import type {
  DcAppointmentRow,
  DcInsuranceClaimRow,
  DcInvoiceRow,
  DcPatientRow,
  DcReviewRow,
  DcStaffRow,
  DcTreatmentRow,
} from "@/lib/clinic-os/types";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const today = todayIstIso();

    let patients: DcPatientRow[] = [];
    let staff: DcStaffRow[] = [];
    let appointments: DcAppointmentRow[] = [];
    let treatments: DcTreatmentRow[] = [];
    let invoices: DcInvoiceRow[] = [];
    let claims: DcInsuranceClaimRow[] = [];
    let reviews: DcReviewRow[] = [];

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      patients = store.patients;
      staff = store.staff;
      appointments = store.appointments;
      treatments = store.treatments;
      invoices = store.invoices;
      claims = store.claims;
      reviews = store.reviews;
    } else {
      const supabase = await createServerSupabaseClient();
      const [pRes, sRes, aRes, tRes, iRes, cRes, rRes] = await Promise.all([
        supabase.from("dc_patients").select("*").eq("clinic_id", clinic.id),
        supabase.from("dc_staff").select("*").eq("clinic_id", clinic.id),
        supabase
          .from("dc_appointments")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("appointment_date", { ascending: true }),
        supabase.from("dc_treatments").select("*").eq("clinic_id", clinic.id),
        supabase.from("dc_invoices").select("*").eq("clinic_id", clinic.id),
        supabase.from("dc_insurance_claims").select("*").eq("clinic_id", clinic.id),
        supabase.from("dc_reviews").select("*").eq("clinic_id", clinic.id),
      ]);
      patients = (pRes.data ?? []) as DcPatientRow[];
      staff = (sRes.data ?? []) as DcStaffRow[];
      appointments = (aRes.data ?? []) as DcAppointmentRow[];
      treatments = (tRes.data ?? []) as DcTreatmentRow[];
      invoices = (iRes.data ?? []) as DcInvoiceRow[];
      claims = (cRes.data ?? []) as DcInsuranceClaimRow[];
      reviews = (rRes.data ?? []) as DcReviewRow[];
    }

    const patById = new Map(patients.map((p) => [p.id, p]));
    const docById = new Map(staff.map((s) => [s.id, s]));

    const todayAppointments = appointments
      .filter((a) => a.appointment_date === today)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .map((a) => {
        const pat = patById.get(a.patient_id);
        return {
          ...a,
          patientName: pat?.name ?? "Patient",
          petName: pat?.pet_name ?? null,
          patientPhone: pat?.phone ?? "",
          doctorName: a.doctor_id ? docById.get(a.doctor_id)?.name ?? "Assigned Doctor" : "Unassigned",
        };
      });

    const collectedTotal = invoices
      .filter((i) => i.status !== "cancelled")
      .reduce((s, i) => s + (Number(i.paid_amount) || 0), 0);
    const pendingDues = invoices
      .filter((i) => i.status !== "cancelled")
      .reduce((s, i) => s + (Number(i.due_amount) || 0), 0);
    const insurancePending = claims
      .filter((c) => c.status === "draft" || c.status === "submitted" || c.status === "approved")
      .reduce((s, c) => s + (Number(c.coverage_amount) || 0), 0);

    const avgRating = (field: "professionalism" | "communication" | "cleanliness") => {
      if (!reviews.length) return 0;
      const sum = reviews.reduce((s, r) => s + Number(r[field] || 0), 0);
      return Math.round((sum / reviews.length) * 10) / 10;
    };

    return NextResponse.json({
      clinicName: clinic.name,
      specialty: clinic.specialty,
      city: clinic.city,
      today,
      kpis: {
        totalPatients: patients.length,
        activeDoctors: staff.filter((s) => s.is_active && (s.role === "doctor" || s.role === "hygienist")).length,
        todayBooked: todayAppointments.filter((a) => a.status === "booked").length,
        todayTotal: todayAppointments.length,
        treatmentsCount: treatments.length,
        collectedTotal,
        pendingDues,
        insurancePending,
        openClaimsCount: claims.filter((c) => c.status !== "settled" && c.status !== "rejected").length,
        avgProfessionalism: avgRating("professionalism"),
        avgCommunication: avgRating("communication"),
        avgCleanliness: avgRating("cleanliness"),
        reviewCount: reviews.length,
      },
      todayAppointments,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
