import { cookies } from "next/headers";
import { currentUser } from "@clerk/nextjs/server";
import type { ClinicRow } from "@/lib/types";

export const FOUNDER_SAMPLE_COOKIE = "founder_sample_clinic_id";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getAllowedAdminIds(): Set<string> {
  return new Set(
    (process.env.SUPER_ADMIN_CLERK_IDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function getAllowedAdminEmails(): Set<string> {
  return new Set(
    (process.env.SUPER_ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

// Short in-memory cache so repeated requests in the same session don't hammer Clerk API
const adminCheckCache = new Map<string, { allowed: boolean; expiresAt: number }>();

export async function isSuperAdminUserId(userId: string): Promise<boolean> {
  if (getAllowedAdminIds().has(userId)) {
    return true;
  }

  const emails = getAllowedAdminEmails();
  if (emails.size === 0) {
    return false;
  }

  const now = Date.now();
  const cached = adminCheckCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.allowed;
  }

  const user = await currentUser();
  const allowed = Boolean(
    user?.emailAddresses.some(
      (e) =>
        e.verification?.status === "verified" &&
        emails.has(e.emailAddress.trim().toLowerCase())
    )
  );
  adminCheckCache.set(userId, { allowed, expiresAt: now + 5 * 60 * 1000 });
  return allowed;
}

/**
 * Returns the active sample business ONLY when:
 * 1. The signed-in user is a verified Super Admin, AND
 * 2. The founder_sample_clinic_id cookie holds a valid UUID, AND
 * 3. That clinic row's clerk_org_id strictly starts with "sample_".
 * Real paying client clinics can NEVER be opened via this helper.
 */
export async function getFounderSampleClinic(
  userId: string | null | undefined
): Promise<ClinicRow | null> {
  if (!userId) return null;

  const cookieStore = await cookies();
  const sampleId = cookieStore.get(FOUNDER_SAMPLE_COOKIE)?.value?.trim();
  if (!sampleId || !UUID_REGEX.test(sampleId)) {
    return null;
  }

  const allowed = await isSuperAdminUserId(userId);
  if (!allowed) {
    return null;
  }

  const { getSupabaseAdmin } = await import("@/lib/supabase/admin");
  const admin = getSupabaseAdmin();
  const { data: clinic, error } = await admin
    .from("clinics")
    .select("*")
    .eq("id", sampleId)
    .maybeSingle();

  if (error || !clinic) {
    return null;
  }

  if (!clinic.clerk_org_id?.startsWith("sample_")) {
    return null;
  }

  return clinic as ClinicRow;
}
