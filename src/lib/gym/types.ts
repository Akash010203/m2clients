export type GymGender = "male" | "female" | "other";
export type GymMemberStatus = "active" | "inactive" | "frozen";
export type GymSubscriptionStatus =
  | "upcoming"
  | "ongoing"
  | "expiring"
  | "expired"
  | "renewed"
  | "frozen";
export type GymInvoiceStatus =
  | "issued"
  | "partial"
  | "paid"
  | "overdue"
  | "refund"
  | "cancelled";
export type GymPaymentMethod = "cash" | "upi" | "card" | "bank_transfer";
export type GymEnquiryStatus = "lead" | "trial" | "converted" | "lost";
export type GymFollowUpMethod = "call" | "whatsapp" | "walk_in";
export type GymExpenseStatus = "pending" | "paid" | "overdue";
export type GymStaffRole = "trainer" | "manager" | "receptionist" | "cleaner";
export type GymStaffAttendanceStatus =
  | "present"
  | "late"
  | "half_day"
  | "absent";
export type GymLeaveType = "casual" | "sick" | "paid" | "unpaid";
export type GymLeaveStatus = "pending" | "approved" | "rejected";

export interface GymServiceRow {
  id: string;
  clinic_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface GymPlanRow {
  id: string;
  clinic_id: string;
  service_id: string | null;
  code: string | null;
  name: string;
  duration_days: number;
  fee_inr: number;
  admission_fee_inr: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface GymMemberRow {
  id: string;
  clinic_id: string;
  patient_id: string | null;
  member_code: string;
  name: string;
  phone: string;
  email: string | null;
  emergency_contact: string | null;
  health_issue: string | null;
  gender: GymGender | null;
  dob: string | null;
  address: string | null;
  city: string | null;
  goal: string | null;
  source: string | null;
  status: GymMemberStatus;
  photo_url: string | null;
  joined_on: string;
  created_at: string;
}

export interface GymSubscriptionRow {
  id: string;
  clinic_id: string;
  member_id: string;
  plan_id: string | null;
  plan_name: string;
  renewed_from_id: string | null;
  start_date: string;
  end_date: string;
  status: GymSubscriptionStatus;
  created_at: string;
}

export interface GymInvoiceRow {
  id: string;
  clinic_id: string;
  member_id: string;
  subscription_id: string | null;
  number: string;
  issue_date: string;
  due_date: string | null;
  subtotal: number;
  discount_amount: number;
  discount_note: string | null;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  status: GymInvoiceStatus;
  created_at: string;
}

export interface GymTransactionRow {
  id: string;
  clinic_id: string;
  invoice_id: string;
  amount: number;
  method: GymPaymentMethod;
  reference_no: string | null;
  notes: string | null;
  paid_at: string;
  created_at: string;
}

export interface GymEnquiryRow {
  id: string;
  clinic_id: string;
  name: string;
  phone: string;
  email: string | null;
  gender: GymGender | null;
  goal: string | null;
  source: string | null;
  interested_plan_id: string | null;
  enquiry_date: string;
  start_by: string | null;
  status: GymEnquiryStatus;
  converted_member_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface GymFollowUpRow {
  id: string;
  clinic_id: string;
  enquiry_id: string;
  due_date: string;
  method: GymFollowUpMethod;
  outcome: string | null;
  done: boolean;
  done_at: string | null;
  created_at: string;
}

export interface GymAttendanceRow {
  id: string;
  clinic_id: string;
  member_id: string;
  subscription_id: string | null;
  visited_on: string;
  checked_in_at: string;
  created_at: string;
}

export interface GymExpenseRow {
  id: string;
  clinic_id: string;
  name: string;
  category: string;
  vendor: string | null;
  amount: number;
  expense_date: string;
  due_date: string | null;
  payment_method: GymPaymentMethod;
  status: GymExpenseStatus;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface GymStaffRow {
  id: string;
  clinic_id: string;
  name: string;
  phone: string;
  role: GymStaffRole;
  shift: string | null;
  monthly_salary: number;
  joined_on: string;
  is_active: boolean;
  created_at: string;
}

export interface GymStaffAttendanceRow {
  id: string;
  clinic_id: string;
  staff_id: string;
  work_date: string;
  checked_in_at: string;
  checked_out_at: string | null;
  status: GymStaffAttendanceStatus;
  created_at: string;
}

export interface GymStaffLeaveRow {
  id: string;
  clinic_id: string;
  staff_id: string;
  leave_type: GymLeaveType;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: GymLeaveStatus;
  created_at: string;
}

export interface GymSettingsRow {
  clinic_id: string;
  invoice_prefix: string;
  gst_percent: number;
  expiring_soon_days: number;
  inactive_member_days: number;
  gym_timings: string | null;
  updated_at: string;
}
