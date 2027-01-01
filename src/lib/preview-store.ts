import crypto from "crypto";
import type {
  ClinicRow,
  ConsentRow,
  FeedbackRow,
  Language,
  PatientRow,
  RecallStatus,
  VisitRecallRow,
} from "@/lib/types";
import { addDaysIso, todayIstIso } from "@/lib/templates/presets";
import {
  PREVIEW_CAFE_CLINIC_ID,
  PREVIEW_CAFE_SLUG,
  PREVIEW_CLINIC_ID,
  PREVIEW_CONSENT_TOKEN,
  PREVIEW_FEEDBACK_TOKEN,
  PREVIEW_GYM_CLINIC_ID,
  PREVIEW_ORG_ID,
  PREVIEW_PHYSIO_CLINIC_ID,
  PREVIEW_USER_ID,
  PREVIEW_VET_CLINIC_ID,
} from "@/lib/preview";

interface PreviewStoreState {
  clinics: ClinicRow[];
  clinicUsage: Record<string, number>;
  patients: PatientRow[];
  visits: VisitRecallRow[];
  consents: ConsentRow[];
  consentPdfs: Record<string, Uint8Array>;
  feedback: FeedbackRow[];
}

function createSeedState(): PreviewStoreState {
  const today = todayIstIso();
  const nowIso = new Date().toISOString();

  const clinics: ClinicRow[] = [
    {
      id: PREVIEW_CLINIC_ID,
      clerk_org_id: PREVIEW_ORG_ID,
      slug: null,
      name: "SmileCare Dental Bhopal",
      specialty: "dental",
      city: "Bhopal",
      logo_url: null,
      doctor_name: "Dr. Ananya Verma",
      doctor_whatsapp: "9826011111",
      google_review_url: "https://g.page/r/preview-smilecare/review",
      clinic_timings_text: "Mon-Sat 10 AM - 8 PM, Sun Closed",
      clinic_address_text: "E-4 Arera Colony, Bhopal",
      whatsapp_mode: "manual_link",
      ai_auto_reply_enabled: false,
      fast2sms_phone_number_id: null,
      tpl_recall_id: null,
      tpl_feedback_id: null,
      tpl_consent_id: null,
      tpl_doctor_alert_id: null,
      tpl_weekly_digest_id: null,
      monthly_msg_cap: 1500,
      messaging_enabled: true,
      management_enabled: true,
      is_active: true,
      created_at: nowIso,
    },
    {
      id: PREVIEW_VET_CLINIC_ID,
      clerk_org_id: "org_preview_paws_bhopal",
      slug: null,
      name: "Paws & Care Vet Clinic",
      specialty: "vet",
      city: "Bhopal",
      logo_url: null,
      doctor_name: "Dr. Vikram Joshi",
      doctor_whatsapp: "9826022222",
      google_review_url: "https://g.page/r/preview-paws/review",
      clinic_timings_text: "Mon-Sun 9:30 AM - 8:30 PM",
      clinic_address_text: "Kolar Road, Bhopal",
      whatsapp_mode: "fast2sms",
      ai_auto_reply_enabled: true,
      fast2sms_phone_number_id: "100200300400",
      tpl_recall_id: "101",
      tpl_feedback_id: "102",
      tpl_consent_id: "103",
      tpl_doctor_alert_id: "104",
      tpl_weekly_digest_id: "105",
      monthly_msg_cap: 1500,
      messaging_enabled: true,
      management_enabled: true,
      is_active: true,
      created_at: nowIso,
    },
    {
      id: PREVIEW_PHYSIO_CLINIC_ID,
      clerk_org_id: "org_preview_flexfit_indore",
      slug: null,
      name: "FlexFit Physio Center",
      specialty: "physio",
      city: "Indore",
      logo_url: null,
      doctor_name: "Dr. Rohan Kulkarni",
      doctor_whatsapp: "9826033333",
      google_review_url: "https://g.page/r/preview-flexfit/review",
      clinic_timings_text: "Mon-Sat 8 AM - 7 PM",
      clinic_address_text: "Vijay Nagar, Indore",
      whatsapp_mode: "fast2sms",
      ai_auto_reply_enabled: false,
      fast2sms_phone_number_id: "500600700800",
      tpl_recall_id: "201",
      tpl_feedback_id: "202",
      tpl_consent_id: "203",
      tpl_doctor_alert_id: "204",
      tpl_weekly_digest_id: "205",
      monthly_msg_cap: 1500,
      messaging_enabled: true,
      management_enabled: false,
      is_active: true,
      created_at: nowIso,
    },
    {
      id: PREVIEW_CAFE_CLINIC_ID,
      clerk_org_id: "org_preview_brewhouse_bhopal",
      slug: PREVIEW_CAFE_SLUG,
      name: "Brew House Cafe Bhopal",
      specialty: "cafe",
      city: "Bhopal",
      logo_url: null,
      doctor_name: "Kabir Malhotra",
      doctor_whatsapp: "9826044444",
      google_review_url: "https://g.page/r/preview-brewhouse/review",
      clinic_timings_text: "Mon-Sun 9 AM - 11 PM",
      clinic_address_text: "10 No. Market, Arera Colony, Bhopal",
      whatsapp_mode: "manual_link",
      ai_auto_reply_enabled: false,
      fast2sms_phone_number_id: null,
      tpl_recall_id: null,
      tpl_feedback_id: null,
      tpl_consent_id: null,
      tpl_doctor_alert_id: null,
      tpl_weekly_digest_id: null,
      monthly_msg_cap: 1500,
      messaging_enabled: true,
      management_enabled: true,
      cashier_enabled: true,
      is_active: true,
      created_at: nowIso,
    },
    {
      id: PREVIEW_GYM_CLINIC_ID,
      clerk_org_id: "org_preview_ironpeak_bhopal",
      slug: null,
      name: "IronPeak Fitness Bhopal",
      specialty: "gym",
      city: "Bhopal",
      logo_url: null,
      doctor_name: "Coach Siddharth",
      doctor_whatsapp: "9826055555",
      google_review_url: "https://g.page/r/preview-ironpeak/review",
      clinic_timings_text: "Mon-Sat 6 AM - 10 PM, Sun 7 AM - 12 PM",
      clinic_address_text: "10 No. Market, Arera Colony, Bhopal",
      whatsapp_mode: "manual_link",
      ai_auto_reply_enabled: false,
      fast2sms_phone_number_id: null,
      tpl_recall_id: null,
      tpl_feedback_id: null,
      tpl_consent_id: null,
      tpl_doctor_alert_id: null,
      tpl_weekly_digest_id: null,
      monthly_msg_cap: 1500,
      messaging_enabled: true,
      management_enabled: true,
      is_active: true,
      created_at: nowIso,
    },
  ];

  const patients: PatientRow[] = [
    {
      id: "10000000-0000-4000-8000-000000000001",
      clinic_id: PREVIEW_CLINIC_ID,
      phone: "9826012345",
      name: "Rajesh Sharma",
      pet_name: null,
      language: "hi",
      whatsapp_opt_out: false,
      opt_out_at: null,
      created_at: nowIso,
    },
    {
      id: "10000000-0000-4000-8000-000000000002",
      clinic_id: PREVIEW_CLINIC_ID,
      phone: "9826054321",
      name: "Priya Verma",
      pet_name: null,
      language: "en",
      whatsapp_opt_out: false,
      opt_out_at: null,
      created_at: nowIso,
    },
    {
      id: "10000000-0000-4000-8000-000000000003",
      clinic_id: PREVIEW_CLINIC_ID,
      phone: "7898112233",
      name: "Amit Patel",
      pet_name: null,
      language: "hi",
      whatsapp_opt_out: false,
      opt_out_at: null,
      created_at: nowIso,
    },
    {
      id: "10000000-0000-4000-8000-000000000004",
      clinic_id: PREVIEW_CLINIC_ID,
      phone: "9826099887",
      name: "Meena Joshi",
      pet_name: null,
      language: "hi",
      whatsapp_opt_out: true,
      opt_out_at: nowIso,
      created_at: nowIso,
    },
  ];

  const visits: VisitRecallRow[] = [
    {
      id: "20000000-0000-4000-8000-000000000001",
      clinic_id: PREVIEW_CLINIC_ID,
      patient_id: patients[0].id,
      treatment_tag: "RCT_CROWN",
      treatment_label: "RCT / Crown Sitting",
      visit_date: addDaysIso(today, -14),
      next_due_date: today,
      status: "confirmed",
      reschedule_note: null,
      reminded_7d_at: nowIso,
      reminded_2d_at: nowIso,
      reminded_0d_at: null,
      reminded_overdue_at: null,
      feedback_token: PREVIEW_FEEDBACK_TOKEN,
      feedback_due_at: nowIso,
      feedback_sent_at: null,
      consent_required: true,
      consent_token: PREVIEW_CONSENT_TOKEN,
      completed_at: null,
      created_by_clerk_user_id: PREVIEW_USER_ID,
      created_at: nowIso,
    },
    {
      id: "20000000-0000-4000-8000-000000000002",
      clinic_id: PREVIEW_CLINIC_ID,
      patient_id: patients[1].id,
      treatment_tag: "EXTRACTION_CHECK",
      treatment_label: "Extraction Follow-up",
      visit_date: addDaysIso(today, -10),
      next_due_date: addDaysIso(today, -3),
      status: "reschedule_requested",
      reschedule_note: "Sir kal shaam 6 baje aa jaungi",
      reminded_7d_at: null,
      reminded_2d_at: nowIso,
      reminded_0d_at: nowIso,
      reminded_overdue_at: null,
      feedback_token: "demo-feedback-token-2",
      feedback_due_at: null,
      feedback_sent_at: nowIso,
      consent_required: true,
      consent_token: "demo-consent-token-2",
      completed_at: null,
      created_by_clerk_user_id: PREVIEW_USER_ID,
      created_at: nowIso,
    },
    {
      id: "20000000-0000-4000-8000-000000000003",
      clinic_id: PREVIEW_CLINIC_ID,
      patient_id: patients[2].id,
      treatment_tag: "BRACES_CHECK",
      treatment_label: "Braces / Aligner Check",
      visit_date: addDaysIso(today, -26),
      next_due_date: addDaysIso(today, 4),
      status: "pending",
      reschedule_note: null,
      reminded_7d_at: null,
      reminded_2d_at: null,
      reminded_0d_at: null,
      reminded_overdue_at: null,
      feedback_token: null,
      feedback_due_at: null,
      feedback_sent_at: null,
      consent_required: false,
      consent_token: null,
      completed_at: null,
      created_by_clerk_user_id: PREVIEW_USER_ID,
      created_at: nowIso,
    },
    {
      id: "20000000-0000-4000-8000-000000000004",
      clinic_id: PREVIEW_CLINIC_ID,
      patient_id: patients[3].id,
      treatment_tag: "SCALING_6M",
      treatment_label: "Scaling & Polishing (6M)",
      visit_date: addDaysIso(today, -180),
      next_due_date: addDaysIso(today, -1),
      status: "pending",
      reschedule_note: null,
      reminded_7d_at: null,
      reminded_2d_at: null,
      reminded_0d_at: null,
      reminded_overdue_at: null,
      feedback_token: null,
      feedback_due_at: null,
      feedback_sent_at: null,
      consent_required: false,
      consent_token: null,
      completed_at: null,
      created_by_clerk_user_id: PREVIEW_USER_ID,
      created_at: nowIso,
    },
  ];

  const consents: ConsentRow[] = [
    {
      id: "30000000-0000-4000-8000-000000000001",
      clinic_id: PREVIEW_CLINIC_ID,
      patient_id: patients[1].id,
      visit_id: visits[1].id,
      method: "whatsapp_quick_reply",
      procedure_name: "Extraction Follow-up",
      notice_version: "dpdp-v1-hi-en",
      agreed_treatment: true,
      agreed_reminders: true,
      agreed_photos: false,
      pdf_storage_path: `${PREVIEW_CLINIC_ID}/30000000-0000-4000-8000-000000000001.pdf`,
      ip_address: "127.0.0.1",
      user_agent: "Local Preview",
      consented_at: nowIso,
      withdrawn_at: null,
    },
  ];

  const feedback: FeedbackRow[] = [
    {
      id: "40000000-0000-4000-8000-000000000001",
      clinic_id: PREVIEW_CLINIC_ID,
      visit_id: visits[1].id,
      patient_id: patients[1].id,
      rating: 5,
      comment: "Very smooth visit and polite staff!",
      routed_to_google: true,
      doctor_alerted_at: null,
      created_at: nowIso,
    },
    {
      id: "40000000-0000-4000-8000-000000000002",
      clinic_id: PREVIEW_CAFE_CLINIC_ID,
      visit_id: null,
      patient_id: null,
      rating: 5,
      comment: "Amazing cold brew and super quick service!",
      routed_to_google: true,
      source: "static_qr",
      customer_name: "Ananya Verma",
      customer_phone: null,
      table_or_ref: "Table 2",
      submitter_hash: null,
      doctor_alerted_at: null,
      created_at: nowIso,
    },
    {
      id: "40000000-0000-4000-8000-000000000003",
      clinic_id: PREVIEW_CAFE_CLINIC_ID,
      visit_id: null,
      patient_id: null,
      rating: 2,
      comment: "Latte arrived lukewarm after waiting 20 minutes.",
      routed_to_google: false,
      source: "static_qr",
      customer_name: "Karan Tiwari",
      customer_phone: "9826077788",
      table_or_ref: "Table 6",
      submitter_hash: null,
      doctor_alerted_at: nowIso,
      created_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    },
  ];

  return {
    clinics,
    clinicUsage: {
      [PREVIEW_CLINIC_ID]: 312,
      [PREVIEW_VET_CLINIC_ID]: 1248,
      [PREVIEW_PHYSIO_CLINIC_ID]: 1442,
      [PREVIEW_CAFE_CLINIC_ID]: 86,
      [PREVIEW_GYM_CLINIC_ID]: 412,
    },
    patients,
    visits,
    consents,
    consentPdfs: {},
    feedback,
  };
}

