import { normalizeIndianPhone } from "@/lib/validation";

export interface ExtractedContact {
  phone: string;
  name: string;
  treatmentLabel: string;
  confidence: "high" | "medium" | "low";
}

const INDIAN_PHONE_CANDIDATE_REGEX =
  /(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}|(?:\+?91[\s\-]?)?[6-9]\d{9}/g;

/**
 * Extracts, normalizes, and deduplicates 10-digit Indian mobile numbers
 * from raw text, CSV lines, Excel cell dumps, or PDF text streams.
 */
export function extractIndianContactsFromText(
  rawText: string,
  defaultTreatment = "Follow-up Recall"
): ExtractedContact[] {
  const seen = new Set<string>();
  const results: ExtractedContact[] = [];

  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const matches = trimmed.match(INDIAN_PHONE_CANDIDATE_REGEX);
    if (!matches) continue;

    for (const match of matches) {
      const normalized = normalizeIndianPhone(match);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);

      const remainder = trimmed
        .replace(match, "")
        .replace(/[,;|\t]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const parts = remainder
        .split(/\s{2,}|\|/)
        .map((p) => p.trim())
        .filter(Boolean);

      const name = (parts[0] || remainder || "Patient")
        .replace(/^[\d.\-#]+\s*/, "")
        .slice(0, 60)
        .trim();

      results.push({
        phone: normalized,
        name: name || "Patient",
        treatmentLabel: parts[1]?.slice(0, 80) || defaultTreatment,
        confidence: name && name !== "Patient" ? "high" : "medium",
      });
    }
  }

  return results;
}
