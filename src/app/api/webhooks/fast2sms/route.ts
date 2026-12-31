import crypto from "crypto";
import { NextResponse } from "next/server";
import { verifyQuerySecret } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { normalizeIndianPhone } from "@/lib/validation";
import { generateConsentPdf } from "@/lib/pdf/consent-pdf";
import { classifyPatientReply } from "@/lib/ai/groq";
import {
  dispatchSessionReply,
  sendDoctorAlert,
} from "@/lib/whatsapp/dispatcher";
import type { ClinicRow, Language, PatientRow } from "@/lib/types";

export const dynamic = "force-dynamic";

interface Fast2SmsWebhookPayload {
  // Fast2SMS Standard Webhook discriminator
  webhook_type?: string;
  // Delivery status webhook shape
  request_id?: string;
  message_id?: string;
  status?: string;
  // Inbound message / quick reply shape (Standard + legacy aliases)
  phone_number_id?: string;
  from?: string;
  sender?: string;
  mobile?: string;
  body?: string;
  text?: string;
  message?: string;
  button_title?: string;
  button_id?: string;
  button_text?: string;
  button_payload?: string;
  // Optional Meta Direct nested webhook shape
  entry?: Array<{
    changes?: Array<{
      value?: {
        metadata?: { phone_number_id?: string };
        statuses?: Array<{ id?: string; status?: string }>;
        messages?: Array<{
          from?: string;
          text?: { body?: string };
          button?: { text?: string; payload?: string };
          interactive?: {
            button_reply?: { title?: string; id?: string };
            list_reply?: { title?: string; id?: string };
          };
        }>;
      };
    }>;
  }>;
}

function normalizeQuickReplyText(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[.!।,?]+$/g, "")
    .replace(/\s+/g, " ");
}

const STOP_EXACT = new Set(["stop", "band", "unsubscribe", "band karo", "ruk"]);
const AGREE_EXACT = new Set([
  "haan, sahmat hoon",
  "haan sahmat hoon",
  "sahmat hoon",
  "i agree",
  "agree",
]);
const CONFIRM_EXACT = new Set(["confirm", "yes", "haan", "ha", "ok", "aa jaunga"]);
const RESCHEDULE_EXACT = new Set([
  "reschedule",
  "time change",
  "change time",
  "badalna hai",
]);

