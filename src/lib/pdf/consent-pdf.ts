import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ConsentMethod } from "@/lib/types";

export interface ConsentPdfParams {
  consentId: string;
  clinicName: string;
  clinicCity: string;
  patientName: string;
  patientPhone: string;
  procedureName: string;
  method: ConsentMethod;
  noticeVersion: string;
  agreedTreatment: boolean;
  agreedReminders: boolean;
  agreedPhotos: boolean;
  consentedAtIso: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  signatureDataUrl?: string | null;
}

/**
 * Strips non-WinAnsi characters safely so pdf-lib's StandardFonts never throw
 * when a patient name or browser User-Agent contains non-Latin glyphs.
 */
function toWinAnsiSafe(input: string | null | undefined, fallback = "—"): string {
  if (!input) return fallback;
  const cleaned = input
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
  return cleaned || fallback;
}

function formatIstTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(dt) + " IST"
    );
  } catch {
    return iso;
  }
}

function decodeBase64Png(dataUrl: string): Uint8Array | null {
  const prefix = "data:image/png;base64,";
  if (!dataUrl.startsWith(prefix)) return null;
  const b64 = dataUrl.slice(prefix.length);
  if (!b64) return null;
  return new Uint8Array(Buffer.from(b64, "base64"));
}

/**
 * Pure-JS A4 1-page formal DPDP Act 2023 Digital Consent Certificate generator.
 * Zero headless browser required. Ready to upload to Supabase private bucket `consent-pdfs`.
 */
