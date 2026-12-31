import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { parseRegisterPhoto } from "@/lib/ai/groq";
import type { Specialty } from "@/lib/types";

export const dynamic = "force-dynamic";

const ocrRequestSchema = z.object({
  clinicId: z.string().uuid(),
  imageBase64: z.string().startsWith("data:image/"),
});

/**
 * Vision OCR Preview endpoint ONLY — performs ZERO database writes.
 * Human operator must inspect, fix low-confidence rows, and confirm via /api/admin/batch-import.
 */
export async function POST(req: Request) {
  try {
    await requireSuperAdmin();
    const body = await req.json().catch(() => null);
    const parsed = ocrRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid OCR request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: clinic, error } = await admin
      .from("clinics")
      .select("id, specialty")
      .eq("id", parsed.data.clinicId)
      .maybeSingle();

    if (error || !clinic) {
      return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
    }

    const rows = await parseRegisterPhoto(
      parsed.data.imageBase64,
      clinic.specialty as Specialty
    );

    return NextResponse.json({
      ok: true,
      clinicId: clinic.id,
      rows,
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes("4 MB")) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    return handleApiError(err);
  }
}
