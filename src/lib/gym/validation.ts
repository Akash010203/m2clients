import { z } from "zod";
import { indianPhoneSchema } from "@/lib/validation";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date");

export const gymServiceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).optional().nullable(),
  is_active: z.boolean().default(true),
});

export const gymPlanSchema = z.object({
  service_id: z.string().uuid().optional().nullable(),
  code: z.string().trim().max(32).optional().nullable(),
  name: z.string().trim().min(2).max(100),
  duration_days: z.coerce.number().int().min(1).max(1825),
  fee_inr: z.coerce.number().min(0).max(500000),
  admission_fee_inr: z.coerce.number().min(0).max(100000).default(0),
  description: z.string().trim().max(300).optional().nullable(),
  is_active: z.boolean().default(true),
});

export const gymEnrollMemberSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: indianPhoneSchema,
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  emergency_contact: z.string().trim().max(40).optional().nullable(),
  health_issue: z.string().trim().max(300).optional().nullable(),
  gender: z.enum(["male", "female", "other"]).default("male"),
  dob: isoDate.optional().nullable().or(z.literal("")),
  address: z.string().trim().max(300).optional().nullable(),
  goal: z.string().trim().max(80).default("fitness"),
  source: z.string().trim().max(60).default("walk_in"),
  plan_id: z.string().uuid().optional().nullable(),
  start_date: isoDate.optional(),
  discount_amount: z.coerce.number().min(0).max(200000).default(0),
  discount_note: z.string().trim().max(120).optional().nullable(),
  initial_payment: z.coerce.number().min(0).max(500000).default(0),
  payment_method: z.enum(["cash", "upi", "card", "bank_transfer"]).default("upi"),
  reference_no: z.string().trim().max(80).optional().nullable(),
});

export const gymMemberActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("renew"),
    memberId: z.string().uuid(),
    planId: z.string().uuid(),
    startDate: isoDate.optional(),
    discountAmount: z.coerce.number().min(0).default(0),
    discountNote: z.string().trim().max(120).optional().nullable(),
    initialPayment: z.coerce.number().min(0).default(0),
    paymentMethod: z.enum(["cash", "upi", "card", "bank_transfer"]).default("upi"),
  }),
  z.object({
    action: z.literal("freeze"),
    memberId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("resume"),
    memberId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("deactivate"),
    memberId: z.string().uuid(),
  }),
]);

export const gymCheckInSchema = z.object({
  memberId: z.string().uuid().optional(),
  query: z.string().trim().max(80).optional(),
});

export const gymRecordPaymentSchema = z.object({
  action: z.literal("pay"),
  invoiceId: z.string().uuid(),
  amount: z.coerce.number().positive().max(500000),
  method: z.enum(["cash", "upi", "card", "bank_transfer"]).default("upi"),
  reference_no: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(200).optional().nullable(),
});

export const gymCancelInvoiceSchema = z.object({
  action: z.literal("cancel"),
  invoiceId: z.string().uuid(),
});

export const gymManualInvoiceSchema = z
  .object({
    memberId: z.string().uuid().optional().nullable(),
    customer_name: z.string().trim().min(2, "Enter customer / member name").max(100).optional().nullable(),
    customer_phone: indianPhoneSchema.optional().nullable(),
    subtotal: z.coerce.number().positive().max(500000),
    discount_amount: z.coerce.number().min(0).default(0),
    discount_note: z.string().trim().max(120).optional().nullable(),
    due_date: isoDate.optional().nullable(),
    initial_payment: z.coerce.number().min(0).default(0),
    payment_method: z.enum(["cash", "upi", "card", "bank_transfer"]).default("upi"),
  })
  .superRefine((data, ctx) => {
    const hasExisting = Boolean(data.memberId);
    const hasManual = Boolean(data.customer_name && data.customer_phone);
    if (!hasExisting && !hasManual) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customer_name"],
        message: "Select an existing member OR type both Name and 10-digit Mobile Number",
      });
    }
  });

export const gymEnquiryCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: indianPhoneSchema,
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  gender: z.enum(["male", "female", "other"]).default("male"),
  goal: z.string().trim().max(80).default("weight_loss"),
  source: z.string().trim().max(60).default("walk_in"),
  interested_plan_id: z.string().uuid().optional().nullable(),
  start_by: isoDate.optional().nullable().or(z.literal("")),
  notes: z.string().trim().max(400).optional().nullable(),
  follow_up_date: isoDate.optional().nullable().or(z.literal("")),
  follow_up_method: z.enum(["call", "whatsapp", "walk_in"]).default("call"),
});

