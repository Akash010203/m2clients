import "server-only";
import Groq from "groq-sdk";
import {
  containsMedicalDistress,
  SAFE_ESCALATION_REPLY,
} from "@/lib/ai/safety";
import {
  normalizeIndianPhone,
  ocrRowSchema,
  patientReplyAiSchema,
  type ExtractedRegisterRow,
  type PatientReplyAiResult,
} from "@/lib/validation";
import type { Language, Specialty } from "@/lib/types";

let _groq: Groq | null = null;

function getGroqClient(): Groq {
  if (_groq) return _groq;
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }
  _groq = new Groq({ apiKey });
  return _groq;
}

export interface ClassifyPatientReplyInput {
  message: string;
  clinicName: string;
  timings: string | null;
  address: string | null;
  pendingTreatment: string | null;
  dueDate: string | null;
  language: Language;
}

/**
 * Classifies free-text Hinglish/English patient replies inside the 24-hr WhatsApp window.
 * HARD MEDICAL SAFETY: Deterministic pre-check BEFORE Groq AND post-check AFTER Groq.
 */
export async function classifyPatientReply(
  input: ClassifyPatientReplyInput
): Promise<PatientReplyAiResult> {
  // 1. Deterministic pre-check — zero LLM call on medical distress
  if (containsMedicalDistress(input.message)) {
    return {
      intent: "medical_distress",
      extracted_date_time: null,
      reply_text: SAFE_ESCALATION_REPLY[input.language],
      confidence: 1.0,
    };
  }

  const fallbackReply =
    input.language === "hi"
      ? `धन्यवाद! आपका संदेश ${input.clinicName} रिसेप्शन को मिल गया है। हम जल्द ही आपसे संपर्क करेंगे।`
      : `Thank you! Your message has been received by ${input.clinicName} reception. We will follow up shortly.`;

  if (!process.env.GROQ_API_KEY) {
    return {
      intent: "other",
      extracted_date_time: null,
      reply_text: fallbackReply,
      confidence: 0.4,
    };
  }

  const model = process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-20b";
  const groq = getGroqClient();

  const systemPrompt = [
    `You are a reception desk WhatsApp assistant for "${input.clinicName}".`,
    "Classify the patient's Hinglish/Hindi/English message into STRICT JSON with keys:",
    `{ "intent": "confirm" | "reschedule" | "clinic_faq" | "opt_out" | "medical_distress" | "other", "extracted_date_time": string | null, "reply_text": string, "confidence": number }`,
    "STRICT RULES:",
    "1. NEVER give medical advice, diagnoses, home remedies, or medicine/dosage suggestions.",
    "2. If the patient mentions any pain, swelling, bleeding, fever, side effects, or asks about medicine, set intent = 'medical_distress'.",
    "3. For clinic_faq, answer ONLY using the provided Clinic Timings and Clinic Address. Never invent timings, prices, or policies.",
    `4. Write reply_text in polite ${input.language === "hi" ? "Hindi/Hinglish" : "English"}, under 220 characters.`,
    `Clinic Timings: ${input.timings || "Not specified — ask patient to call reception"}`,
    `Clinic Address: ${input.address || "Not specified — ask patient to call reception"}`,
    `Pending Treatment: ${input.pendingTreatment || "None"} (Due: ${input.dueDate || "N/A"})`,
  ].join("\n");

  try {
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: input.message.slice(0, 600) },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content ?? "";
    const jsonObj = JSON.parse(rawContent);
    const parsed = patientReplyAiSchema.safeParse(jsonObj);

    if (!parsed.success) {
      return {
        intent: "other",
        extracted_date_time: null,
        reply_text: fallbackReply,
        confidence: 0.3,
      };
    }

    // 2. Deterministic post-check — block any accidental medical/drug phrasing in AI reply
    if (
      parsed.data.intent === "medical_distress" ||
      containsMedicalDistress(parsed.data.reply_text)
    ) {
      return {
        intent: "medical_distress",
        extracted_date_time: null,
        reply_text: SAFE_ESCALATION_REPLY[input.language],
        confidence: 1.0,
      };
    }

    return parsed.data;
  } catch (err) {
    console.error("[Groq classifyPatientReply error]", err);
    return {
      intent: "other",
      extracted_date_time: null,
      reply_text: fallbackReply,
      confidence: 0.2,
    };
  }
}

const MAX_BASE64_BYTES = 4 * 1024 * 1024; // 4 MB guardrail

/**
 * Parses a compressed handwritten clinic register photo via Groq Vision (qwen/qwen3.8-27b).
 * Returns preview rows ONLY — zero database writes happen here.
 */
export async function parseRegisterPhoto(
  base64DataUrl: string,
  specialty: Specialty
): Promise<ExtractedRegisterRow[]> {
  if (!base64DataUrl.startsWith("data:image/")) {
    throw new Error("Image must be a valid base64 data URL");
  }

  const approxBytes = Math.ceil((base64DataUrl.length * 3) / 4);
  if (approxBytes > MAX_BASE64_BYTES) {
    throw new Error("Image exceeds 4 MB limit. Please compress before upload.");
  }

  const model = process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b";
  const groq = getGroqClient();

  const prompt = [
    `Extract patient entries from this handwritten ${specialty} clinic register photo into strict JSON:`,
    `{ "rows": [ { "phone": "10-digit Indian mobile", "name": "Patient name", "petName": null, "treatmentTag": "CUSTOM", "treatmentLabel": "Procedure/treatment written", "visitDate": "YYYY-MM-DD or null", "nextDueDate": "YYYY-MM-DD or null", "language": "hi", "confidence": "high" | "medium" | "low" } ] }`,
    "Rules:",
    "- If any digit in a phone number is hard to read, keep your best guess and set confidence to 'low'.",
    "- Never invent rows that are not visible on the page.",
    "- Return ONLY valid JSON with a top-level 'rows' array.",
  ].join("\n");

  const completion = await groq.chat.completions.create({
    model,
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          {
            type: "image_url",
            image_url: { url: base64DataUrl },
          },
        ],
      },
    ],
  });

  const rawContent = completion.choices[0]?.message?.content ?? '{"rows":[]}';
  let parsedJson: { rows?: unknown[] };
  try {
    parsedJson = JSON.parse(rawContent) as { rows?: unknown[] };
  } catch {
    throw new Error("Groq Vision returned invalid JSON. Please try a clearer photo.");
  }
  const rawRows = Array.isArray(parsedJson.rows) ? parsedJson.rows : [];

  const normalizedRows: ExtractedRegisterRow[] = [];
  for (const r of rawRows) {
    const check = ocrRowSchema.safeParse(r);
    if (!check.success) continue;
    const row = check.data;
    const normalizedPhone = normalizeIndianPhone(row.phone);

    normalizedRows.push({
      ...row,
      phone: normalizedPhone ?? row.phone,
      // Force low confidence if phone fails Indian 10-digit normalization
      confidence: normalizedPhone ? row.confidence : "low",
    });
  }

  return normalizedRows;
}
