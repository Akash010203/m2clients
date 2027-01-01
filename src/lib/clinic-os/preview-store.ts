import { addDaysIso, todayIstIso } from "@/lib/templates/presets";
import { PREVIEW_CLINIC_ID, PREVIEW_VET_CLINIC_ID } from "@/lib/preview";
import type {
  ClinicOsSpecialty,
  DcAppointmentRow,
  DcInsuranceClaimRow,
  DcInvoiceRow,
  DcPatientRow,
  DcPaymentRow,
  DcProcedureRow,
  DcReviewRow,
  DcStaffRow,
  DcTreatmentRow,
} from "@/lib/clinic-os/types";

export interface ClinicOsPreviewState {
  staff: DcStaffRow[];
  procedures: DcProcedureRow[];
  patients: DcPatientRow[];
  appointments: DcAppointmentRow[];
  treatments: DcTreatmentRow[];
  invoices: DcInvoiceRow[];
  payments: DcPaymentRow[];
  claims: DcInsuranceClaimRow[];
  reviews: DcReviewRow[];
  patientSeq: number;
  invoiceSeq: number;
}

function createDentalSeed(): ClinicOsPreviewState {
  const c = PREVIEW_CLINIC_ID;
  const today = todayIstIso();
  const now = new Date().toISOString();

  const staff: DcStaffRow[] = [
    {
      id: "60000000-0000-4000-8000-000000000001",
      clinic_id: c,
      name: "Dr. Ananya Verma",
      phone: "9826011111",
      email: "ananya@smilecare.in",
      role: "doctor",
      specialization: "Endodontist (RCT & Crowns)",
      branch_city: "Bhopal",
      default_room: "Chair 1",
      annual_salary: 1440000,
      is_active: true,
      created_at: now,
    },
    {
      id: "60000000-0000-4000-8000-000000000002",
      clinic_id: c,
      name: "Dr. Kunal Tiwari",
      phone: "9826011112",
      email: "kunal@smilecare.in",
      role: "hygienist",
      specialization: "Scaling & Preventive Care",
      branch_city: "Bhopal",
      default_room: "Chair 2",
      annual_salary: 600000,
      is_active: true,
      created_at: now,
    },
    {
      id: "60000000-0000-4000-8000-000000000003",
      clinic_id: c,
      name: "Priya Sen",
      phone: "9826011113",
      email: null,
      role: "receptionist",
      specialization: "Front Desk & Billing",
      branch_city: "Bhopal",
      default_room: "Reception",
      annual_salary: 216000,
      is_active: true,
      created_at: now,
    },
  ];

  // DCMS 10 standard dental procedure codes
  const procedures: DcProcedureRow[] = [
    { id: "61000000-0000-4000-8000-000000000001", clinic_id: c, code: "D01", name: "Teeth Cleaning / Scaling", category: "preventive", default_fee: 1200, duration_mins: 30, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000002", clinic_id: c, code: "D02", name: "Teeth Whitening", category: "cosmetic", default_fee: 6500, duration_mins: 45, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000003", clinic_id: c, code: "D03", name: "Tooth Extraction", category: "surgery", default_fee: 1500, duration_mins: 30, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000004", clinic_id: c, code: "D04", name: "Veneers", category: "cosmetic", default_fee: 12000, duration_mins: 60, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000005", clinic_id: c, code: "D05", name: "Composite Filling", category: "restorative", default_fee: 1800, duration_mins: 30, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000006", clinic_id: c, code: "D06", name: "Zirconia Crown", category: "prosthodontics", default_fee: 8500, duration_mins: 45, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000007", clinic_id: c, code: "D07", name: "Root Canal Treatment (RCT)", category: "endodontics", default_fee: 4500, duration_mins: 60, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000008", clinic_id: c, code: "D08", name: "Braces / Aligner Check", category: "orthodontics", default_fee: 2500, duration_mins: 30, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000009", clinic_id: c, code: "D09", name: "Dental Bonding", category: "cosmetic", default_fee: 3000, duration_mins: 30, is_active: true, created_at: now },
    { id: "61000000-0000-4000-8000-000000000010", clinic_id: c, code: "D10", name: "Complete Dentures", category: "prosthodontics", default_fee: 18000, duration_mins: 60, is_active: true, created_at: now },
  ];

  const patients: DcPatientRow[] = [
    {
      id: "62000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_code: "DEN-0001",
      name: "Rajesh Sharma",
      phone: "9826012345",
      email: "rajesh@example.com",
      gender: "male",
      dob: "1986-05-14",
      address: "E-4 Arera Colony, Bhopal",
      allergies: "Penicillin",
      medical_history: "Mild hypertension (on telmisartan)",
      insurance_company: "Star Health",
      insurance_policy_no: "SH-884120",
      rep_name: null,
      rep_phone: null,
      rep_relation: null,
      pet_name: null,
      pet_species: null,
      pet_breed: null,
      pet_weight_kg: null,
      created_at: now,
    },
    {
      id: "62000000-0000-4000-8000-000000000002",
      clinic_id: c,
      patient_code: "DEN-0002",
      name: "Aarav Gupta",
      phone: "9826012346",
      email: null,
      gender: "male",
      dob: "2016-08-22",
      address: "Shahpura, Bhopal",
      allergies: "None",
      medical_history: "Routine pediatric dental care",
      insurance_company: null,
      insurance_policy_no: null,
      rep_name: "Sunita Gupta",
      rep_phone: "9826012399",
      rep_relation: "Mother",
      pet_name: null,
      pet_species: null,
      pet_breed: null,
      pet_weight_kg: null,
      created_at: now,
    },
    {
      id: "62000000-0000-4000-8000-000000000003",
      clinic_id: c,
      patient_code: "DEN-0003",
      name: "Meena Joshi",
      phone: "9826012347",
      email: "meena@example.com",
      gender: "female",
      dob: "1992-02-10",
      address: "MP Nagar, Bhopal",
      allergies: "None",
      medical_history: "Sensitive gums",
      insurance_company: "HDFC Ergo",
      insurance_policy_no: "HE-552019",
      rep_name: null,
      rep_phone: null,
      rep_relation: null,
      pet_name: null,
      pet_species: null,
      pet_breed: null,
      pet_weight_kg: null,
      created_at: now,
    },
  ];

  const appointments: DcAppointmentRow[] = [
    {
      id: "63000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_id: patients[0].id,
      doctor_id: staff[0].id,
      appointment_date: today,
      start_time: "11:00",
      end_time: "11:45",
      room: "Chair 1",
      procedure_type: "Zirconia Crown",
      status: "booked",
      penalty_fee: 0,
      notes: "Final crown cementation on tooth #36",
      created_at: now,
    },
    {
      id: "63000000-0000-4000-8000-000000000002",
      clinic_id: c,
      patient_id: patients[1].id,
      doctor_id: staff[1].id,
      appointment_date: today,
      start_time: "16:30",
      end_time: "17:00",
      room: "Chair 2",
      procedure_type: "Teeth Cleaning / Scaling",
      status: "booked",
      penalty_fee: 0,
      notes: "Accompanied by mother (Sunita Gupta)",
      created_at: now,
    },
    {
      id: "63000000-0000-4000-8000-000000000003",
      clinic_id: c,
      patient_id: patients[2].id,
      doctor_id: staff[0].id,
      appointment_date: addDaysIso(today, -3),
      start_time: "10:00",
      end_time: "11:00",
      room: "Chair 1",
      procedure_type: "Root Canal Treatment (RCT)",
      status: "completed",
      penalty_fee: 0,
      notes: "Obturation completed cleanly",
      created_at: now,
    },
  ];

  const treatments: DcTreatmentRow[] = [
    {
      id: "64000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_id: patients[0].id,
      appointment_id: appointments[0].id,
      doctor_id: staff[0].id,
      treatment_type: "Root Canal Treatment (RCT)",
      tooth_or_area: "36",
      symptoms: "Hot/cold sensitivity, dull ache",
      medication: "Amoxyclav 625mg (if advised), Ketorolac SOS",
      comments: "3 canals cleaned & sealed; schedule zirconia crown fitting",
      treated_on: addDaysIso(today, -10),
      created_at: now,
    },
    {
      id: "64000000-0000-4000-8000-000000000002",
      clinic_id: c,
      patient_id: patients[2].id,
      appointment_id: appointments[2].id,
      doctor_id: staff[0].id,
      treatment_type: "Composite Filling",
      tooth_or_area: "14",
      symptoms: "Shallow caries",
      medication: "None required",
      comments: "Class II composite placed, occlusion verified",
      treated_on: addDaysIso(today, -3),
      created_at: now,
    },
  ];

  const invoices: DcInvoiceRow[] = [
    {
      id: "65000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_id: patients[0].id,
      appointment_id: appointments[0].id,
      number: "DEN-2027-0001",
      issue_date: today,
      item_summary: "RCT + Zirconia Crown (#36)",
      subtotal: 13000,
      discount: 500,
      penalty: 0,
      total_amount: 12500,
      patient_charge: 5500,
      insurance_charge: 7000,
      paid_amount: 3500,
      due_amount: 9000,
      status: "partial",
      created_at: now,
    },
    {
      id: "65000000-0000-4000-8000-000000000002",
      clinic_id: c,
      patient_id: patients[2].id,
      appointment_id: appointments[2].id,
      number: "DEN-2027-0002",
      issue_date: addDaysIso(today, -3),
      item_summary: "Composite Filling (#14)",
      subtotal: 1800,
      discount: 0,
      penalty: 0,
      total_amount: 1800,
      patient_charge: 1800,
      insurance_charge: 0,
      paid_amount: 1800,
      due_amount: 0,
      status: "paid",
      created_at: now,
    },
  ];

  const payments: DcPaymentRow[] = [
    {
      id: "66000000-0000-4000-8000-000000000001",
      clinic_id: c,
      invoice_id: invoices[0].id,
      amount: 3500,
      method: "upi",
      reference_no: "UPI-991244",
      notes: "Patient copay advance",
      paid_at: now,
      created_at: now,
    },
    {
      id: "66000000-0000-4000-8000-000000000002",
      clinic_id: c,
      invoice_id: invoices[1].id,
      amount: 1800,
      method: "cash",
      reference_no: null,
      notes: "Paid in full at desk",
      paid_at: now,
      created_at: now,
    },
  ];

  const claims: DcInsuranceClaimRow[] = [
    {
      id: "67000000-0000-4000-8000-000000000001",
      clinic_id: c,
      invoice_id: invoices[0].id,
      patient_id: patients[0].id,
      insurance_company: "Star Health",
      plan_number: "SH-884120",
      coverage_amount: 7000,
      status: "submitted",
      notes: "Pre-auth & X-ray uploaded",
      created_at: now,
    },
  ];

  const reviews: DcReviewRow[] = [
    {
      id: "68000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_name: "Rajesh Sharma",
      doctor_name: "Dr. Ananya Verma",
      procedure_name: "Root Canal Treatment (RCT)",
      professionalism: 5,
      communication: 5,
      cleanliness: 5,
      comment: "Painless RCT and spotless clinic!",
      reviewed_on: addDaysIso(today, -2),
      created_at: now,
    },
    {
      id: "68000000-0000-4000-8000-000000000002",
      clinic_id: c,
      patient_name: "Meena Joshi",
      doctor_name: "Dr. Kunal Tiwari",
      procedure_name: "Teeth Cleaning / Scaling",
      professionalism: 5,
      communication: 4,
      cleanliness: 5,
      comment: "Very gentle cleaning and clear aftercare.",
      reviewed_on: addDaysIso(today, -1),
      created_at: now,
    },
  ];

  return {
    staff,
    procedures,
    patients,
    appointments,
    treatments,
    invoices,
    payments,
    claims,
    reviews,
    patientSeq: 3,
    invoiceSeq: 2,
  };
}

