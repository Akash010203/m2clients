import crypto from "crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getFounderSampleClinic } from "@/lib/sample-session";
import {
  PREVIEW_ORG_ID,
  PREVIEW_USER_ID,
  isLocalPreviewMode,
  usePreviewClientStore,
} from "@/lib/preview";
import { getPreviewPrimaryClinic } from "@/lib/preview-store";
import type { ClinicRow } from "@/lib/types";

export class AuthError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, message: string, code = "AUTH_ERROR") {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

export interface ClinicMemberContext {
  userId: string;
  orgId: string;
  clinic: ClinicRow;
}

/**
 * Defense-in-depth guard for all clinic reception pages, Server Actions, and API routes.
 * Verifies Clerk session, active Clerk Organization, and an active clinic record via RLS.
 */
export async function requireClinicMember(): Promise<ClinicMemberContext> {
  if (isLocalPreviewMode()) {
    return {
      userId: PREVIEW_USER_ID,
      orgId: PREVIEW_ORG_ID,
      clinic: getPreviewPrimaryClinic(),
    };
  }

  const { userId, orgId } = await auth();

  if (!userId) {
    throw new AuthError(401, "Authentication required", "UNAUTHENTICATED");
  }

  // Founder-only: allow viewing a seeded `sample_*` business without switching Clerk orgs
  const sampleClinic = await getFounderSampleClinic(userId);
  if (sampleClinic) {
    return {
      userId,
      orgId: sampleClinic.clerk_org_id,
      clinic: sampleClinic,
    };
  }

  if (!orgId) {
    throw new AuthError(
      403,
      "Select a clinic organization to continue",
      "NO_ORG_SELECTED"
    );
  }

  if (usePreviewClientStore()) {
    return {
      userId: PREVIEW_USER_ID,
      orgId: PREVIEW_ORG_ID,
      clinic: getPreviewPrimaryClinic(),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: clinic, error } = await supabase
    .from("clinics")
    .select("*")
    .eq("clerk_org_id", orgId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw new AuthError(
      500,
      `Failed to verify clinic organization: ${error.message}`,
      "CLINIC_LOOKUP_ERROR"
    );
  }

  if (!clinic) {
    throw new AuthError(
      403,
      "No active clinic is configured for this organization. Contact your administrator.",
      "CLINIC_NOT_CONFIGURED"
    );
  }

  return {
    userId,
    orgId,
    clinic: clinic as ClinicRow,
  };
}

export function getSuperAdminIdSet(): Set<string> {
  const raw = process.env.SUPER_ADMIN_CLERK_IDS ?? "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

export function getSuperAdminEmailSet(): Set<string> {
  const raw = process.env.SUPER_ADMIN_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

async function isClerkUserSuperAdmin(userId: string): Promise<boolean> {
  if (getSuperAdminIdSet().has(userId)) {
    return true;
  }

  const allowedEmails = getSuperAdminEmailSet();
  if (allowedEmails.size === 0) {
    return false;
  }

  const user = await currentUser();
  if (!user) {
    return false;
  }

  return user.emailAddresses.some(
    (email) =>
      email.verification?.status === "verified" &&
      allowedEmails.has(email.emailAddress.trim().toLowerCase())
  );
}

/**
 * Checks whether the current user can see/access the Founder Admin panel.
 * Strictly allows SUPER_ADMIN_CLERK_IDS or verified emails in SUPER_ADMIN_EMAILS.
 */
export async function isCurrentUserSuperAdmin(): Promise<boolean> {
  if (isLocalPreviewMode()) {
    return true;
  }

  const { userId } = await auth();
  if (!userId) {
    return false;
  }

  return isClerkUserSuperAdmin(userId);
}

/**
 * Defense-in-depth guard for Founder Super-Admin pages and API routes (/admin, /api/admin/*).
 */
export async function requireSuperAdmin(): Promise<{ userId: string }> {
  if (isLocalPreviewMode()) {
    return { userId: PREVIEW_USER_ID };
  }

  const { userId } = await auth();
  if (!userId) {
    throw new AuthError(401, "Authentication required", "UNAUTHENTICATED");
  }

  const allowed = await isClerkUserSuperAdmin(userId);
  if (!allowed) {
    throw new AuthError(403, "Super admin access required", "FORBIDDEN");
  }

  return { userId };
}

/**
 * Timing-safe UTF-8 string comparison.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies Authorization: Bearer <secret> using timing-safe comparison.
 */
export function verifyBearerSecret(
  req: Request,
  expectedSecret: string | undefined
): boolean {
  if (!expectedSecret) return false;
  const header = req.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) return false;
  const provided = header.slice("Bearer ".length).trim();
  if (!provided) return false;
  return safeEqual(provided, expectedSecret);
}

/**
 * Verifies a query parameter secret (?secret=...) using timing-safe comparison.
 */
export function verifyQuerySecret(
  req: Request,
  paramName: string,
  expectedSecret: string | undefined
): boolean {
  if (!expectedSecret) return false;
  const url = new URL(req.url);
  const provided = url.searchParams.get(paramName);
  if (!provided) return false;
  return safeEqual(provided, expectedSecret);
}

/**
 * Uniform JSON error handler for API routes.
 */
export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }
  console.error("[API Error]", err);
  return NextResponse.json(
    { error: "Internal server error" },
    { status: 500 }
  );
}
