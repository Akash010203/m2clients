import { NextResponse } from "next/server";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { FOUNDER_SAMPLE_COOKIE } from "@/lib/sample-session";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

const ALLOWED_NEXT_PATHS = new Set([
  "/desk",
  "/due",
  "/history",
  "/clinic",
  "/gym",
  "/cafe",
  "/cafe/pos",
  "/cafe/cashier",
]);

function resolveSafeNext(raw: string | null, specialty: string): string {
  if (raw) {
    const clean = raw.split("?")[0];
    if (ALLOWED_NEXT_PATHS.has(clean)) {
      return raw;
    }
  }
  if (specialty === "dental" || specialty === "vet") return "/clinic";
  if (specialty === "gym") return "/gym";
  if (specialty === "cafe") return "/cafe";
  return "/desk";
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid clinic ID" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: clinic } = await admin
      .from("clinics")
      .select("id, clerk_org_id, specialty")
      .eq("id", id)
      .maybeSingle();

    if (!clinic || !clinic.clerk_org_id?.startsWith("sample_")) {
      return NextResponse.json(
        { error: "Sample business not found" },
        { status: 404 }
      );
    }

    const url = new URL(req.url);
    const nextPath = resolveSafeNext(url.searchParams.get("next"), clinic.specialty);
    const redirectUrl = new URL(nextPath, req.url);

    const res = NextResponse.redirect(redirectUrl);
    res.cookies.set(FOUNDER_SAMPLE_COOKIE, clinic.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 4, // 4 hours
    });
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