const g = globalThis as typeof globalThis & {
  __clinicRecallPreviewStore?: PreviewStoreState;
};

export function getPreviewStore(): PreviewStoreState {
  if (!g.__clinicRecallPreviewStore) {
    g.__clinicRecallPreviewStore = createSeedState();
  }
  return g.__clinicRecallPreviewStore;
}

export function getPreviewPrimaryClinic(): ClinicRow {
  const store = getPreviewStore();
  return store.clinics[0];
}

export function previewLookupPatient(clinicId: string, phone: string) {
  const store = getPreviewStore();
  return (
    store.patients.find((p) => p.clinic_id === clinicId && p.phone === phone) ??
    null
  );
}

export function previewUpsertPatient(params: {
  clinicId: string;
  phone: string;
  name: string;
  petName?: string | null;
  language: Language;
}): PatientRow {
  const store = getPreviewStore();
  const existing = store.patients.find(
    (p) => p.clinic_id === params.clinicId && p.phone === params.phone
  );
  if (existing) {
    existing.name = params.name;
    existing.pet_name = params.petName ?? null;
    existing.language = params.language;
    return existing;
  }
  const created: PatientRow = {
    id: crypto.randomUUID(),
    clinic_id: params.clinicId,
    phone: params.phone,
    name: params.name,
    pet_name: params.petName ?? null,
    language: params.language,
    whatsapp_opt_out: false,
    opt_out_at: null,
    created_at: new Date().toISOString(),
  };
  store.patients.unshift(created);
  return created;
}

