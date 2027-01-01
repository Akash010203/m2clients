import { z } from "zod";

/**
 * Normalizes any Indian mobile phone input into a clean 10-digit string starting with 6-9.
 * Strips spaces, hyphens, parentheses, leading +91, 91 (if 12 digits), or 0 (if 11 digits).
 */
export function normalizeIndianPhone(raw: string): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");

  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (/^[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  return null;
}

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const normalized = normalizeIndianPhone(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-digit Indian mobile number (starts with 6-9)",
      });
      return z.NEVER;
    }
    return normalized;
  });

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function slugifyBusinessName(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(64, "Slug must be at most 64 characters")
  .regex(
    slugRegex,
    "Use lowercase letters, numbers, and single hyphens only (e.g., brew-house-bhopal)"
  );

export function isUuid(value: string): boolean {
  return uuidRegex.test(value);
}

export const httpUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid URL starting with https:// or http://")
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL must use https:// or http://" }
  );

export const createVisitSchema = z.object({
  phone: indianPhoneSchema,
  name: z.string().trim().min(2, "Patient name is required").max(100),
  petName: z.string().trim().max(80).optional().nullable(),
  language: z.enum(["hi", "en"]).default("en"),
  treatmentTag: z.string().trim().min(1).max(64),
  treatmentLabel: z.string().trim().min(1).max(120),
  visitDate: z.string().regex(isoDateRegex, "Invalid visit date").optional(),
  nextDueDate: z
    .string()
    .regex(isoDateRegex, "Invalid next due date")
    .optional()
    .nullable(),
  sendFeedback: z.boolean().default(true),
  consentRequired: z.boolean().default(false),
});

export const updateRecallSchema = z.object({
  action: z.enum(["visited", "snooze_7d", "cancel", "log_manual_wa"]),
});

export const consentSubmitSchema = z.object({
  agreedTreatment: z.literal(true, {
    errorMap: () => ({
      message: "Treatment and reminder consent must be explicitly checked",
    }),
  }),
  agreedPhotos: z.boolean().default(false),
  signatureDataUrl: z
    .string()
    .startsWith("data:image/png;base64,", "Signature must be a valid PNG image")
    .max(700_000, "Signature image is too large (max ~500 KB)")
    .refine((val) => val.length > 200, "Please draw your signature before submitting"),
});

export const feedbackSubmitSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().nullable(),
});

export const staticQrFeedbackSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional().nullable(),
    customerName: z.string().trim().max(100).optional().nullable(),
    customerPhone: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val, ctx) => {
        if (!val) return null;
        const normalized = normalizeIndianPhone(val);
        if (!normalized) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Enter a valid 10-digit Indian mobile number or leave blank",
          });
          return z.NEVER;
        }
        return normalized;
      }),
    tableOrRef: z.string().trim().max(60).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.rating <= 3 && (!data.comment || data.comment.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["comment"],
        message: "Please tell us briefly what went wrong",
      });
    }
  });

