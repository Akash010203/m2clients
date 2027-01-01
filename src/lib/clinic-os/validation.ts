import { z } from "zod";
import { indianPhoneSchema } from "@/lib/validation";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date");

export const dcPatientSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  phone: indianPhoneSchema,
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  gender: z.enum(["male", "female", "other"]).default("male"),
  dob: isoDate.optional().nullable().or(z.literal("")),
  address: z.string().trim().max(300).optional().nullable(),
  allergies: z.string().trim().max(240).optional().nullable(),
  medical_history: z.string().trim().max(500).optional().nullable(),
  insurance_company: z.string().trim().max(120).optional().nullable(),
  insurance_policy_no: z.string().trim().max(80).optional().nullable(),
  rep_name: z.string().trim().max(100).optional().nullable(),
  rep_phone: z.string().trim().max(20).optional().nullable(),
  rep_relation: z.string().trim().max(40).optional().nullable(),
  pet_name: z.string().trim().max(80).optional().nullable(),
  pet_species: z.string().trim().max(40).optional().nullable(),
  pet_breed: z.string().trim().max(80).optional().nullable(),
  pet_weight_kg: z.coerce.number().min(0).max(200).optional().nullable(),
});

export const dcAppointmentSchema = z.object({
  patient_id: z.string().uuid(),
  doctor_id: z.string().uuid().optional().nullable().or(z.literal("")),
  appointment_date: isoDate,
  start_time: z.string().trim().min(4).max(10).default("10:00"),
  end_time: z.string().trim().min(4).max(10).default("10:30"),
  room: z.string().trim().min(1).max(40).default("Chair 1"),
  procedure_type: z.string().trim().min(2).max(120),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const dcAppointmentPatchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["booked", "completed", "cancelled", "no_show"]),
  penalty_fee: z.coerce.number().min(0).max(50000).optional(),
});

export const dcTreatmentSchema = z.object({
  patient_id: z.string().uuid(),
  appointment_id: z.string().uuid().optional().nullable().or(z.literal("")),
  doctor_id: z.string().uuid().optional().nullable().or(z.literal("")),
  treatment_type: z.string().trim().min(2).max(120),
  tooth_or_area: z.string().trim().max(60).optional().nullable(),
  symptoms: z.string().trim().max(300).optional().nullable(),
  medication: z.string().trim().max(300).optional().nullable(),
  comments: z.string().trim().max(500).optional().nullable(),
  treated_on: isoDate.optional(),
});

export const dcProcedureSchema = z.object({
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60).default("general"),
  default_fee: z.coerce.number().min(0).max(500000),
  duration_mins: z.coerce.number().int().min(5).max(480).default(30),
});

export const dcInvoiceCreateSchema = z
  .object({
    patient_id: z.string().uuid().optional().nullable(),
    customer_name: z.string().trim().min(2).max(100).optional().nullable(),
    customer_phone: indianPhoneSchema.optional().nullable(),
    appointment_id: z.string().uuid().optional().nullable().or(z.literal("")),
    item_summary: z.string().trim().min(2, "Enter procedure / item summary").max(240),
    subtotal: z.coerce.number().positive().max(1000000),
    discount: z.coerce.number().min(0).default(0),
    penalty: z.coerce.number().min(0).default(0),
    insurance_charge: z.coerce.number().min(0).default(0),
    initial_payment: z.coerce.number().min(0).default(0),
    payment_method: z
      .enum(["cash", "upi", "card", "bank_transfer", "insurance"])
      .default("upi"),
    reference_no: z.string().trim().max(80).optional().nullable(),
    // Optional instant insurance claim creation
    insurance_company: z.string().trim().max(120).optional().nullable(),
    insurance_plan_no: z.string().trim().max(80).optional().nullable(),
  })
  .superRefine((d, ctx) => {
    if (!d.patient_id && !(d.customer_name && d.customer_phone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customer_name"],
        message: "Select a patient OR type Name and 10-digit Mobile Number",
      });
    }
  });

export const dcInvoicePatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("pay"),
    invoiceId: z.string().uuid(),
    amount: z.coerce.number().positive().max(1000000),
    method: z.enum(["cash", "upi", "card", "bank_transfer", "insurance"]).default("upi"),
    reference_no: z.string().trim().max(80).optional().nullable(),
    notes: z.string().trim().max(200).optional().nullable(),
  }),
  z.object({
    action: z.literal("claim_status"),
    claimId: z.string().uuid(),
    status: z.enum(["draft", "submitted", "approved", "rejected", "settled"]),
  }),
  z.object({
    action: z.literal("cancel"),
    invoiceId: z.string().uuid(),
  }),
]);