export function previewCreateVisit(params: {
  clinicId: string;
  patientId: string;
  treatmentTag: string;
  treatmentLabel: string;
  visitDate: string;
  nextDueDate: string | null;
  feedbackToken: string | null;
  feedbackDueAt: string | null;
  consentRequired: boolean;
  consentToken: string | null;
  createdBy: string;
}): VisitRecallRow {
  const store = getPreviewStore();
  const visit: VisitRecallRow = {
    id: crypto.randomUUID(),
    clinic_id: params.clinicId,
    patient_id: params.patientId,
    treatment_tag: params.treatmentTag,
    treatment_label: params.treatmentLabel,
    visit_date: params.visitDate,
    next_due_date: params.nextDueDate,
    status: "pending" as RecallStatus,
    reschedule_note: null,
    reminded_7d_at: null,
    reminded_2d_at: null,
    reminded_0d_at: null,
    reminded_overdue_at: null,
    feedback_token: params.feedbackToken,
    feedback_due_at: params.feedbackDueAt,
    feedback_sent_at: null,
    consent_required: params.consentRequired,
    consent_token: params.consentToken,
    completed_at: null,
    created_by_clerk_user_id: params.createdBy,
    created_at: new Date().toISOString(),
  };
  store.visits.unshift(visit);
  return visit;
}
