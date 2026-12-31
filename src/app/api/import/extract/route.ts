import zlib from "node:zlib";
import { NextResponse } from "next/server";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { extractIndianContactsFromText } from "@/lib/import/extract-phones";

export const dynamic = "force-dynamic";

/**
 * Extracts readable text from plain UTF-8 sheets (CSV/TXT/TSV, preserving Hindi Devanagari)
 * and best-effort FlateDecode stream decompression for PDFs without heavy native deps.
 */
function decodeUploadedFileText(
  buf: Buffer,
  fileName: string,
  mimeType: string
): string {
  const isPdf =
    mimeType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf");

  if (!isPdf) {
    return buf.toString("utf8");
  }

  const rawLatin1 = buf.toString("latin1");
  const chunks: string[] = [rawLatin1];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(rawLatin1)) !== null) {
    const streamBytes = Buffer.from(match[1], "latin1");
    try {
      const inflated = zlib.inflateSync(streamBytes).toString("utf8");
      if (inflated) chunks.push(inflated);
    } catch {
      // Non-FlateDecode or encrypted stream — skip safely
    }
  }
  return chunks.join("\n");
}

/**
 * Extracts and deduplicates 10-digit Indian mobile numbers from uploaded
 * CSV, TXT, or PDF files (multipart/form-data) or pasted text (JSON).
 */
export async function POST(req: Request) {
  try {
    await requireClinicMember();
    const contentType = req.headers.get("content-type") ?? "";
    let rawText = "";
    let defaultTreatment = "Follow-up Recall";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const treatmentField = formData.get("defaultTreatment");
      if (typeof treatmentField === "string" && treatmentField.trim()) {
        defaultTreatment = treatmentField.trim();
      }
      if (!file || !(file instanceof File)) {
        return NextResponse.json(
          { error: "Upload a CSV, TXT, or PDF file" },
          { status: 400 }
        );
      }
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: "File exceeds 5 MB limit" },
          { status: 413 }
        );
      }
      const buf = Buffer.from(await file.arrayBuffer());
      rawText = decodeUploadedFileText(buf, file.name, file.type);
    } else {
      const body = (await req.json().catch(() => null)) as {
        text?: string;
        defaultTreatment?: string;
      } | null;
      if (!body?.text || typeof body.text !== "string") {
        return NextResponse.json(
          { error: "Provide text or upload a file" },
          { status: 400 }
        );
      }
      rawText = body.text;
      if (body.defaultTreatment?.trim()) {
        defaultTreatment = body.defaultTreatment.trim();
      }
    }

    const contacts = extractIndianContactsFromText(rawText, defaultTreatment);
    return NextResponse.json({
      ok: true,
      count: contacts.length,
      contacts,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