const clinicConfigBaseSchema = z.object({
  clerk_org_id: z.string().trim().min(3, "Clerk Organization ID is required").max(128),
  slug: slugSchema.optional().nullable().or(z.literal("")),
  name: z.string().trim().min(2, "Business name is required").max(120),
  specialty: z.enum(["dental", "vet", "physio", "gym", "salon", "cafe"]),
  city: z.string().trim().min(2).max(80).default("Bhopal"),
  logo_url: httpUrlSchema.optional().nullable().or(z.literal("")),
  doctor_name: z.string().trim().min(2, "Doctor / Manager name is required").max(100),
  doctor_whatsapp: indianPhoneSchema,
  google_review_url: httpUrlSchema.optional().nullable().or(z.literal("")),
  clinic_timings_text: z.string().trim().max(300).optional().nullable(),
  clinic_address_text: z.string().trim().max(400).optional().nullable(),
  whatsapp_mode: z.enum(["manual_link", "fast2sms"]).default("manual_link"),
  ai_auto_reply_enabled: z.boolean().default(false),
  fast2sms_phone_number_id: z.string().trim().max(120).optional().nullable(),
  tpl_recall_id: z.string().trim().max(120).optional().nullable(),
  tpl_feedback_id: z.string().trim().max(120).optional().nullable(),
  tpl_consent_id: z.string().trim().max(120).optional().nullable(),
  tpl_doctor_alert_id: z.string().trim().max(120).optional().nullable(),
  tpl_weekly_digest_id: z.string().trim().max(120).optional().nullable(),
  monthly_msg_cap: z.number().int().min(50).max(50000).default(1500),
  messaging_enabled: z.boolean().default(true),
  management_enabled: z.boolean().default(false),
  cashier_enabled: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export const clinicConfigSchema = clinicConfigBaseSchema.superRefine(
  (data, ctx) => {
    if (!data.messaging_enabled && !data.management_enabled && !data.cashier_enabled) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["messaging_enabled"],
        message: "Enable at least one module",
      });
    }
    if (data.specialty !== "cafe") return;
    if (!data.slug || !data.slug.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["slug"],
        message: "Public Table QR Slug is compulsory for cafes",
      });
    }
    if (!data.google_review_url || !data.google_review_url.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["google_review_url"],
        message: "Google Review URL is compulsory for cafes",
      });
    }
  }
);

export const clinicPatchSchema = clinicConfigBaseSchema
  .omit({ clerk_org_id: true })
  .partial();

export const ocrRowSchema = z.object({
  phone: z.string().trim(),
  name: z.string().trim().min(1).max(100),
  petName: z.string().trim().max(80).optional().nullable(),
  treatmentTag: z.string().trim().min(1).max(64).default("CUSTOM"),
  treatmentLabel: z.string().trim().min(1).max(120),
  visitDate: z.string().regex(isoDateRegex).optional().nullable(),
  nextDueDate: z.string().regex(isoDateRegex).optional().nullable(),
  language: z.enum(["hi", "en"]).default("en"),
  confidence: z.enum(["high", "medium", "low"]).default("medium"),
});

export const batchImportSchema = z.object({
  clinicId: z.string().uuid("Valid clinicId is required"),
  rows: z
    .array(
      z.object({
        phone: indianPhoneSchema,
        name: z.string().trim().min(1).max(100),
        petName: z.string().trim().max(80).optional().nullable(),
        treatmentTag: z.string().trim().min(1).max(64).default("CUSTOM"),
        treatmentLabel: z.string().trim().min(1).max(120),
        visitDate: z.string().regex(isoDateRegex).optional().nullable(),
        nextDueDate: z.string().regex(isoDateRegex).optional().nullable(),
        language: z.enum(["hi", "en"]).default("en"),
      })
    )
    .min(1, "At least one row is required")
    .max(200, "Maximum 200 rows per batch"),
});

export const patientReplyAiSchema = z.object({
  intent: z.enum([
    "confirm",
    "reschedule",
    "clinic_faq",
    "opt_out",
    "medical_distress",
    "other",
  ]),
  extracted_date_time: z.string().trim().max(120).nullable().default(null),
  reply_text: z.string().trim().min(1).max(400),
  confidence: z.number().min(0).max(1).default(0.7),
});

export type CreateVisitInput = z.infer<typeof createVisitSchema>;
export type ConsentSubmitInput = z.infer<typeof consentSubmitSchema>;
export type FeedbackSubmitInput = z.infer<typeof feedbackSubmitSchema>;
export type StaticQrFeedbackInput = z.infer<typeof staticQrFeedbackSchema>;
export type ClinicConfigInput = z.infer<typeof clinicConfigSchema>;
export type ExtractedRegisterRow = z.infer<typeof ocrRowSchema>;
export type PatientReplyAiResult = z.infer<typeof patientReplyAiSchema>;