function createVetSeed(): ClinicOsPreviewState {
  const c = PREVIEW_VET_CLINIC_ID;
  const today = todayIstIso();
  const now = new Date().toISOString();

  const staff: DcStaffRow[] = [
    {
      id: "70000000-0000-4000-8000-000000000001",
      clinic_id: c,
      name: "Dr. Vikram Joshi",
      phone: "9826022222",
      email: "vikram@pawsandcare.in",
      role: "doctor",
      specialization: "Small Animal Medicine & Surgery",
      branch_city: "Bhopal",
      default_room: "Exam Room 1",
      annual_salary: 1200000,
      is_active: true,
      created_at: now,
    },
    {
      id: "70000000-0000-4000-8000-000000000002",
      clinic_id: c,
      name: "Neha Pawar",
      phone: "9826022223",
      email: null,
      role: "vet_tech",
      specialization: "Vaccinations & Grooming Assist",
      branch_city: "Bhopal",
      default_room: "Vaccination Desk",
      annual_salary: 300000,
      is_active: true,
      created_at: now,
    },
  ];

  const procedures: DcProcedureRow[] = [
    { id: "71000000-0000-4000-8000-000000000001", clinic_id: c, code: "V01", name: "General Pet Consultation", category: "exam", default_fee: 400, duration_mins: 20, is_active: true, created_at: now },
    { id: "71000000-0000-4000-8000-000000000002", clinic_id: c, code: "V02", name: "Puppy / Kitten Booster (7-in-1)", category: "vaccine", default_fee: 950, duration_mins: 20, is_active: true, created_at: now },
    { id: "71000000-0000-4000-8000-000000000003", clinic_id: c, code: "V03", name: "Annual Rabies Vaccine", category: "vaccine", default_fee: 500, duration_mins: 15, is_active: true, created_at: now },
    { id: "71000000-0000-4000-8000-000000000004", clinic_id: c, code: "V04", name: "Deworming & Tick Treatment", category: "preventive", default_fee: 650, duration_mins: 15, is_active: true, created_at: now },
    { id: "71000000-0000-4000-8000-000000000005", clinic_id: c, code: "V05", name: "Full Pet Grooming", category: "grooming", default_fee: 1400, duration_mins: 60, is_active: true, created_at: now },
    { id: "71000000-0000-4000-8000-000000000006", clinic_id: c, code: "V06", name: "Pet Dental Scaling", category: "surgery", default_fee: 3800, duration_mins: 60, is_active: true, created_at: now },
  ];

  const patients: DcPatientRow[] = [
    {
      id: "72000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_code: "VET-0001",
      name: "Amit Verma",
      phone: "9826099999",
      email: "amit@example.com",
      gender: "male",
      dob: null,
      address: "Kolar Road, Bhopal",
      allergies: "None known",
      medical_history: "Up to date on rabies; booster due",
      insurance_company: "Bajaj Allianz Pet",
      insurance_policy_no: "BP-2219",
      rep_name: null,
      rep_phone: null,
      rep_relation: null,
      pet_name: "Bruno",
      pet_species: "Dog",
      pet_breed: "Labrador",
      pet_weight_kg: 26.5,
      created_at: now,
    },
    {
      id: "72000000-0000-4000-8000-000000000002",
      clinic_id: c,
      patient_code: "VET-0002",
      name: "Kavita Nair",
      phone: "9826098888",
      email: null,
      gender: "female",
      dob: null,
      address: "Arera Colony, Bhopal",
      allergies: "Sensitive skin",
      medical_history: "Indoor cat, routine deworming",
      insurance_company: null,
      insurance_policy_no: null,
      rep_name: null,
      rep_phone: null,
      rep_relation: null,
      pet_name: "Milo",
      pet_species: "Cat",
      pet_breed: "Persian",
      pet_weight_kg: 4.2,
      created_at: now,
    },
  ];

  const appointments: DcAppointmentRow[] = [
    {
      id: "73000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_id: patients[0].id,
      doctor_id: staff[0].id,
      appointment_date: today,
      start_time: "10:30",
      end_time: "10:50",
      room: "Exam Room 1",
      procedure_type: "Puppy / Kitten Booster (7-in-1)",
      status: "booked",
      penalty_fee: 0,
      notes: "Bruno 7-in-1 booster + weight check",
      created_at: now,
    },
    {
      id: "73000000-0000-4000-8000-000000000002",
      clinic_id: c,
      patient_id: patients[1].id,
      doctor_id: staff[1].id,
      appointment_date: today,
      start_time: "17:00",
      end_time: "17:20",
      room: "Vaccination Desk",
      procedure_type: "Deworming & Tick Treatment",
      status: "completed",
      penalty_fee: 0,
      notes: "Spot-on tick prophylaxis applied",
      created_at: now,
    },
  ];

  const treatments: DcTreatmentRow[] = [
    {
      id: "74000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_id: patients[0].id,
      appointment_id: appointments[0].id,
      doctor_id: staff[0].id,
      treatment_type: "Annual Rabies Vaccine",
      tooth_or_area: "Left Scruff • 26.5 kg",
      symptoms: "Healthy, alert",
      medication: "Nobivac Rabies 1 ml SC",
      comments: "No adverse reaction; next booster in 365 days",
      treated_on: addDaysIso(today, -20),
      created_at: now,
    },
  ];

  const invoices: DcInvoiceRow[] = [
    {
      id: "75000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_id: patients[0].id,
      appointment_id: appointments[0].id,
      number: "VET-2027-0001",
      issue_date: today,
      item_summary: "Booster + Consultation (Bruno)",
      subtotal: 1350,
      discount: 0,
      penalty: 0,
      total_amount: 1350,
      patient_charge: 1350,
      insurance_charge: 0,
      paid_amount: 1350,
      due_amount: 0,
      status: "paid",
      created_at: now,
    },
  ];

  const payments: DcPaymentRow[] = [
    {
      id: "76000000-0000-4000-8000-000000000001",
      clinic_id: c,
      invoice_id: invoices[0].id,
      amount: 1350,
      method: "upi",
      reference_no: "UPI-55201",
      notes: "Paid at desk",
      paid_at: now,
      created_at: now,
    },
  ];

  const claims: DcInsuranceClaimRow[] = [];

  const reviews: DcReviewRow[] = [
    {
      id: "78000000-0000-4000-8000-000000000001",
      clinic_id: c,
      patient_name: "Amit Verma (Bruno)",
      doctor_name: "Dr. Vikram Joshi",
      procedure_name: "Annual Rabies Vaccine",
      professionalism: 5,
      communication: 5,
      cleanliness: 5,
      comment: "Bruno wasn't even scared! Gentle team.",
      reviewed_on: addDaysIso(today, -1),
      created_at: now,
    },
  ];

  return {
    staff,
    procedures,
    patients,
    appointments,
    treatments,
    invoices,
    payments,
    claims,
    reviews,
    patientSeq: 2,
    invoiceSeq: 1,
  };
}

const g = globalThis as typeof globalThis & {
  __dcPreviewStates?: Partial<Record<ClinicOsSpecialty, ClinicOsPreviewState>>;
};

export function getClinicOsPreviewStore(
  specialty: ClinicOsSpecialty
): ClinicOsPreviewState {
  if (!g.__dcPreviewStates) g.__dcPreviewStates = {};
  if (!g.__dcPreviewStates[specialty]) {
    g.__dcPreviewStates[specialty] =
      specialty === "vet" ? createVetSeed() : createDentalSeed();
  }
  return g.__dcPreviewStates[specialty]!;
}