export async function generateConsentPdf(
  params: ConsentPdfParams
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const teal = rgb(0.06, 0.46, 0.43);
  const slate900 = rgb(0.06, 0.09, 0.16);
  const slate600 = rgb(0.28, 0.33, 0.41);
  const borderGray = rgb(0.8, 0.84, 0.88);
  const bgLight = rgb(0.96, 0.98, 0.98);

  const margin = 48;
  const contentWidth = width - margin * 2;
  let y = height - margin;

  // Header Banner
  page.drawRectangle({
    x: margin,
    y: y - 64,
    width: contentWidth,
    height: 64,
    color: teal,
  });

  page.drawText(toWinAnsiSafe(params.clinicName, "Clinic"), {
    x: margin + 16,
    y: y - 26,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText(
    `${toWinAnsiSafe(params.clinicCity, "India")}  |  DPDP Act 2023 Digital Consent Certificate`,
    {
      x: margin + 16,
      y: y - 46,
      size: 10,
      font: fontRegular,
      color: rgb(0.86, 0.96, 0.95),
    }
  );

  y -= 86;

  // Certificate Metadata Strip
  page.drawText("DIGITAL CONSENT RECORD (ZERO-OTP VERIFIED)", {
    x: margin,
    y,
    size: 11,
    font: fontBold,
    color: teal,
  });
  y -= 18;

  const drawRow = (label: string, value: string) => {
    page.drawText(label, {
      x: margin,
      y,
      size: 9.5,
      font: fontBold,
      color: slate600,
    });
    page.drawText(toWinAnsiSafe(value), {
      x: margin + 165,
      y,
      size: 10,
      font: fontRegular,
      color: slate900,
    });
    y -= 19;
  };

  drawRow("Consent ID:", params.consentId);
  drawRow("Timestamp (IST):", formatIstTimestamp(params.consentedAtIso));
  drawRow(
    "Patient Name:",
    toWinAnsiSafe(
      params.patientName,
      `Patient (+91 ${params.patientPhone})`
    )
  );
  drawRow("Verified Mobile:", `+91 ${params.patientPhone}`);
  drawRow("Procedure / Treatment:", params.procedureName);
  drawRow(
    "Verification Method:",
    params.method === "web_signature"
      ? "Finger Signature Web (Zero-OTP)"
      : "WhatsApp 1-Tap Quick Reply (Zero-OTP)"
  );
  drawRow("DPDP Notice Version:", params.noticeVersion);

  y -= 8;
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 1,
    color: borderGray,
  });
  y -= 22;

  // Affirmative Consent Selections Box
  page.drawRectangle({
    x: margin,
    y: y - 78,
    width: contentWidth,
    height: 88,
    color: bgLight,
    borderColor: borderGray,
    borderWidth: 1,
  });

  page.drawText("AFFIRMATIVE CONSENT SELECTIONS (DPDP ACT 2023 SEC. 6(1))", {
    x: margin + 12,
    y: y - 10,
    size: 9.5,
    font: fontBold,
    color: teal,
  });

  const yesNo = (b: boolean) => (b ? "YES - AFFIRMATIVELY CONSENTED" : "NO - NOT CONSENTED");

  page.drawText(`1. Treatment / Procedure Consent:   ${yesNo(params.agreedTreatment)}`, {
    x: margin + 12,
    y: y - 30,
    size: 9.5,
    font: fontRegular,
    color: slate900,
  });
  page.drawText(`2. Follow-up WhatsApp Reminders:    ${yesNo(params.agreedReminders)}`, {
    x: margin + 12,
    y: y - 48,
    size: 9.5,
    font: fontRegular,
    color: slate900,
  });
  page.drawText(`3. Optional Before/After Photos:    ${yesNo(params.agreedPhotos)}`, {
    x: margin + 12,
    y: y - 66,
    size: 9.5,
    font: fontRegular,
    color: slate900,
  });

  y -= 104;

  // DPDP Notice & Withdrawal Rights
  page.drawText("NOTICE SUMMARY & WITHDRAWAL RIGHT", {
    x: margin,
    y,
    size: 9.5,
    font: fontBold,
    color: slate600,
  });
  y -= 15;

  const noticeLines = [
    "The patient was informed in Hindi and English that personal data (name, mobile number,",
    "and treatment record) is collected strictly for clinical care, follow-up reminders, and",
    "consent documentation. No OTP was requested. The patient may withdraw reminder consent",
    "at any time by replying 'STOP' on WhatsApp to the clinic's verified number.",
  ];
  for (const line of noticeLines) {
    page.drawText(line, {
      x: margin,
      y,
      size: 9,
      font: fontRegular,
      color: slate600,
    });
    y -= 13;
  }

  y -= 14;

  // Signature Box
  const sigBoxHeight = 120;
  page.drawRectangle({
    x: margin,
    y: y - sigBoxHeight,
    width: contentWidth,
    height: sigBoxHeight,
    borderColor: borderGray,
    borderWidth: 1.2,
    color: rgb(1, 1, 1),
  });

  page.drawText("PATIENT SIGNATURE / AFFIRMATIVE PROOF", {
    x: margin + 12,
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: slate600,
  });

  let embeddedSignature = false;
  if (params.method === "web_signature" && params.signatureDataUrl) {
    const pngBytes = decodeBase64Png(params.signatureDataUrl);
    if (pngBytes) {
      try {
        const pngImage = await pdfDoc.embedPng(pngBytes);
        const maxW = contentWidth - 40;
        const maxH = sigBoxHeight - 34;
        const scale = Math.min(maxW / pngImage.width, maxH / pngImage.height, 1);
        const drawW = pngImage.width * scale;
        const drawH = pngImage.height * scale;
        page.drawImage(pngImage, {
          x: margin + 20,
          y: y - sigBoxHeight + 10 + (maxH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
        embeddedSignature = true;
      } catch {
        embeddedSignature = false;
      }
    }
  }

  if (!embeddedSignature) {
    const fallbackText =
      params.method === "whatsapp_quick_reply"
        ? "Affirmative 1-Tap WhatsApp Quick Reply received ('Haan, Sahmat Hoon' / 'I Agree')"
        : "Digital signature recorded via Zero-OTP consent web portal";
    page.drawText(fallbackText, {
      x: margin + 14,
      y: y - 66,
      size: 10,
      font: fontBold,
      color: teal,
    });
  }

  y -= sigBoxHeight + 24;

  // Audit Metadata Footer
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 0.75,
    color: borderGray,
  });
  y -= 16;

  page.drawText(`IP Address: ${toWinAnsiSafe(params.ipAddress, "Not recorded")}`, {
    x: margin,
    y,
    size: 8,
    font: fontRegular,
    color: slate600,
  });
  y -= 12;

  const uaTruncated = toWinAnsiSafe(params.userAgent, "Not recorded").slice(0, 105);
  page.drawText(`User Agent: ${uaTruncated}`, {
    x: margin,
    y,
    size: 8,
    font: fontRegular,
    color: slate600,
  });
  y -= 14;

  page.drawText(
    "Generated electronically by Clinic Recall & Consent OS. Stored privately per DPDP Act 2023.",
    {
      x: margin,
      y,
      size: 8,
      font: fontRegular,
      color: slate600,
    }
  );

  return pdfDoc.save();
}
