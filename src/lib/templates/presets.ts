import type { Language, Specialty } from "@/lib/types";

export interface TreatmentPreset {
  tag: string;
  label: string;
  defaultDays: number | null;
  defaultConsentRequired: boolean;
}

export const TREATMENT_PRESETS: Record<Specialty, TreatmentPreset[]> = {
  dental: [
    {
      tag: "RCT_CROWN",
      label: "RCT / Crown Sitting",
      defaultDays: 14,
      defaultConsentRequired: true,
    },
    {
      tag: "SCALING_6M",
      label: "Scaling & Polishing (6M)",
      defaultDays: 180,
      defaultConsentRequired: false,
    },
    {
      tag: "BRACES_CHECK",
      label: "Braces / Aligner Check",
      defaultDays: 30,
      defaultConsentRequired: false,
    },
    {
      tag: "EXTRACTION_CHECK",
      label: "Extraction Follow-up",
      defaultDays: 7,
      defaultConsentRequired: true,
    },
    {
      tag: "IMPLANT_STAGE2",
      label: "Implant Stage 2",
      defaultDays: 90,
      defaultConsentRequired: true,
    },
    {
      tag: "CUSTOM",
      label: "Custom Treatment",
      defaultDays: 7,
      defaultConsentRequired: false,
    },
  ],
  vet: [
    {
      tag: "PUPPY_BOOSTER",
      label: "Puppy / Kitten Booster Vaccine",
      defaultDays: 21,
      defaultConsentRequired: true,
    },
    {
      tag: "ANNUAL_RABIES",
      label: "Annual Rabies & 7-in-1 Vaccine",
      defaultDays: 365,
      defaultConsentRequired: false,
    },
    {
      tag: "DEWORMING",
      label: "Deworming Cycle",
      defaultDays: 90,
      defaultConsentRequired: false,
    },
    {
      tag: "VET_FOLLOWUP",
      label: "Post-Visit Vet Follow-up",
      defaultDays: 7,
      defaultConsentRequired: false,
    },
    {
      tag: "CUSTOM",
      label: "Custom Vet Care",
      defaultDays: 7,
      defaultConsentRequired: false,
    },
  ],
  physio: [
    {
      tag: "PHYSIO_SESSION",
      label: "Next Physio Session",
      defaultDays: 2,
      defaultConsentRequired: false,
    },
    {
      tag: "PHYSIO_WEEKLY",
      label: "Weekly Rehab Review",
      defaultDays: 7,
      defaultConsentRequired: false,
    },
    {
      tag: "PHYSIO_MONTHLY",
      label: "Monthly Mobility Check",
      defaultDays: 30,
      defaultConsentRequired: false,
    },
    {
      tag: "CUSTOM",
      label: "Custom Physiotherapy",
      defaultDays: 7,
      defaultConsentRequired: false,
    },
  ],
  gym: [
    {
      tag: "GYM_MONTHLY",
      label: "Monthly Membership",
      defaultDays: 30,
      defaultConsentRequired: true,
    },
    {
      tag: "GYM_QUARTERLY",
      label: "Quarterly Plan",
      defaultDays: 90,
      defaultConsentRequired: true,
    },
    {
      tag: "GYM_HALF_YEARLY",
      label: "Half-Yearly Plan",
      defaultDays: 180,
      defaultConsentRequired: true,
    },
    {
      tag: "GYM_PT_RENEWAL",
      label: "Personal Training Renewal",
      defaultDays: 30,
      defaultConsentRequired: false,
    },
    {
      tag: "CUSTOM",
      label: "Custom Date",
      defaultDays: 30,
      defaultConsentRequired: false,
    },
  ],
  salon: [
    {
      tag: "SALON_HAIR_GROOMING",
      label: "Hair / Grooming Follow-up",
      defaultDays: 30,
      defaultConsentRequired: false,
    },
    {
      tag: "SALON_SKIN_KERATIN",
      label: "Skin / Keratin Follow-up",
      defaultDays: 45,
      defaultConsentRequired: true,
    },
    {
      tag: "SALON_BRIDAL_PACKAGE",
      label: "Bridal / Package Sitting",
      defaultDays: 14,
      defaultConsentRequired: true,
    },
    {
      tag: "CUSTOM",
      label: "Custom Date",
      defaultDays: 30,
      defaultConsentRequired: false,
    },
  ],
  cafe: [],
};

