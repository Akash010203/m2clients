import { NextResponse } from "next/server";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/validation";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid business ID" }, { status: 400 });
    }

    if (usePreviewDataStore()) {
      const store = getPreviewStore();
      const business = store.clinics.find((c) => c.id === id);
      if (!business) {
        return NextResponse.json(
          { error: "Business not found" },
          { status: 404 }
        );
      }
      if (business.specialty !== "cafe") {
        return NextResponse.json(
          { error: "Static QR reviews list is only for cafes" },
          { status: 400 }
        );
      }

      const reviews = store.feedback
        .filter((f) => f.clinic_id === id && f.source === "static_qr")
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

    const admin = getSupabaseAdmin();
    const { data: business, error: bizErr } = await admin
      .from("clinics")
      .select("id, specialty")
      .eq("id", id)
      .maybeSingle();

    if (bizErr) {
      return NextResponse.json({ error: bizErr.message }, { status: 500 });
    }
    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 });
    }
    if (business.specialty !== "cafe") {
      return NextResponse.json(
        { error: "Static QR reviews list is only for cafes" },
        { status: 400 }
      );
    }

    const [totalRes, googleRes, alertsRes, listRes] = await Promise.all([
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", id)
        .eq("source", "static_qr"),
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", id)
        .eq("source", "static_qr")
        .eq("routed_to_google", true),
      admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", id)
        .eq("source", "static_qr")
        .eq("routed_to_google", false),
      admin
        .from("feedback")
        .select(
          "id, rating, comment, routed_to_google, customer_name, customer_phone, table_or_ref, doctor_alerted_at, created_at"
        )
        .eq("clinic_id", id)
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
