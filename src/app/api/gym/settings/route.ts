import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import { gymSettingsSchema } from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { gym } = await requireGymContext();

    if (usePreviewClientStore()) {
      return NextResponse.json({
        gymName: gym.name,
        settings: getGymPreviewStore().settings,
      });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("gym_settings")
      .select("*")
      .eq("clinic_id", gym.id)
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({
      gymName: gym.name,
      settings: data ?? {
        clinic_id: gym.id,
        invoice_prefix: "INV",
        gst_percent: 0,
        expiring_soon_days: 7,
        inactive_member_days: 7,
        gym_timings: gym.clinic_timings_text ?? "Mon-Sat 6 AM - 10 PM",
        updated_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymSettingsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const next = {
      clinic_id: gym.id,
      invoice_prefix: parsed.data.invoice_prefix.toUpperCase(),
      gst_percent: parsed.data.gst_percent,
      expiring_soon_days: parsed.data.expiring_soon_days,
      inactive_member_days: parsed.data.inactive_member_days,
      gym_timings: parsed.data.gym_timings || null,
      updated_at: nowIso,
    };

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      store.settings = next;
      return NextResponse.json({ ok: true, settings: next });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("gym_settings")
      .upsert(next, { onConflict: "clinic_id" })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, settings: data });
  } catch (err) {
    return handleApiError(err);
  }
}
