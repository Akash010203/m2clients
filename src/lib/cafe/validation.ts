import { z } from "zod";
import { indianPhoneSchema, normalizeIndianPhone } from "@/lib/validation";

export const cafeProductSchema = z.object({
  sku: z.string().trim().max(24).optional().nullable(),
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(50).default("Coffee"),
  price_inr: z.coerce.number().positive().max(100000),
  stock_qty: z.coerce.number().int().min(0).max(100000).default(50),
  is_veg: z.boolean().default(true),
  is_active: z.boolean().default(true),
});

export const cafeTableSchema = z.object({
  zone: z.string().trim().min(2).max(50).default("Main Floor"),
  label: z.string().trim().min(1).max(30),
  capacity: z.coerce.number().int().min(1).max(24).default(4),
});

export const cafeCreateOrderSchema = z.object({
  order_type: z.enum(["dine_in", "takeaway"]).default("dine_in"),
  table_id: z.string().uuid().optional().nullable().or(z.literal("")),
  table_label: z.string().trim().max(30).optional().nullable(),
  customer_name: z.string().trim().max(100).optional().nullable(),
  customer_phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = normalizeIndianPhone(v);
      if (!n) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter a valid 10-digit Indian mobile number or leave blank",
        });
        return z.NEVER;
      }
      return n;
    }),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(100),
      })
    )
    .min(1, "Add at least one item to the order"),
  discount_amount: z.coerce.number().min(0).max(100000).default(0),
  redeem_points: z.coerce.number().int().min(0).max(100000).default(0),
  gst_rate: z.coerce.number().min(0).max(28).default(18),
  notes: z.string().trim().max(300).optional().nullable(),
  pay_now: z.boolean().default(false),
  payment_method: z.enum(["cash", "upi", "card", "split"]).optional(),
  amount_tendered: z.coerce.number().min(0).max(500000).optional(),
  cash_paid: z.coerce.number().min(0).max(500000).optional(),
  upi_paid: z.coerce.number().min(0).max(500000).optional(),
  card_paid: z.coerce.number().min(0).max(500000).optional(),
});

export const cafeOrderPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("kitchen"),
    orderId: z.string().uuid(),
    kitchen_status: z.enum(["pending", "preparing", "ready", "served", "cancelled"]),
  }),
  z.object({
    action: z.literal("pay"),
    orderId: z.string().uuid(),
    payment_method: z.enum(["cash", "upi", "card", "split"]),
    amount_tendered: z.coerce.number().min(0).max(500000).default(0),
    cash_paid: z.coerce.number().min(0).max(500000).default(0),
    upi_paid: z.coerce.number().min(0).max(500000).default(0),
    card_paid: z.coerce.number().min(0).max(500000).default(0),
  }),
  z.object({
    action: z.literal("refund"),
    orderId: z.string().uuid(),
  }),
]);

export const cafeShiftActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("open"),
    cashier_name: z.string().trim().min(2).max(80).default("Cashier"),
    opening_float: z.coerce.number().min(0).max(500000),
    notes: z.string().trim().max(240).optional().nullable(),
  }),
  z.object({
    action: z.literal("drawer_entry"),
    shiftId: z.string().uuid(),
    entry_type: z.enum(["cash_in", "cash_out"]),
    amount: z.coerce.number().positive().max(500000),
    reason: z.string().trim().min(2).max(160),
  }),
  z.object({
    action: z.literal("close"),
    shiftId: z.string().uuid(),
    closing_counted: z.coerce.number().min(0).max(500000),
    notes: z.string().trim().max(240).optional().nullable(),
  }),
]);

export const cafeCustomerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: indianPhoneSchema,
});

/**
 * Server-authoritative Cafe-POS math:
 * - Discount clamped to subtotal
 * - Loyalty Earn XOR Redeem:
 *     redeem > 0 -> 0 earned (1 pt = ₹1 off)
 *     redeem == 0 & hasCustomer -> floor(10% of total) earned
 * - GST split equally into CGST + SGST (default 18% = 9% + 9%)
 */
export function calculateCafeOrderTotals(params: {
  subtotal: number;
  discountAmount: number;
  requestedRedeemPoints: number;
  availablePoints: number;
  hasCustomer: boolean;
  gstRate: number;
}) {
  const subtotal = Math.max(0, round2(params.subtotal));
  const discountAmount = Math.min(subtotal, Math.max(0, round2(params.discountAmount)));
  const afterDiscount = Math.max(0, round2(subtotal - discountAmount));
  const pointsRedeemed = params.hasCustomer
    ? Math.min(
        Math.floor(afterDiscount),
        Math.max(0, Math.floor(params.requestedRedeemPoints)),
        Math.max(0, Math.floor(params.availablePoints))
      )
    : 0;
  const taxable = Math.max(0, round2(afterDiscount - pointsRedeemed));
  const gstRate = Math.max(0, Math.min(28, params.gstRate));
  const totalTax = round2((taxable * gstRate) / 100);
  const cgstAmount = round2(totalTax / 2);
  const sgstAmount = round2(totalTax - cgstAmount);
  const totalAmount = round2(taxable + totalTax);

  // Earn XOR Redeem rule from R204570/Cafe-POS
  const pointsEarned =
    params.hasCustomer && pointsRedeemed === 0
      ? Math.floor(totalAmount * 0.1)
      : 0;

  return {
    subtotal,
    discountAmount,
    pointsRedeemed,
    pointsEarned,
    gstRate,
    cgstAmount,
    sgstAmount,
    totalAmount,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatCafeInr(amount: number): string {
  return `₹${round2(amount).toLocaleString("en-IN", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function parseCafeMaxSeq(codes: string[]): number {
  let max = 0;
  for (const code of codes) {
    const m = /(\d+)$/.exec(code);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max;
}
