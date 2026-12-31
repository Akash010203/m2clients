import type { Language } from "@/lib/types";

/**
 * Deterministic English + Hinglish medical distress & medication keywords.
 * Checked BOTH BEFORE calling Groq (hard short-circuit, zero LLM call)
 * AND AFTER Groq returns (guarantees AI never emits medical advice or dosage).
 */
export const MEDICAL_DISTRESS_KEYWORDS: readonly string[] = [
  "pain",
  "dard",
  "swelling",
  "sujan",
  "soojan",
  "bleeding",
  "khoon",
  "fever",
  "bukhar",
  "pus",
  "medicine",
  "dawai",
  "dava",
  "tablet",
  "goli",
  "antibiotic",
  "painkiller",
  "emergency",
  "allergy",
  "reaction",
  "vomit",
  "ulti",
  "behosh",
  "fracture",
  "infection",
  "stitches",
  "tanka",
  "mg",
  "dosage",
  "dose",
  "paracetamol",
  "ibuprofen",
  "amoxicillin",
];

export const MEDICAL_DISTRESS_DEVANAGARI_KEYWORDS: readonly string[] = [
  "दर्द",
  "सूजन",
  "खून",
  "बुखार",
  "दवाई",
  "दवा",
  "गोली",
  "उल्टी",
  "इमरजेंसी",
  "टांके",
  "इन्फेक्शन",
  "संक्रमण",
  "एलर्जी",
  "बेहोश",
  "मवाद",
];

const KEYWORD_PATTERN = new RegExp(
  `\\b(${MEDICAL_DISTRESS_KEYWORDS.join("|")})\\b|\\b\\d+\\s*mg\\b`,
  "i"
);

/**
 * Returns true if the text contains any medical symptom, distress, or drug keyword
 * in English, Hinglish, or Devanagari Hindi.
 */
export function containsMedicalDistress(text: string): boolean {
  if (!text) return false;
  if (KEYWORD_PATTERN.test(text)) return true;
  return MEDICAL_DISTRESS_DEVANAGARI_KEYWORDS.some((kw) => text.includes(kw));
}

/**
 * Fixed safe escalation replies — never contain medical advice or drug suggestions.
 */
export const SAFE_ESCALATION_REPLY: Record<Language, string> = {
  hi: "आपकी परेशानी के लिए हमें चिंता है। हमने आपका संदेश तुरंत डॉक्टर साहब को भेज दिया है। कृपया किसी भी सलाह या सहायता के लिए सीधे क्लिनिक पर कॉल करें या तुरंत क्लिनिक आएं।",
  en: "We've immediately alerted the doctor about your message. For any medical concern or discomfort, please call the clinic directly or visit right away.",
};
