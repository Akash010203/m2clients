import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { fast2smsProvider } from "@/lib/whatsapp/fast2sms";
import type {
  ClinicRow,
  MessageCategory,
  MessageStatus,
  PatientRow,
} from "@/lib/types";
import type { WhatsAppProvider } from "@/lib/whatsapp/types";

/**
 * Returns ISO start of the current calendar month in IST (Asia/Kolkata).
 */
export function startOfCurrentIstMonthIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${year}-${month}-01T00:00:00+05:30`;
}

/**
 * Counts billable outbound Fast2SMS messages sent by a clinic in the current calendar month.
 * Returns null if the quota query errors so dispatch callers can fail closed.
 */
export async function getClinicMonthlyOutboundCount(
  clinicId: string
): Promise<number | null> {
  const admin = getSupabaseAdmin();
  const monthStart = startOfCurrentIstMonthIso();

  const { count, error } = await admin
    .from("message_logs")
    .select("id", { count: "exact", head: true })
    .eq("clinic_id", clinicId)
    .eq("direction", "outbound")
    .eq("channel_mode", "fast2sms")
    .in("status", ["queued", "sent", "delivered"])
    .gte("created_at", monthStart);

  if (error) {
    console.error("[Quota count error]", error.message);
    return null;
  }
  return count ?? 0;
}

export interface DispatchOutcome {
  ok: boolean;
  status: MessageStatus;
  requestId: string | null;
  errorMessage?: string;
}

/**
 * Central outbound WhatsApp gateway enforcing:
 * 1. Patient opt-out (STOP) check
 * 2. Per-clinic calendar-month quota guardrail (monthly_msg_cap, default 1500)
 * 3. Fast2SMS dispatch + audit logging into message_logs
 */
export async function dispatchTemplateMessage(params: {
  clinic: ClinicRow;
  patient?: Pick<PatientRow, "id" | "phone" | "whatsapp_opt_out"> | null;
  overrideToPhone?: string;
  category: Exclude<MessageCategory, "inbound_patient">;
  templateId: string | null | undefined;
  variables: string[];
  payloadPreview: string;
  provider?: WhatsAppProvider;
}): Promise<DispatchOutcome> {
  const admin = getSupabaseAdmin();
  const provider = params.provider ?? fast2smsProvider;
  const toPhone = params.overrideToPhone ?? params.patient?.phone ?? "";

  // 1. Opt-out guardrail (does not block doctor_alert or weekly_digest to clinic doctor)
  if (
    params.patient?.whatsapp_opt_out &&
    params.category !== "doctor_alert" &&
    params.category !== "weekly_digest"
  ) {
    await admin.from("message_logs").insert({
      clinic_id: params.clinic.id,
      patient_id: params.patient.id,
      direction: "outbound",
      channel_mode: "fast2sms",
      category: params.category,
      status: "blocked_optout",
      payload_preview: params.payloadPreview.slice(0, 240),
    });
    return {
      ok: false,
      status: "blocked_optout",
      requestId: null,
      errorMessage: "Patient opted out of WhatsApp",
    };
  }

  // 2. Check clinic Fast2SMS readiness
  if (!params.clinic.fast2sms_phone_number_id || !params.templateId || !toPhone) {
    await admin.from("message_logs").insert({
      clinic_id: params.clinic.id,
      patient_id: params.patient?.id ?? null,
      direction: "outbound",
      channel_mode: "fast2sms",
      category: params.category,
      status: "failed",
      payload_preview: `Missing phone_number_id or templateId: ${params.payloadPreview}`.slice(
        0,
        240
      ),
    });
    return {
      ok: false,
      status: "failed",
      requestId: null,
      errorMessage: "Clinic Fast2SMS Phone Number ID or Template ID is missing",
    };
  }

  // 3. Monthly quota guardrail (fail closed if quota check errors)
  const usedCount = await getClinicMonthlyOutboundCount(params.clinic.id);
  if (usedCount === null) {
    return {
      ok: false,
      status: "failed",
      requestId: null,
      errorMessage: "Unable to verify clinic monthly quota",
    };
  }
  if (usedCount >= params.clinic.monthly_msg_cap) {
    await admin.from("message_logs").insert({
      clinic_id: params.clinic.id,
      patient_id: params.patient?.id ?? null,
      direction: "outbound",
      channel_mode: "fast2sms",
      category: params.category,
      status: "blocked_quota",
      payload_preview: `Quota cap (${params.clinic.monthly_msg_cap}) reached: ${params.payloadPreview}`.slice(
        0,
        240
      ),
    });
    return {
      ok: false,
      status: "blocked_quota",
      requestId: null,
      errorMessage: `Clinic monthly quota (${params.clinic.monthly_msg_cap}) reached`,
    };
  }

  // 4. Send via Fast2SMS provider
  const sendRes = await provider.sendTemplate({
    phoneNumberId: params.clinic.fast2sms_phone_number_id,
    templateId: params.templateId,
    toPhone10: toPhone,
    variables: params.variables,
  });

  const status: MessageStatus = sendRes.ok ? "sent" : "failed";

  await admin.from("message_logs").insert({
    clinic_id: params.clinic.id,
    patient_id: params.patient?.id ?? null,
    direction: "outbound",
    channel_mode: "fast2sms",
    category: params.category,
    fast2sms_request_id: sendRes.requestId,
    status,
    payload_preview: params.payloadPreview.slice(0, 240),
  });

  return {
    ok: sendRes.ok,
    status,
    requestId: sendRes.requestId,
    errorMessage: sendRes.errorMessage,
  };
}

/**
 * Dispatches an instant alert to clinic.doctor_whatsapp (1-3 star rating or medical distress).
 */
export async function sendDoctorAlert(params: {
  clinic: ClinicRow;
  patientId: string | null;
  patientName: string;
  patientPhone: string;
  reason: string;
}): Promise<DispatchOutcome> {
  return dispatchTemplateMessage({
    clinic: params.clinic,
    patient: null,
    overrideToPhone: params.clinic.doctor_whatsapp,
    category: "doctor_alert",
    templateId: params.clinic.tpl_doctor_alert_id,
    variables: [
      params.clinic.doctor_name,
      params.patientName,
      params.patientPhone,
      params.reason,
    ],
    payloadPreview: `Doctor alert (${params.patientName}): ${params.reason}`,
  });
}

/**
 * Sends a 24-hour customer service window session reply (used for guardrailed Hinglish replies).
 */
export async function dispatchSessionReply(params: {
  clinic: ClinicRow;
  patient: Pick<PatientRow, "id" | "phone" | "whatsapp_opt_out">;
  text: string;
  aiIntent: string;
  provider?: WhatsAppProvider;
}): Promise<DispatchOutcome> {
  const admin = getSupabaseAdmin();
  const provider = params.provider ?? fast2smsProvider;

  if (params.patient.whatsapp_opt_out) {
    return {
      ok: false,
      status: "blocked_optout",
      requestId: null,
      errorMessage: "Patient opted out",
    };
  }

  if (!params.clinic.fast2sms_phone_number_id) {
    return {
      ok: false,
      status: "failed",
      requestId: null,
      errorMessage: "Clinic Fast2SMS Phone Number ID missing",
    };
  }

  const usedCount = await getClinicMonthlyOutboundCount(params.clinic.id);
  if (usedCount === null) {
    return {
      ok: false,
      status: "failed",
      requestId: null,
      errorMessage: "Unable to verify clinic monthly quota",
    };
  }
  if (usedCount >= params.clinic.monthly_msg_cap) {
    await admin.from("message_logs").insert({
      clinic_id: params.clinic.id,
      patient_id: params.patient.id,
      direction: "outbound",
      channel_mode: "fast2sms",
      category: "ai_service_reply",
      status: "blocked_quota",
      ai_intent: params.aiIntent,
      payload_preview: params.text.slice(0, 240),
    });
    return {
      ok: false,
      status: "blocked_quota",
      requestId: null,
      errorMessage: "Clinic monthly quota reached",
    };
  }

  const sendRes = await provider.sendSessionReply({
    phoneNumberId: params.clinic.fast2sms_phone_number_id,
    toPhone10: params.patient.phone,
    text: params.text,
  });

  const status: MessageStatus = sendRes.ok ? "sent" : "failed";
  await admin.from("message_logs").insert({
    clinic_id: params.clinic.id,
    patient_id: params.patient.id,
    direction: "outbound",
    channel_mode: "fast2sms",
    category: "ai_service_reply",
    fast2sms_request_id: sendRes.requestId,
    status,
    ai_intent: params.aiIntent,
    payload_preview: params.text.slice(0, 240),
  });

  return {
    ok: sendRes.ok,
    status,
    requestId: sendRes.requestId,
    errorMessage: sendRes.errorMessage,
  };
}

/**
 * Executes async work in parallel batches using Promise.allSettled so Netlify's
 * 30-second scheduled function limit is never exceeded.
 */
export async function runInBatches<T>(
  items: T[],
  batchSize = 10,
  fn: (item: T) => Promise<void>
): Promise<{ total: number; succeeded: number; failed: number }> {
  let succeeded = 0;
  let failed = 0;
  const safeBatchSize = Math.max(1, batchSize);

  for (let i = 0; i < items.length; i += safeBatchSize) {
    const slice = items.slice(i, i + safeBatchSize);
    const results = await Promise.allSettled(slice.map((item) => fn(item)));
    for (const r of results) {
      if (r.status === "fulfilled") succeeded += 1;
      else failed += 1;
    }
  }

  return { total: items.length, succeeded, failed };
}