export async function POST(req: Request) {
  // Verify webhook secret via timing-safe comparison
  if (
    !verifyQuerySecret(req, "secret", process.env.FAST2SMS_WEBHOOK_SECRET)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = (await req
    .json()
    .catch(() => null)) as Fast2SmsWebhookPayload | null;
  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  const metaValue = payload.entry?.[0]?.changes?.[0]?.value;

  // 1. Delivery Status Callback (sent / delivered / failed)
  const metaStatus = metaValue?.statuses?.[0];
  const reqId = payload.request_id || metaStatus?.id;
  const rawStatus = payload.status || metaStatus?.status;
  const isStatusEvent =
    payload.webhook_type === "status_update" ||
    Boolean(metaStatus) ||
    Boolean(
      payload.request_id &&
        payload.status &&
        !payload.body &&
        !payload.text &&
        !payload.message &&
        !payload.button_title &&
        !payload.button_text
    );

  if (isStatusEvent && reqId && rawStatus) {
    const normalizedStatus = rawStatus.toLowerCase();
    if (["sent", "delivered", "failed"].includes(normalizedStatus)) {
      await admin
        .from("message_logs")
        .update({ status: normalizedStatus })
        .eq("fast2sms_request_id", reqId);
    }
    return NextResponse.json({ ok: true, handled: "delivery_status" });
  }

  // 2. Inbound Patient Message / Quick Reply (Standard Webhook + Meta Direct + legacy aliases)
  const metaMsg = metaValue?.messages?.[0];
  const phoneNumberId = (
    payload.phone_number_id ||
    metaValue?.metadata?.phone_number_id ||
    ""
  ).trim();
  const rawSender =
    payload.from || payload.sender || payload.mobile || metaMsg?.from || "";
  const patientPhone = normalizeIndianPhone(rawSender);
  const incomingText = (
    payload.button_title ||
    payload.button_text ||
    payload.button_payload ||
    payload.button_id ||
    metaMsg?.interactive?.button_reply?.title ||
    metaMsg?.interactive?.list_reply?.title ||
    metaMsg?.button?.text ||
    metaMsg?.button?.payload ||
    metaMsg?.text?.body ||
    payload.body ||
    payload.text ||
    payload.message ||
    ""
  ).trim();

  if (!phoneNumberId || !patientPhone || !incomingText) {
    return NextResponse.json({ ok: true, ignored: "incomplete_inbound" });
  }

  const { data: clinic } = await admin
    .from("clinics")
    .select("*")
    .eq("fast2sms_phone_number_id", phoneNumberId)
    .eq("is_active", true)
    .maybeSingle();

  if (!clinic) {
    return NextResponse.json({ ok: true, ignored: "unknown_clinic" });
  }

  const clinicRow = clinic as ClinicRow;

  const { data: patient } = await admin
    .from("patients")
    .select("*")
    .eq("clinic_id", clinicRow.id)
    .eq("phone", patientPhone)
    .maybeSingle();

  if (!patient) {
    return NextResponse.json({ ok: true, ignored: "unknown_patient" });
  }

  const patientRow = patient as PatientRow;
  const lowerText = normalizeQuickReplyText(incomingText);

  // Fetch latest active recall/visit for context
  const { data: latestRecall } = await admin
    .from("visits_and_recalls")
    .select("id, treatment_label, next_due_date, status")
    .eq("clinic_id", clinicRow.id)
    .eq("patient_id", patientRow.id)
    .in("status", ["pending", "confirmed", "reschedule_requested"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Log inbound message
  const { data: inboundLog } = await admin
    .from("message_logs")
    .insert({
      clinic_id: clinicRow.id,
      patient_id: patientRow.id,
      direction: "inbound",
      channel_mode: "fast2sms",
      category: "inbound_patient",
      status: "delivered",
      payload_preview: incomingText.slice(0, 240),
    })
    .select("id")
    .single();

  // --- FAST-PATH 1: STOP / Opt-out (Zero Groq Cost) ---
  if (STOP_EXACT.has(lowerText)) {
    await admin
      .from("patients")
      .update({
        whatsapp_opt_out: true,
        opt_out_at: new Date().toISOString(),
      })
      .eq("id", patientRow.id);

    if (inboundLog?.id) {
      await admin
        .from("message_logs")
        .update({ ai_intent: "opt_out" })
        .eq("id", inboundLog.id);
    }

    return NextResponse.json({ ok: true, handled: "fast_path_opt_out" });
  }

  // --- FAST-PATH 2: 1-Tap WhatsApp Quick Reply Consent ("Haan, Sahmat Hoon" / "I Agree") ---
  if (AGREE_EXACT.has(lowerText)) {
    if (latestRecall?.id) {
      const { data: existingConsent } = await admin
        .from("consents")
        .select("id")
        .eq("visit_id", latestRecall.id)
        .maybeSingle();

      if (existingConsent?.id) {
        if (inboundLog?.id) {
          await admin
            .from("message_logs")
            .update({ ai_intent: "consent_agreed" })
            .eq("id", inboundLog.id);
        }
        return NextResponse.json({
          ok: true,
          handled: "fast_path_whatsapp_consent_already_recorded",
          consentId: existingConsent.id,
        });
      }
    }

    const consentId = crypto.randomUUID();
    const consentedAtIso = new Date().toISOString();
    const procedureName = latestRecall?.treatment_label ?? "Clinic Procedure";
    const storagePath = `${clinicRow.id}/${consentId}.pdf`;

    const pdfBytes = await generateConsentPdf({
      consentId,
      clinicName: clinicRow.name,
      clinicCity: clinicRow.city,
      patientName: patientRow.name,
      patientPhone: patientRow.phone,
      procedureName,
      method: "whatsapp_quick_reply",
      noticeVersion: "dpdp-v1-hi-en",
      agreedTreatment: true,
      agreedReminders: true,
      agreedPhotos: false,
      consentedAtIso,
    });

    const { error: uploadErr } = await admin.storage
      .from("consent-pdfs")
      .upload(storagePath, pdfBytes, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadErr) {
      console.error("[Webhook consent PDF upload error]", uploadErr.message);
      return NextResponse.json(
        { error: "Failed to store consent PDF" },
        { status: 500 }
      );
    }

    const { error: insertErr } = await admin.from("consents").insert({
      id: consentId,
      clinic_id: clinicRow.id,
      patient_id: patientRow.id,
      visit_id: latestRecall?.id ?? null,
      method: "whatsapp_quick_reply",
      procedure_name: procedureName,
      notice_version: "dpdp-v1-hi-en",
      agreed_treatment: true,
      agreed_reminders: true,
      agreed_photos: false,
      pdf_storage_path: storagePath,
      consented_at: consentedAtIso,
    });

    if (insertErr) {
      await admin.storage.from("consent-pdfs").remove([storagePath]);
      console.error("[Webhook consent insert error]", insertErr.message);
      return NextResponse.json(
        { error: "Failed to record consent" },
        { status: 500 }
      );
    }

    if (inboundLog?.id) {
      await admin
        .from("message_logs")
        .update({ ai_intent: "consent_agreed" })
        .eq("id", inboundLog.id);
    }

    return NextResponse.json({
      ok: true,
      handled: "fast_path_whatsapp_consent",
      consentId,
    });
  }

  // --- FAST-PATH 3: Confirm Recall (Zero Groq Cost) ---
  if (CONFIRM_EXACT.has(lowerText)) {
    if (latestRecall?.id) {
      await admin
        .from("visits_and_recalls")
        .update({ status: "confirmed" })
        .eq("id", latestRecall.id);
    }
    if (inboundLog?.id) {
      await admin
        .from("message_logs")
        .update({ ai_intent: "confirm" })
        .eq("id", inboundLog.id);
    }
    return NextResponse.json({ ok: true, handled: "fast_path_confirm" });
  }

  // --- FAST-PATH 4: Reschedule Quick Reply (Zero Groq Cost) ---
  if (RESCHEDULE_EXACT.has(lowerText)) {
    if (latestRecall?.id) {
      await admin
        .from("visits_and_recalls")
        .update({
          status: "reschedule_requested",
          reschedule_note: incomingText.slice(0, 200),
        })
        .eq("id", latestRecall.id);
    }
    if (inboundLog?.id) {
      await admin
        .from("message_logs")
        .update({ ai_intent: "reschedule" })
        .eq("id", inboundLog.id);
    }
    return NextResponse.json({ ok: true, handled: "fast_path_reschedule" });
  }

  // --- FREE-TEXT HINGLISH: Guardrailed Groq Small LLM Classifier ---
  const aiResult = await classifyPatientReply({
    message: incomingText,
    clinicName: clinicRow.name,
    timings: clinicRow.clinic_timings_text,
    address: clinicRow.clinic_address_text,
    pendingTreatment: latestRecall?.treatment_label ?? null,
    dueDate: latestRecall?.next_due_date ?? null,
    language: patientRow.language as Language,
  });

  if (inboundLog?.id) {
    await admin
      .from("message_logs")
      .update({ ai_intent: aiResult.intent })
      .eq("id", inboundLog.id);
  }

  if (aiResult.intent === "opt_out") {
    await admin
      .from("patients")
      .update({
        whatsapp_opt_out: true,
        opt_out_at: new Date().toISOString(),
      })
      .eq("id", patientRow.id);
    return NextResponse.json({ ok: true, handled: "ai_opt_out" });
  }

  if (aiResult.intent === "medical_distress") {
    // Immediate doctor WhatsApp alert — zero AI medical advice
    await sendDoctorAlert({
      clinic: clinicRow,
      patientId: patientRow.id,
      patientName: patientRow.name,
      patientPhone: patientRow.phone,
      reason: `Medical distress message: "${incomingText.slice(0, 120)}"`,
    });

    if (clinicRow.ai_auto_reply_enabled) {
      await dispatchSessionReply({
        clinic: clinicRow,
        patient: patientRow,
        text: aiResult.reply_text,
        aiIntent: "medical_distress",
      });
    }

    return NextResponse.json({ ok: true, handled: "medical_distress_alerted" });
  }

  if (aiResult.intent === "confirm" && latestRecall?.id) {
    await admin
      .from("visits_and_recalls")
      .update({ status: "confirmed" })
      .eq("id", latestRecall.id);
  } else if (aiResult.intent === "reschedule" && latestRecall?.id) {
    await admin
      .from("visits_and_recalls")
      .update({
        status: "reschedule_requested",
        reschedule_note:
          aiResult.extracted_date_time || incomingText.slice(0, 200),
      })
      .eq("id", latestRecall.id);
  }

  if (clinicRow.ai_auto_reply_enabled && aiResult.reply_text) {
    await dispatchSessionReply({
      clinic: clinicRow,
      patient: patientRow,
      text: aiResult.reply_text,
      aiIntent: aiResult.intent,
    });
  }

  return NextResponse.json({
    ok: true,
    handled: "ai_classified",
    intent: aiResult.intent,
  });
}
