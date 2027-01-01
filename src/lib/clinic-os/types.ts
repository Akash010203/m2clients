export type ClinicOsSpecialty = "dental" | "vet";
export type DcStaffRole =
  | "doctor"
  | "hygienist"
  | "vet_tech"
  | "receptionist"
  | "manager";
export type DcGender = "male" | "female" | "other";
export type DcAppointmentStatus = "booked" | "completed" | "cancelled" | "no_show";
export type DcInvoiceStatus = "issued" | "partial" | "paid" | "overdue" | "cancelled";
export type DcPaymentMethod = "cash" | "upi" | "card" | "bank_transfer" | "insurance";
export type DcClaimStatus = "draft" | "submitted" | "approved" | "rejected" | "settled";

export interface DcStaffRow {
  id: string;
  clinic_id: string;
  name: string;
  phone: string;
  email: string | null;
  role: DcStaffRole;
  specialization: string | null;
  branch_city: string | null;
  default_room: string | null;
  annual_salary: number;
  is_active: boolean;
  created_at: string;
}

export interface DcProcedureRow {
  id: string;
  clinic_id: string;
  code: string;
  name: string;
  category: string;
  default_fee: number;
  duration_mins: number;
  is_active: boolean;
  created_at: string;
}

export interface DcPatientRow {
  id: string;
  clinic_id: string;
  patient_code: string;
  name: string;
  phone: string;
  email: string | null;
  gender: DcGender | null;
  dob: string | null;
  address: string | null;
  allergies: string | null;
  medical_history: string | null;
  insurance_company: string | null;
  insurance_policy_no: string | null;
  rep_name: string | null;
  rep_phone: string | null;
  rep_relation: string | null;
  pet_name: string | null;
  pet_species: string | null;
  pet_breed: string | null;
  pet_weight_kg: number | null;
  created_at: string;
}

export interface DcAppointmentRow {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string | null;
  appointment_date: string;
  start_time: string;
  end_time: string;
  room: string;
  procedure_type: string;
  status: DcAppointmentStatus;
  penalty_fee: number;
  notes: string | null;
  created_at: string;
}

export interface DcTreatmentRow {
  id: string;
  clinic_id: string;
  patient_id: string;
  appointment_id: string | null;
  doctor_id: string | null;
  treatment_type: string;
  tooth_or_area: string | null;
  symptoms: string | null;
  medication: string | null;
  comments: string | null;
  treated_on: string;
  created_at: string;
}

export interface DcInvoiceRow {
  id: string;
  clinic_id: string;
  patient_id: string;
  appointment_id: string | null;
  number: string;
  issue_date: string;
  item_summary: string;
  subtotal: number;
  discount: number;
  penalty: number;
  total_amount: number;
  patient_charge: number;
  insurance_charge: number;
  paid_amount: number;
  due_amount: number;
  status: DcInvoiceStatus;
  created_at: string;
}

export interface DcPaymentRow {
  id: string;
  clinic_id: string;
  invoice_id: string;
  amount: number;
  method: DcPaymentMethod;
  reference_no: string | null;
  notes: string | null;
  paid_at: string;
  created_at: string;
}

export interface DcInsuranceClaimRow {
  id: string;
  clinic_id: string;
  invoice_id: string;
  patient_id: string;
  insurance_company: string;
  plan_number: string;
  coverage_amount: number;
  status: DcClaimStatus;
  notes: string | null;
  created_at: string;
}

export interface DcReviewRow {
  id: string;
  clinic_id: string;
  patient_name: string | null;
  doctor_name: string;
  procedure_name: string | null;
  professionalism: number;
  communication: number;
  cleanliness: number;
  comment: string | null;
  reviewed_on: string;
  created_at: string;
}