export const gymEnquiryPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("status"),
    enquiryId: z.string().uuid(),
    status: z.enum(["lead", "trial", "converted", "lost"]),
  }),
  z.object({
    action: z.literal("add_follow_up"),
    enquiryId: z.string().uuid(),
    due_date: isoDate,
    method: z.enum(["call", "whatsapp", "walk_in"]).default("call"),
    outcome: z.string().trim().max(240).optional().nullable(),
  }),
  z.object({
    action: z.literal("complete_follow_up"),
    followUpId: z.string().uuid(),
    outcome: z.string().trim().max(240).optional().nullable(),
  }),
  z.object({
    action: z.literal("convert"),
    enquiryId: z.string().uuid(),
    planId: z.string().uuid(),
    startDate: isoDate.optional(),
    discountAmount: z.coerce.number().min(0).default(0),
    initialPayment: z.coerce.number().min(0).default(0),
    paymentMethod: z.enum(["cash", "upi", "card", "bank_transfer"]).default("upi"),
  }),
]);

export const gymExpenseSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60).default("Rent"),
  vendor: z.string().trim().max(100).optional().nullable(),
  amount: z.coerce.number().positive().max(5000000),
  expense_date: isoDate.optional(),
  due_date: isoDate.optional().nullable().or(z.literal("")),
  payment_method: z.enum(["cash", "upi", "card", "bank_transfer"]).default("upi"),
  status: z.enum(["pending", "paid", "overdue"]).default("paid"),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const gymStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: indianPhoneSchema,
  role: z.enum(["trainer", "manager", "receptionist", "cleaner"]).default("trainer"),
  shift: z.string().trim().max(60).optional().nullable(),
  monthly_salary: z.coerce.number().min(0).max(500000).default(0),
  joined_on: isoDate.optional(),
});

export const gymStaffActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("check_in"),
    staffId: z.string().uuid(),
    status: z.enum(["present", "late", "half_day"]).default("present"),
  }),
  z.object({
    action: z.literal("check_out"),
    staffId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("toggle_active"),
    staffId: z.string().uuid(),
    is_active: z.boolean(),
  }),
  z.object({
    action: z.literal("add_leave"),
    staffId: z.string().uuid(),
    leave_type: z.enum(["casual", "sick", "paid", "unpaid"]).default("casual"),
    start_date: isoDate,
    end_date: isoDate,
    reason: z.string().trim().max(240).optional().nullable(),
  }),
  z.object({
    action: z.literal("decide_leave"),
    leaveId: z.string().uuid(),
    status: z.enum(["approved", "rejected"]),
  }),
]);

export const gymSettingsSchema = z.object({
  invoice_prefix: z.string().trim().min(1).max(12).default("INV"),
  gst_percent: z.coerce.number().min(0).max(28).default(0),
  expiring_soon_days: z.coerce.number().int().min(1).max(60).default(7),
  inactive_member_days: z.coerce.number().int().min(2).max(60).default(7),
  gym_timings: z.string().trim().max(200).optional().nullable(),
});

/**
 * Computes invoice amounts cleanly (tax applied after discount).
 */
export function calculateInvoiceTotals(params: {
  subtotal: number;
  discountAmount: number;
  gstPercent: number;
  initialPayment: number;
  dueDate: string | null;
  todayIso: string;
}) {
  const subtotal = Math.max(0, round2(params.subtotal));
  const discountAmount = Math.min(subtotal, Math.max(0, round2(params.discountAmount)));
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = round2((taxable * Math.max(0, params.gstPercent)) / 100);
  const totalAmount = round2(taxable + taxAmount);
  const paidAmount = Math.min(totalAmount, Math.max(0, round2(params.initialPayment)));
  const dueAmount = round2(Math.max(0, totalAmount - paidAmount));

  let status: "issued" | "partial" | "paid" | "overdue" = "issued";
  if (dueAmount <= 0 && totalAmount > 0) status = "paid";
  else if (paidAmount > 0) status = "partial";
  else if (params.dueDate && params.dueDate < params.todayIso) status = "overdue";

  return { subtotal, discountAmount, taxAmount, totalAmount, paidAmount, dueAmount, status };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}
