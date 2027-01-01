export type Specialty =
  | "dental"
  | "vet"
  | "physio"
  | "gym"
  | "salon"
  | "cafe";
export type FeedbackSource = "visit_link" | "static_qr";
export type Language = "hi" | "en";
export type WhatsAppMode = "manual_link" | "fast2sms";
export type RecallStatus =
  | "pending"
  | "confirmed"
  | "reschedule_requested"
  | "completed"
  | "cancelled";

export type ConsentMethod = "web_signature" | "whatsapp_quick_reply";

export type MessageDirection = "outbound" | "inbound";
export type MessageCategory =
  | "utility_recall"
  | "utility_feedback"
  | "utility_consent"
  | "doctor_alert"
  | "weekly_digest"
  | "ai_service_reply"
  | "inbound_patient";

export type MessageStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "failed"
  | "manual_clicked"
  | "blocked_quota"
  | "blocked_optout";

export interface ClinicRow {
  id: string;
  clerk_org_id: string;
  slug: string | null;
  name: string;
  specialty: Specialty;
  city: string;
  logo_url: string | null;
  doctor_name: string;
  doctor_whatsapp: string;
  google_review_url: string | null;
  clinic_timings_text: string | null;
  clinic_address_text: string | null;
  whatsapp_mode: WhatsAppMode;
  ai_auto_reply_enabled: boolean;
  fast2sms_phone_number_id: string | null;
  tpl_recall_id: string | null;
  tpl_feedback_id: string | null;
  tpl_consent_id: string | null;
  tpl_doctor_alert_id: string | null;
  tpl_weekly_digest_id: string | null;
  monthly_msg_cap: number;
  messaging_enabled: boolean;
  management_enabled: boolean;
  cashier_enabled?: boolean;
  is_active: boolean;
  created_at: string;
}

export interface PatientRow {
  id: string;
  clinic_id: string;
  phone: string;
  name: string;
  pet_name: string | null;
  language: Language;
  whatsapp_opt_out: boolean;
  opt_out_at: string | null;
  created_at: string;
}

export interface VisitRecallRow {
  id: string;
  clinic_id: string;
  patient_id: string;
  treatment_tag: string;
  treatment_label: string;
  visit_date: string;
  next_due_date: string | null;
  status: RecallStatus;
  reschedule_note: string | null;
  reminded_7d_at: string | null;
  reminded_2d_at: string | null;
  reminded_0d_at: string | null;
  reminded_overdue_at: string | null;
  feedback_token: string | null;
  feedback_due_at: string | null;
  feedback_sent_at: string | null;
  consent_required: boolean;
  consent_token: string | null;
  completed_at: string | null;
  created_by_clerk_user_id: string | null;
  created_at: string;
}

export interface ConsentRow {
  id: string;
  clinic_id: string;
  patient_id: string;
  visit_id: string | null;
  method: ConsentMethod;
  procedure_name: string;
  notice_version: string;
  agreed_treatment: boolean;
  agreed_reminders: boolean;
  agreed_photos: boolean;
  pdf_storage_path: string | null;
  ip_address: string | null;
  user_agent: string | null;
  consented_at: string;
  withdrawn_at: string | null;
}

export interface FeedbackRow {
  id: string;
  clinic_id: string;
  visit_id: string | null;
  patient_id: string | null;
  rating: number;
  comment: string | null;
  routed_to_google: boolean;
  source?: FeedbackSource;
  customer_name?: string | null;
  customer_phone?: string | null;
  table_or_ref?: string | null;
  submitter_hash?: string | null;
  doctor_alerted_at: string | null;
  created_at: string;
}

export interface MessageLogRow {
  id: string;
  clinic_id: string;
  patient_id: string | null;
  direction: MessageDirection;
  channel_mode: WhatsAppMode;
  category: MessageCategory;
  fast2sms_request_id: string | null;
  status: MessageStatus;
  ai_intent: string | null;
  payload_preview: string | null;
  created_at: string;
}
