import type { Language } from "@/lib/types";
import { formatDateIndian } from "@/lib/templates/presets";

function buildWaUrl(phone10: string, text: string): string {
  const clean = phone10.replace(/\D/g, "").slice(-10);
  return `https://wa.me/91${clean}?text=${encodeURIComponent(text)}`;
}

export function buildRecallWaLink(params: {
  phone: string;
  patientName: string;
  petName?: string | null;
  clinicName: string;
  treatmentLabel: string;
  nextDueDate: string | null;
  language: Language;
}): string {
  const {
    phone,
    patientName,
    petName,
    clinicName,
    treatmentLabel,
    nextDueDate,
    language,
  } = params;
  const dueStr = formatDateIndian(nextDueDate);
  const subject = petName ? `${patientName} (${petName})` : patientName;

  const text =
    language === "hi"
      ? `नमस्ते ${subject} जी, ${clinicName} से याद दिलाना है कि आपका "${treatmentLabel}" फ़ॉलो-अप ${dueStr} को देय है। आने के लिए कृपया "Haan" लिखें या समय बदलने के लिए हमें बताएं। रिमाइंडर बंद करने हेतु "STOP" भेजें।`
      : `Hello ${subject}, this is a friendly reminder from ${clinicName} that your "${treatmentLabel}" follow-up is due on ${dueStr}. Reply "Confirm" to confirm or let us know if you need to reschedule. Reply "STOP" to opt out.`;

  return buildWaUrl(phone, text);
}

export function buildConsentWaLink(params: {
  phone: string;
  patientName: string;
  clinicName: string;
  treatmentLabel: string;
  consentUrl: string;
  language: Language;
}): string {
  const {
    phone,
    patientName,
    clinicName,
    treatmentLabel,
    consentUrl,
    language,
  } = params;

  const text =
    language === "hi"
      ? `नमस्ते ${patientName} जी, ${clinicName} में "${treatmentLabel}" के लिए अपनी डिजिटल सहमति (बिना किसी OTP के) यहाँ 10 सेकंड में दर्ज करें: ${consentUrl}`
      : `Hello ${patientName}, please complete your quick zero-OTP digital consent for "${treatmentLabel}" at ${clinicName} here: ${consentUrl}`;

  return buildWaUrl(phone, text);
}

export function buildFeedbackWaLink(params: {
  phone: string;
  patientName: string;
  clinicName: string;
  feedbackUrl: string;
  language: Language;
}): string {
  const { phone, patientName, clinicName, feedbackUrl, language } = params;

  const text =
    language === "hi"
      ? `नमस्ते ${patientName} जी, ${clinicName} में पधारने के लिए धन्यवाद! कृपया 10 सेकंड में अपना अनुभव यहाँ साझा करें: ${feedbackUrl}`
      : `Hello ${patientName}, thank you for visiting ${clinicName}! Please share your 10-second feedback here: ${feedbackUrl}`;

  return buildWaUrl(phone, text);
}
