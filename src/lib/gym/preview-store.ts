import { addDaysIso, todayIstIso } from "@/lib/templates/presets";
import { PREVIEW_GYM_CLINIC_ID } from "@/lib/preview";
import type {
  GymAttendanceRow,
  GymEnquiryRow,
  GymExpenseRow,
  GymFollowUpRow,
  GymInvoiceRow,
  GymMemberRow,
  GymPlanRow,
  GymServiceRow,
  GymSettingsRow,
  GymStaffAttendanceRow,
  GymStaffLeaveRow,
  GymStaffRow,
  GymSubscriptionRow,
  GymTransactionRow,
} from "@/lib/gym/types";

export interface GymPreviewState {
  services: GymServiceRow[];
  plans: GymPlanRow[];
  members: GymMemberRow[];
  subscriptions: GymSubscriptionRow[];
  invoices: GymInvoiceRow[];
  transactions: GymTransactionRow[];
  enquiries: GymEnquiryRow[];
  followUps: GymFollowUpRow[];
  attendances: GymAttendanceRow[];
  expenses: GymExpenseRow[];
  staff: GymStaffRow[];
  staffAttendances: GymStaffAttendanceRow[];
  staffLeaves: GymStaffLeaveRow[];
  settings: GymSettingsRow;
  memberSeq: number;
  invoiceSeq: number;
}

