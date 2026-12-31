import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { slugSchema, staticQrFeedbackSchema } from "@/lib/validation";
import { sendDoctorAlert } from "@/lib/whatsapp/dispatcher";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function getClientIp(req: Request): string {
  return (
    req.headers.get("x-nf-client-connection-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function computeSubmitterHash(
  ip: string,
  userAgent: string,
  salt: string
): string {
  return crypto
    .createHash("sha256")
    .update(`${ip}|${userAgent}|${salt}`)
    .digest("hex");
}

function getSafeGoogleUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? raw : null;
  } catch {
    return null;
  }
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: rawSlug } = await context.params;
  const slugCheck = slugSchema.safeParse(rawSlug);
  if (!slugCheck.success) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  const slug = slugCheck.data;

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    const business = store.clinics.find(
      (c) => c.slug === slug && c.is_active && c.specialty === "cafe"
    );
    if (!business) {
      return NextResponse.json(
        { error: "Business not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({
      name: business.name,
      logoUrl: business.logo_url,
      specialty: business.specialty,
      city: business.city,
      googleReviewUrl: getSafeGoogleUrl(business.google_review_url),
    });
  }

  const admin = getSupabaseAdmin();
  const { data: business, error } = await admin
    .from("clinics")
    .select("id, name, logo_url, specialty, city, google_review_url, is_active")
    .eq("slug", slug)
    .eq("specialty", "cafe")
    .eq("is_active", true)
    .maybeSingle();

  if (error || !business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  return NextResponse.json({
    name: business.name,
    logoUrl: business.logo_url,
    specialty: business.specialty,
    city: business.city,
    googleReviewUrl: getSafeGoogleUrl(business.google_review_url),
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: rawSlug } = await context.params;
  const slugCheck = slugSchema.safeParse(rawSlug);
  if (!slugCheck.success) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  const slug = slugCheck.data;

  const body = await req.json().catch(() => null);
  const parsed = staticQrFeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your feedback input.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { rating, comment, customerName, customerPhone, tableOrRef } =
    parsed.data;
  const ip = getClientIp(req);
  const ua = req.headers.get("user-agent") || "unknown";
  const salt = process.env.CRON_SECRET || "local-qr-ratelimit-salt";
  const submitterHash = computeSubmitterHash(ip, ua, salt);
  const sixHoursAgoMs = Date.now() - SIX_HOURS_MS;
  const sixHoursAgoIso = new Date(sixHoursAgoMs).toISOString();

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    const business = store.clinics.find(
      (c) => c.slug === slug && c.is_active && c.specialty === "cafe"
    );
    if (!business) {
      return NextResponse.json(
        { error: "Business not found" },
        { status: 404 }
      );
    }

    const recent = store.feedback.find(
      (f) =>
        f.clinic_id === business.id &&
        f.submitter_hash === submitterHash &&
        Date.parse(f.created_at) >= sixHoursAgoMs
    );
    if (recent) {
      return NextResponse.json(
        {
          error: "already_submitted",
          message: "Thank you, your feedback has already been recorded.",
        },
        { status: 429 }
      );
    }

    const routedToGoogle = rating >= 4;
    store.feedback.unshift({
      id: crypto.randomUUID(),
      clinic_id: business.id,
      visit_id: null,
      patient_id: null,
      rating,
      comment: comment || null,
      routed_to_google: routedToGoogle,
      source: "static_qr",
      customer_name: customerName || null,
      customer_phone: customerPhone || null,
      table_or_ref: tableOrRef || null,
      submitter_hash: submitterHash,
      doctor_alerted_at: routedToGoogle ? null : new Date().toISOString(),
      created_at: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        ok: true,
        routedToGoogle,
        doctorAlerted: !routedToGoogle,
        googleReviewUrl: getSafeGoogleUrl(business.google_review_url),
      },
      { status: 201 }
    );
  }

  const admin = getSupabaseAdmin();
  const { data: business, error: lookupErr } = await admin
    .from("clinics")
    .select("*")
    .eq("slug", slug)
    .eq("specialty", "cafe")
    .eq("is_active", true)
    .maybeSingle();

  if (lookupErr || !business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const clinic = business as ClinicRow;

  // Server-side 6-hour anti-spam check BEFORE saving or triggering Fast2SMS
  const { data: recentRow } = await admin
    .from("feedback")
    .select("id")
    .eq("clinic_id", clinic.id)
    .eq("submitter_hash", submitterHash)
    .gte("created_at", sixHoursAgoIso)
    .limit(1)
    .maybeSingle();

  if (recentRow) {
    return NextResponse.json(
      {
        error: "already_submitted",
        message: "Thank you, your feedback has already been recorded.",
      },
      { status: 429 }
    );
  }

  const routedToGoogle = rating >= 4;
  const { data: saved, error: insertErr } = await admin
    .from("feedback")
    .insert({
      clinic_id: clinic.id,
      visit_id: null,
      patient_id: null,
      rating,
      comment: comment || null,
      routed_to_google: routedToGoogle,
      source: "static_qr",
      customer_name: customerName || null,
      customer_phone: customerPhone || null,
      table_or_ref: tableOrRef || null,
      submitter_hash: submitterHash,
    })
    .select("id")
    .single();

  if (insertErr || !saved) {
    return NextResponse.json(
      { error: insertErr?.message ?? "Could not save feedback" },
      { status: 500 }
    );
  }

  const safeGoogleUrl = getSafeGoogleUrl(clinic.google_review_url);

  if (routedToGoogle) {
    return NextResponse.json(
      {
        ok: true,
        routedToGoogle: true,
        googleReviewUrl: safeGoogleUrl,
      },
      { status: 201 }
    );
  }

  // 1-3★: Fire single WhatsApp alert to owner/manager (respecting monthly_msg_cap via dispatcher)
  let doctorAlerted = false;
  if (
    clinic.whatsapp_mode === "fast2sms" &&
    clinic.doctor_whatsapp &&
    clinic.tpl_doctor_alert_id
  ) {
    const refPart = tableOrRef ? ` [${tableOrRef}]` : "";
    const reason = `QR ${rating}/5★${refPart}: "${(comment || "").slice(0, 120)}"`;
    const alertRes = await sendDoctorAlert({
      clinic,
      patientId: null,
      patientName: customerName || "Walk-in Guest",
      patientPhone: customerPhone || "Walk-in",
      reason,
    });
    doctorAlerted = alertRes.ok;

    if (doctorAlerted) {
      await admin
        .from("feedback")
        .update({ doctor_alerted_at: new Date().toISOString() })
        .eq("id", saved.id);
    }
  }

  return NextResponse.json(
    {
      ok: true,
      routedToGoogle: false,
      doctorAlerted,
      // Included strictly for the muted Google policy-compliant secondary link
      googleReviewUrl: safeGoogleUrl,
    },
    { status: 201 }
  );
}