/**
 * Returns today's date in YYYY-MM-DD format anchored to IST (Asia/Kolkata).
 */
export function todayIstIso(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

/**
 * Adds N days to an ISO YYYY-MM-DD date string safely in UTC.
 */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns integer day difference: (targetIso - baseIso).
 * Positive means targetIso is in the future; negative means overdue.
 */
export function diffDaysIso(targetIso: string, baseIso: string): number {
  const [ty, tm, td] = targetIso.split("-").map(Number);
  const [by, bm, bd] = baseIso.split("-").map(Number);
  const tMs = Date.UTC(ty, tm - 1, td);
  const bMs = Date.UTC(by, bm - 1, bd);
  return Math.round((tMs - bMs) / 86_400_000);
}

/**
 * Formats YYYY-MM-DD into Indian-friendly DD MMM YYYY (e.g., 14 Jan 2027).
 */
export function formatDateIndian(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export const DPDP_CONSENT_NOTICE: Record<
  Language,
  {
    title: string;
    subtitle: string;
    purposeHeading: string;
    purposeBody: string;
    withdrawalNotice: string;
    treatmentCheckboxLabel: string;
    photoCheckboxLabel: string;
    signaturePrompt: string;
    submitLabel: string;
  }
> = {
  hi: {
    title: "डिजिटल उपचार एवं रिमाइंडर सहमति (DPDP 2023)",
    subtitle: "कोई OTP नहीं — केवल आपका सुरक्षित डिजिटल हस्ताक्षर",
    purposeHeading: "डेटा उपयोग सूचना (DPDP Act 2023, धारा 6(1))",
    purposeBody:
      "क्लिनिक आपका नाम, मोबाइल नंबर और उपचार विवरण केवल आपके इलाज, अगली विज़िट के WhatsApp रिमाइंडर और फ़ॉलो-अप सेवा के लिए उपयोग करेगा। आपका डेटा किसी तीसरे पक्ष को नहीं बेचा जाएगा।",
    withdrawalNotice:
      "आप किसी भी समय WhatsApp पर 'STOP' भेजकर रिमाइंडर बंद कर सकते हैं और अपनी सहमति वापस ले सकते हैं।",
    treatmentCheckboxLabel:
      "मैं ऊपर लिखे उपचार/प्रक्रिया के लिए अपनी स्वेच्छा से सहमति देता/देती हूँ और WhatsApp फ़ॉलो-अप रिमाइंडर प्राप्त करने के लिए सहमत हूँ। (अनिवार्य)",
    photoCheckboxLabel:
      "वैकल्पिक: मैं क्लिनिक को उपचार से पहले/बाद की क्लिनिकल फ़ोटो सुरक्षित रिकॉर्ड या शिक्षा के लिए रखने की अनुमति देता/देती हूँ।",
    signaturePrompt: "कृपया नीचे बॉक्स में अपनी उंगली से हस्ताक्षर करें",
    submitLabel: "सहमति दर्ज करें व PDF रसीद पाएं",
  },
  en: {
    title: "Digital Treatment & Reminder Consent (DPDP 2023)",
    subtitle: "Zero OTP required — simple finger signature confirmation",
    purposeHeading: "Data Usage Notice (DPDP Act 2023, Section 6(1))",
    purposeBody:
      "The clinic collects your name, mobile number, and treatment details strictly to deliver your care, schedule follow-up WhatsApp reminders, and maintain your consent record. Your data is never sold to third parties.",
    withdrawalNotice:
      "You may withdraw reminder consent at any time by replying 'STOP' on WhatsApp.",
    treatmentCheckboxLabel:
      "I voluntarily consent to the procedure/treatment listed above and agree to receive follow-up care reminders on WhatsApp. (Required)",
    photoCheckboxLabel:
      "Optional: I permit the clinic to capture and store before/after clinical photographs for my treatment record.",
    signaturePrompt: "Please sign with your finger inside the box below",
    submitLabel: "Confirm Consent & Generate PDF Receipt",
  },
};
