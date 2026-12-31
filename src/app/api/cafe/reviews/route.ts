import { NextResponse } from "next/server";
import { AuthError, handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  PREVIEW_CAFE_CLINIC_ID,
  isLocalPreviewMode,
  usePreviewClientStore,
} from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    let clinicId: string;
    if (isLocalPreviewMode()) {
      const store = getPreviewStore();
      const cafe =
        store.clinics.find(
          (c) => c.id === PREVIEW_CAFE_CLINIC_ID && c.specialty === "cafe"
        ) ?? store.clinics.find((c) => c.specialty === "cafe");
      if (!cafe) {
        throw new AuthError(404, "No cafe configured in preview mode", "CAFE_NOT_FOUND");
      }
      clinicId = cafe.id;
    } else {
      const { clinic } = await requireClinicMember();
      if (clinic.specialty !== "cafe") {
        return NextResponse.json(
          { error: "Static QR reviews view is only available for cafes" },
          { status: 403 }
        );
      }
      clinicId = clinic.id;
    }

    if (usePreviewClientStore()) {
      const store = getPreviewStore();
      const reviews = store.feedback
        .filter((f) => f.clinic_id === clinicId && f.source === "static_qr")
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

      const total = reviews.length;
      const googleRouted = reviews.filter((r) => r.routed_to_google).length;
      const managerAlerts = total - googleRouted;
      const avgRating =
        total > 0
          ? Math.round(
              (reviews.reduce((sum, r) => sum + r.rating, 0) / total) * 10
            ) / 10
          : 0;

      return NextResponse.json({
        stats: { total, googleRouted, managerAlerts, avgRating },
        reviews,
      });
    }

    const supabase = await createServerSupabaseClient();
    const [totalRes, googleRes, alertsRes, listRes] = await Promise.all([
      supabase
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .eq("source", "static_qr"),
      supabase
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .eq("source", "static_qr")
        .eq("routed_to_google", true),
      supabase
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .eq("source", "static_qr")
        .eq("routed_to_google", false),
      supabase
        .from("feedback")
        .select(
          "id, rating, comment, routed_to_google, customer_name, customer_phone, table_or_ref, doctor_alerted_at, created_at"
        )
        .eq("clinic_id", clinicId)
        .eq("source", "static_qr")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (listRes.error) {
      return NextResponse.json({ error: listRes.error.message }, { status: 500 });
    }

    const reviews = listRes.data ?? [];
    const total = totalRes.count ?? reviews.length;
    const googleRouted = googleRes.count ?? 0;
    const managerAlerts = alertsRes.count ?? 0;
    const avgRating =
      reviews.length > 0
        ? Math.round(
            (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) *
              10
          ) / 10
        : 0;

    return NextResponse.json({
      stats: { total, googleRouted, managerAlerts, avgRating },
      reviews,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