export const dcStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: indianPhoneSchema,
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  role: z.enum(["doctor", "hygienist", "vet_tech", "receptionist", "manager"]).default("doctor"),
  specialization: z.string().trim().max(100).optional().nullable(),
  branch_city: z.string().trim().max(80).optional().nullable(),
  default_room: z.string().trim().max(40).optional().nullable(),
  annual_salary: z.coerce.number().min(0).max(50000000).default(0),
});

export const dcReviewSchema = z.object({
  patient_name: z.string().trim().max(100).optional().nullable(),
  doctor_name: z.string().trim().min(2).max(100),
  procedure_name: z.string().trim().max(120).optional().nullable(),
  professionalism: z.coerce.number().int().min(1).max(5),
  communication: z.coerce.number().int().min(1).max(5),
  cleanliness: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional().nullable(),
});

/**
 * DCMS split billing calculation:
 * total = max(0, subtotal - discount + penalty)
 * patientCharge = max(0, total - insuranceCharge)
 * due = max(0, total - paid)
 */
export function calculateSplitInvoiceTotals(params: {
  subtotal: number;
  discount: number;
  penalty: number;
  insuranceCharge: number;
  initialPayment: number;
}) {
  const subtotal = Math.max(0, round2(params.subtotal));
  const discount = Math.min(subtotal, Math.max(0, round2(params.discount)));
  const penalty = Math.max(0, round2(params.penalty));
  const totalAmount = Math.max(0, round2(subtotal - discount + penalty));
  const insuranceCharge = Math.min(totalAmount, Math.max(0, round2(params.insuranceCharge)));
  const patientCharge = round2(Math.max(0, totalAmount - insuranceCharge));
  const paidAmount = Math.min(totalAmount, Math.max(0, round2(params.initialPayment)));
  const dueAmount = round2(Math.max(0, totalAmount - paidAmount));

  let status: "issued" | "partial" | "paid" = "issued";
  if (dueAmount <= 0 && totalAmount > 0) status = "paid";
  else if (paidAmount > 0) status = "partial";

  return {
    subtotal,
    discount,
    penalty,
    totalAmount,
    insuranceCharge,
    patientCharge,
    paidAmount,
    dueAmount,
    status,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function ageYearsFromDob(dob: string | null | undefined, todayIso: string): number | null {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [by, bm, bd] = dob.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age >= 0 ? age : null;
}

export function formatClinicInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatClinicWaUrl(phone10: string, text: string): string {
  const clean = phone10.replace(/\D/g, "").slice(-10);
  return `https://wa.me/91${clean}?text=${encodeURIComponent(text)}`;
}

export function parseClinicMaxSeq(codes: string[]): number {
  let max = 0;
  for (const code of codes) {
    const match = /(\d+)$/.exec(code);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max;
}

export function formatClinicCode(prefix: string, seq: number): string {
  return `${prefix}-${String(Math.max(1, seq)).padStart(4, "0")}`;
}

export function getClinicOsLabels(specialty: "dental" | "vet") {
  if (specialty === "vet") {
    return {
      title: "Vet Clinic OS",
      doctorLabel: "Veterinarian",
      doctorsTab: "Vets & Staff",
      patientLabel: "Pet Owner",
      patientsLabel: "Patients & Pets",
      roomLabel: "Exam Room",
      chartLabel: "Body Area / Check",
      chartPlaceholder: "e.g., Left Ear, Hind Leg, 14.5 kg",
      recordHeading: "Clinical Visits & Exam Notes",
      badgeText: "Vet Clinic OS",
      defaultRooms: ["Exam Room 1", "Exam Room 2", "Vaccination Desk", "OT Suite"],
    };
  }
  return {
    title: "Dental Clinic OS",
    doctorLabel: "Dentist / Hygienist",
    doctorsTab: "Doctors & Staff",
    patientLabel: "Patient",
    patientsLabel: "Patients",
    roomLabel: "Dental Chair",
    chartLabel: "Tooth # (FDI)",
    chartPlaceholder: "e.g., 16, 36, 46",
    recordHeading: "Treatments & Tooth Chart",
    badgeText: "Dental Clinic OS",
    defaultRooms: ["Chair 1", "Chair 2", "Chair 3", "X-Ray Room"],
  };
}
