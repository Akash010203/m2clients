import { NextResponse } from "next/server";
import { handleApiError, requireClinicMember } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isUuid, updateRecallSchema } from "@/lib/validation";
import { addDaysIso, todayIstIso } from "@/lib/templates/presets";
import { usePreviewClientStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { clinic } = await requireClinicMember();
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid recall ID" }, { status: 400 });
    }
    const body = await req.json().catch(() => null);
    const parsed = updateRecallSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid action", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action } = parsed.data;

    if (usePreviewClientStore()) {
      const store = getPreviewStore();
      const row = store.visits.find(
        (v) => v.id === id && v.clinic_id === clinic.id
      );
      if (!row) {
        return NextResponse.json({ error: "Recall not found" }, { status: 404 });
      }
      if (action === "log_manual_wa") {
        return NextResponse.json({ ok: true, action });
      }
      if (action === "visited") {
        row.status = "completed";
        row.completed_at = new Date().toISOString();
      } else if (action === "cancel") {
        row.status = "cancelled";
      } else if (action === "snooze_7d") {
        const baseDate =
          row.next_due_date && row.next_due_date >= todayIstIso()
            ? row.next_due_date
            : todayIstIso();
        row.next_due_date = addDaysIso(baseDate, 7);
        row.status = "pending";
        row.reschedule_note = null;
      }
      return NextResponse.json({ ok: true, recall: row });
    }

    const supabase = await createServerSupabaseClient();

    // Fetch recall strictly scoped to clinic.id
    const { data: existing, error: fetchErr } = await supabase
      .from("visits_and_recalls")
      .select("id, patient_id, next_due_date, treatment_label")
      .eq("id", id)
      .eq("clinic_id", clinic.id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Recall not found" }, { status: 404 });
    }

    if (action === "log_manual_wa") {
      const { error: logErr } = await supabase.from("message_logs").insert({
        clinic_id: clinic.id,
        patient_id: existing.patient_id,
        direction: "outbound",
        channel_mode: "manual_link",
        category: "utility_recall",
        status: "manual_clicked",
        payload_preview: `Manual WA reminder for ${existing.treatment_label}`,
      });

      if (logErr) {
        return NextResponse.json({ error: logErr.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, action });
    }

    let updatePayload: Record<string, unknown> = {};
    if (action === "visited") {
      updatePayload = {
        status: "completed",
        completed_at: new Date().toISOString(),
      };
    } else if (action === "cancel") {
      updatePayload = { status: "cancelled" };
    } else if (action === "snooze_7d") {
      const baseDate =
        existing.next_due_date && existing.next_due_date >= todayIstIso()
          ? existing.next_due_date
          : todayIstIso();
      updatePayload = {
        next_due_date: addDaysIso(baseDate, 7),
        status: "pending",
        reschedule_note: null,
        reminded_7d_at: null,
        reminded_2d_at: null,
        reminded_0d_at: null,
        reminded_overdue_at: null,
      };
    }

    let { data: updated, error: updateErr } = await supabase
      .from("visits_and_recalls")
      .update(updatePayload)
      .eq("id", id)
      .eq("clinic_id", clinic.id)
      .select("*")
      .single();

    // Graceful fallback if DB hasn't run updated migration adding completed_at yet
    if (
      updateErr &&
      action === "visited" &&
      updateErr.message.includes("completed_at")
    ) {
      const retry = await supabase
        .from("visits_and_recalls")
        .update({ status: "completed" })
        .eq("id", id)
        .eq("clinic_id", clinic.id)
        .select("*")
        .single();
      updated = retry.data;
      updateErr = retry.error;
    }

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, recall: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
