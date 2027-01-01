import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import type { DcReviewRow } from "@/lib/clinic-os/types";
import { dcReviewSchema } from "@/lib/clinic-os/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);

    let reviews: DcReviewRow[] = [];
    if (usePreviewClientStore()) {
      reviews = getClinicOsPreviewStore(clinic.specialty).reviews;
    } else {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("dc_reviews")
        .select("*")
        .eq("clinic_id", clinic.id)
        .order("reviewed_on", { ascending: false });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      reviews = (data ?? []) as DcReviewRow[];
    }

    const avg = (k: "professionalism" | "communication" | "cleanliness") => {
      if (!reviews.length) return 0;
      return (
        Math.round((reviews.reduce((s, r) => s + Number(r[k] || 0), 0) / reviews.length) * 10) /
        10
      );
    };

    return NextResponse.json({
      specialty: clinic.specialty,
      averages: {
        professionalism: avg("professionalism"),
        communication: avg("communication"),
        cleanliness: avg("cleanliness"),
      },
      reviews,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcReviewSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      const row: DcReviewRow = {
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        patient_name: input.patient_name || null,
        doctor_name: input.doctor_name,
        procedure_name: input.procedure_name || null,
        professionalism: input.professionalism,
        communication: input.communication,
        cleanliness: input.cleanliness,
        comment: input.comment || null,
        reviewed_on: today,
        created_at: now,
      };
      store.reviews.unshift(row);
      return NextResponse.json({ review: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("dc_reviews")
      .insert({
        clinic_id: clinic.id,
        patient_name: input.patient_name || null,
        doctor_name: input.doctor_name,
        procedure_name: input.procedure_name || null,
        professionalism: input.professionalism,
        communication: input.communication,
        cleanliness: input.cleanliness,
        comment: input.comment || null,
        reviewed_on: today,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ review: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