function createGymSeedState(): GymPreviewState {
  const clinicId = PREVIEW_GYM_CLINIC_ID;
  const today = todayIstIso();
  const nowIso = new Date().toISOString();

  const services: GymServiceRow[] = [
    {
      id: "50000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      name: "Gym Floor & Cardio",
      description: "Strength machines, free weights, treadmills & cycling",
      is_active: true,
      created_at: nowIso,
    },
    {
      id: "50000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      name: "CrossFit & Functional",
      description: "High-intensity group workouts & kettlebells",
      is_active: true,
      created_at: nowIso,
    },
    {
      id: "50000000-0000-4000-8000-000000000003",
      clinic_id: clinicId,
      name: "Personal Training",
      description: "1-on-1 certified coach sessions + diet plan",
      is_active: true,
      created_at: nowIso,
    },
  ];

  const plans: GymPlanRow[] = [
    {
      id: "51000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      service_id: services[0].id,
      code: "M1",
      name: "Monthly Basic",
      duration_days: 30,
      fee_inr: 1200,
      admission_fee_inr: 300,
      description: "Gym floor & cardio access (30 days)",
      is_active: true,
      created_at: nowIso,
    },
    {
      id: "51000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      service_id: services[0].id,
      code: "Q3",
      name: "Quarterly Pro",
      duration_days: 90,
      fee_inr: 3200,
      admission_fee_inr: 0,
      description: "90 days full gym + cardio + locker",
      is_active: true,
      created_at: nowIso,
    },
    {
      id: "51000000-0000-4000-8000-000000000003",
      clinic_id: clinicId,
      service_id: services[1].id,
      code: "H6",
      name: "Half-Yearly Transformation",
      duration_days: 180,
      fee_inr: 5800,
      admission_fee_inr: 0,
      description: "Gym + CrossFit batch access (180 days)",
      is_active: true,
      created_at: nowIso,
    },
    {
      id: "51000000-0000-4000-8000-000000000004",
      clinic_id: clinicId,
      service_id: services[2].id,
      code: "PT1",
      name: "PT + Gym Monthly",
      duration_days: 30,
      fee_inr: 6500,
      admission_fee_inr: 0,
      description: "Dedicated trainer + custom diet guidance",
      is_active: true,
      created_at: nowIso,
    },
  ];

  const members: GymMemberRow[] = [
    {
      id: "52000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      patient_id: null,
      member_code: "GYM-0001",
      name: "Arjun Mehta",
      phone: "9826100001",
      email: "arjun@example.com",
      emergency_contact: "9826100099",
      health_issue: null,
      gender: "male",
      dob: "1996-04-12",
      address: "Arera Colony, Bhopal",
      city: "Bhopal",
      goal: "muscle_gain",
      source: "walk_in",
      status: "active",
      photo_url: null,
      joined_on: addDaysIso(today, -65),
      created_at: nowIso,
    },
    {
      id: "52000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      patient_id: null,
      member_code: "GYM-0002",
      name: "Sneha Joshi",
      phone: "9826100002",
      email: "sneha@example.com",
      emergency_contact: "9826100088",
      health_issue: "Mild knee pain",
      gender: "female",
      dob: "1998-09-21",
      address: "Kolar Road, Bhopal",
      city: "Bhopal",
      goal: "weight_loss",
      source: "instagram",
      status: "active",
      photo_url: null,
      joined_on: addDaysIso(today, -26),
      created_at: nowIso,
    },
    {
      id: "52000000-0000-4000-8000-000000000003",
      clinic_id: clinicId,
      patient_id: null,
      member_code: "GYM-0003",
      name: "Rohan Verma",
      phone: "9826100003",
      email: null,
      emergency_contact: null,
      health_issue: null,
      gender: "male",
      dob: "1994-11-05",
      address: "MP Nagar, Bhopal",
      city: "Bhopal",
      goal: "strength",
      source: "referral",
      status: "active",
      photo_url: null,
      joined_on: addDaysIso(today, -40),
      created_at: nowIso,
    },
    {
      id: "52000000-0000-4000-8000-000000000004",
      clinic_id: clinicId,
      patient_id: null,
      member_code: "GYM-0004",
      name: "Kabir Jain",
      phone: "9826100004",
      email: null,
      emergency_contact: null,
      health_issue: null,
      gender: "male",
      dob: "1999-01-18",
      address: "Shahpura, Bhopal",
      city: "Bhopal",
      goal: "fitness",
      source: "walk_in",
      status: "frozen",
      photo_url: null,
      joined_on: addDaysIso(today, -95),
      created_at: nowIso,
    },
    {
      id: "52000000-0000-4000-8000-000000000005",
      clinic_id: clinicId,
      patient_id: null,
      member_code: "GYM-0005",
      name: "Neha Rajput",
      phone: "9826100005",
      email: "neha@example.com",
      emergency_contact: null,
      health_issue: null,
      gender: "female",
      dob: "1995-07-08",
      address: "New Market, Bhopal",
      city: "Bhopal",
      goal: "toning",
      source: "google",
      status: "active",
      photo_url: null,
      joined_on: addDaysIso(today, -15),
      created_at: nowIso,
    },
  ];

  const subscriptions: GymSubscriptionRow[] = [
    {
      id: "53000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      member_id: members[0].id,
      plan_id: plans[1].id,
      plan_name: plans[1].name,
      renewed_from_id: null,
      start_date: addDaysIso(today, -65),
      end_date: addDaysIso(today, 25),
      status: "ongoing",
      created_at: nowIso,
    },
    {
      id: "53000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      member_id: members[1].id,
      plan_id: plans[0].id,
      plan_name: plans[0].name,
      renewed_from_id: null,
      start_date: addDaysIso(today, -26),
      end_date: addDaysIso(today, 4),
      status: "expiring",
      created_at: nowIso,
    },
    {
      id: "53000000-0000-4000-8000-000000000003",
      clinic_id: clinicId,
      member_id: members[2].id,
      plan_id: plans[0].id,
      plan_name: plans[0].name,
      renewed_from_id: null,
      start_date: addDaysIso(today, -40),
      end_date: addDaysIso(today, -10),
      status: "expired",
      created_at: nowIso,
    },
    {
      id: "53000000-0000-4000-8000-000000000004",
      clinic_id: clinicId,
      member_id: members[3].id,
      plan_id: plans[2].id,
      plan_name: plans[2].name,
      renewed_from_id: null,
      start_date: addDaysIso(today, -95),
      end_date: addDaysIso(today, 85),
      status: "frozen",
      created_at: nowIso,
    },
    {
      id: "53000000-0000-4000-8000-000000000005",
      clinic_id: clinicId,
      member_id: members[4].id,
      plan_id: plans[3].id,
      plan_name: plans[3].name,
      renewed_from_id: null,
      start_date: addDaysIso(today, -15),
      end_date: addDaysIso(today, 15),
      status: "ongoing",
      created_at: nowIso,
    },
  ];

  const invoices: GymInvoiceRow[] = [
    {
      id: "54000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      member_id: members[0].id,
      subscription_id: subscriptions[0].id,
      number: "INV-2026-0001",
      issue_date: addDaysIso(today, -10),
      due_date: addDaysIso(today, -10),
      subtotal: 3200,
      discount_amount: 200,
      discount_note: "Early renewal",
      tax_amount: 0,
      total_amount: 3000,
      paid_amount: 3000,
      due_amount: 0,
      status: "paid",
      created_at: nowIso,
    },
    {
      id: "54000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      member_id: members[4].id,
      subscription_id: subscriptions[4].id,
      number: "INV-2026-0002",
      issue_date: addDaysIso(today, -5),
      due_date: addDaysIso(today, 5),
      subtotal: 6500,
      discount_amount: 0,
      discount_note: null,
      tax_amount: 0,
      total_amount: 6500,
      paid_amount: 4000,
      due_amount: 2500,
      status: "partial",
      created_at: nowIso,
    },
    {
      id: "54000000-0000-4000-8000-000000000003",
      clinic_id: clinicId,
      member_id: members[1].id,
      subscription_id: subscriptions[1].id,
      number: "INV-2026-0003",
      issue_date: addDaysIso(today, -12),
      due_date: addDaysIso(today, -2),
      subtotal: 1500,
      discount_amount: 0,
      discount_note: null,
      tax_amount: 0,
      total_amount: 1500,
      paid_amount: 0,
      due_amount: 1500,
      status: "overdue",
      created_at: nowIso,
    },
  ];

  const transactions: GymTransactionRow[] = [
    {
      id: "55000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      invoice_id: invoices[0].id,
      amount: 3000,
      method: "upi",
      reference_no: "UPI-409182",
      notes: "Paid at desk",
      paid_at: nowIso,
      created_at: nowIso,
    },
    {
      id: "55000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      invoice_id: invoices[1].id,
      amount: 4000,
      method: "cash",
      reference_no: null,
      notes: "Advance PT fee",
      paid_at: nowIso,
      created_at: nowIso,
    },
  ];

  const enquiries: GymEnquiryRow[] = [
    {
      id: "56000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      name: "Aditya Sharma",
      phone: "9826200011",
      email: null,
      gender: "male",
      goal: "fat_loss",
      source: "instagram",
      interested_plan_id: plans[1].id,
      enquiry_date: addDaysIso(today, -1),
      start_by: addDaysIso(today, 2),
      status: "trial",
      converted_member_id: null,
      notes: "Booked 6 PM trial workout",
      created_at: nowIso,
    },
    {
      id: "56000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      name: "Pooja Soni",
      phone: "9826200022",
      email: "pooja@example.com",
      gender: "female",
      goal: "fitness",
      source: "walk_in",
      interested_plan_id: plans[0].id,
      enquiry_date: today,
      start_by: addDaysIso(today, 3),
      status: "lead",
      converted_member_id: null,
      notes: "Asked for morning ladies batch timing",
      created_at: nowIso,
    },
  ];

  const followUps: GymFollowUpRow[] = [
    {
      id: "57000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      enquiry_id: enquiries[0].id,
      due_date: today,
      method: "whatsapp",
      outcome: null,
      done: false,
      done_at: null,
      created_at: nowIso,
    },
  ];

  const attendances: GymAttendanceRow[] = [
    {
      id: "58000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      member_id: members[0].id,
      subscription_id: subscriptions[0].id,
      visited_on: today,
      checked_in_at: nowIso,
      created_at: nowIso,
    },
    {
      id: "58000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      member_id: members[4].id,
      subscription_id: subscriptions[4].id,
      visited_on: today,
      checked_in_at: nowIso,
      created_at: nowIso,
    },
    {
      id: "58000000-0000-4000-8000-000000000003",
      clinic_id: clinicId,
      member_id: members[1].id,
      subscription_id: subscriptions[1].id,
      visited_on: addDaysIso(today, -11),
      checked_in_at: new Date(Date.now() - 11 * 86400_000).toISOString(),
      created_at: nowIso,
    },
  ];

  const expenses: GymExpenseRow[] = [
    {
      id: "59000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      name: "Gym Floor Rent",
      category: "Rent",
      vendor: "Arera Commercial Plaza",
      amount: 35000,
      expense_date: addDaysIso(today, -3),
      due_date: addDaysIso(today, -3),
      payment_method: "bank_transfer",
      status: "paid",
      paid_at: nowIso,
      notes: "Monthly rent",
      created_at: nowIso,
    },
    {
      id: "59000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      name: "MP Electricity Board Bill",
      category: "Utilities",
      vendor: "MPMKVVCL",
      amount: 8400,
      expense_date: today,
      due_date: addDaysIso(today, 4),
      payment_method: "upi",
      status: "pending",
      paid_at: null,
      notes: "AC & treadmills",
      created_at: nowIso,
    },
  ];

  const staff: GymStaffRow[] = [
    {
      id: "5a000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      name: "Vikrant Singh",
      phone: "9826300001",
      role: "trainer",
      shift: "Morning 6 AM - 12 PM",
      monthly_salary: 22000,
      joined_on: addDaysIso(today, -200),
      is_active: true,
      created_at: nowIso,
    },
    {
      id: "5a000000-0000-4000-8000-000000000002",
      clinic_id: clinicId,
      name: "Ritika Dubey",
      phone: "9826300002",
      role: "receptionist",
      shift: "Evening 4 PM - 10 PM",
      monthly_salary: 14000,
      joined_on: addDaysIso(today, -120),
      is_active: true,
      created_at: nowIso,
    },
  ];

  const staffAttendances: GymStaffAttendanceRow[] = [
    {
      id: "5b000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      staff_id: staff[0].id,
      work_date: today,
      checked_in_at: nowIso,
      checked_out_at: null,
      status: "present",
      created_at: nowIso,
    },
  ];

  const staffLeaves: GymStaffLeaveRow[] = [
    {
      id: "5c000000-0000-4000-8000-000000000001",
      clinic_id: clinicId,
      staff_id: staff[1].id,
      leave_type: "casual",
      start_date: addDaysIso(today, 3),
      end_date: addDaysIso(today, 4),
      reason: "Family function",
      status: "pending",
      created_at: nowIso,
    },
  ];

  const settings: GymSettingsRow = {
    clinic_id: clinicId,
    invoice_prefix: "INV",
    gst_percent: 0,
    expiring_soon_days: 7,
    inactive_member_days: 7,
    gym_timings: "Mon-Sat 6 AM - 10 PM, Sun 7 AM - 12 PM",
    updated_at: nowIso,
  };

  return {
    services,
    plans,
    members,
    subscriptions,
    invoices,
    transactions,
    enquiries,
    followUps,
    attendances,
    expenses,
    staff,
    staffAttendances,
    staffLeaves,
    settings,
    memberSeq: 5,
    invoiceSeq: 3,
  };
}

const g = globalThis as typeof globalThis & {
  __gymPreviewState?: GymPreviewState;
};

export function getGymPreviewStore(): GymPreviewState {
  if (!g.__gymPreviewState) {
    g.__gymPreviewState = createGymSeedState();
  }
  return g.__gymPreviewState;
}
