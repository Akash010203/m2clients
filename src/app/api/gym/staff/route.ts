import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import type {
  GymStaffAttendanceRow,
  GymStaffLeaveRow,
  GymStaffRow,
} from "@/lib/gym/types";
import { gymStaffActionSchema, gymStaffSchema } from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { gym } = await requireGymContext();
    const today = todayIstIso();

    let staff: GymStaffRow[] = [];
    let attendances: GymStaffAttendanceRow[] = [];
    let leaves: GymStaffLeaveRow[] = [];

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      staff = store.staff;
      attendances = store.staffAttendances.filter((a) => a.work_date === today);
      leaves = store.staffLeaves;
    } else {
      const supabase = await createServerSupabaseClient();
      const [staffRes, attRes, leaveRes] = await Promise.all([
        supabase
          .from("gym_staff")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("name"),
        supabase
          .from("gym_staff_attendances")
          .select("*")
          .eq("clinic_id", gym.id)
          .eq("work_date", today),
        supabase
          .from("gym_staff_leaves")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("created_at", { ascending: false }),
      ]);
      if (staffRes.error) {
        return NextResponse.json({ error: staffRes.error.message }, { status: 500 });
      }
      staff = (staffRes.data ?? []) as GymStaffRow[];
      attendances = (attRes.data ?? []) as GymStaffAttendanceRow[];
      leaves = (leaveRes.data ?? []) as GymStaffLeaveRow[];
    }

    const attByStaff = new Map(attendances.map((a) => [a.staff_id, a]));
    const staffById = new Map(staff.map((s) => [s.id, s]));

    return NextResponse.json({
      today,
      staff: staff.map((s) => ({
        ...s,
        monthly_salary: Number(s.monthly_salary) || 0,
        todayAttendance: attByStaff.get(s.id) ?? null,
      })),
      leaves: leaves.map((l) => ({
        ...l,
        staffName: staffById.get(l.staff_id)?.name ?? "Staff",
        staffRole: staffById.get(l.staff_id)?.role ?? "",
      })),
      totalPayroll: staff
        .filter((s) => s.is_active)
        .reduce((sum, s) => sum + (Number(s.monthly_salary) || 0), 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymStaffSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid staff details" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      const row: GymStaffRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        name: input.name,
        phone: input.phone,
        role: input.role,
        shift: input.shift || null,
        monthly_salary: input.monthly_salary,
        joined_on: input.joined_on || today,
        is_active: true,
        created_at: nowIso,
      };
      store.staff.push(row);
      return NextResponse.json({ staff: row }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("gym_staff")
      .insert({
        clinic_id: gym.id,
        name: input.name,
        phone: input.phone,
        role: input.role,
        shift: input.shift || null,
        monthly_salary: input.monthly_salary,
        joined_on: input.joined_on || today,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ staff: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymStaffActionSchema.safeParse(
      await req.json().catch(() => null)
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid staff action" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      if (input.action === "check_in") {
        const existing = store.staffAttendances.find(
          (a) => a.staff_id === input.staffId && a.work_date === today
        );
        if (existing) {
          existing.status = input.status;
          return NextResponse.json({ ok: true, attendance: existing });
        }
        const row: GymStaffAttendanceRow = {
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          staff_id: input.staffId,
          work_date: today,
          checked_in_at: nowIso,
          checked_out_at: null,
          status: input.status,
          created_at: nowIso,
        };
        store.staffAttendances.push(row);
        return NextResponse.json({ ok: true, attendance: row });
      }
      if (input.action === "check_out") {
        const existing = store.staffAttendances.find(
          (a) => a.staff_id === input.staffId && a.work_date === today
        );
        if (!existing) {
          return NextResponse.json({ error: "Staff has not checked in today" }, { status: 409 });
        }
        existing.checked_out_at = nowIso;
        return NextResponse.json({ ok: true, attendance: existing });
      }
      if (input.action === "toggle_active") {
        const target = store.staff.find((s) => s.id === input.staffId);
        if (!target) return NextResponse.json({ error: "Staff not found" }, { status: 404 });
        target.is_active = input.is_active;
        return NextResponse.json({ ok: true });
      }
      if (input.action === "add_leave") {
        const row: GymStaffLeaveRow = {
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          staff_id: input.staffId,
          leave_type: input.leave_type,
          start_date: input.start_date,
          end_date: input.end_date,
          reason: input.reason || null,
          status: "pending",
          created_at: nowIso,
        };
        store.staffLeaves.unshift(row);
        return NextResponse.json({ ok: true, leave: row });
      }
      // decide_leave
      const leave = store.staffLeaves.find((l) => l.id === input.leaveId);
      if (!leave) return NextResponse.json({ error: "Leave not found" }, { status: 404 });
      leave.status = input.status;
      return NextResponse.json({ ok: true, leave });
    }

    const supabase = await createServerSupabaseClient();
    if (input.action === "check_in") {
      const { data: existing } = await supabase
        .from("gym_staff_attendances")
        .select("id")
        .eq("staff_id", input.staffId)
        .eq("work_date", today)
        .maybeSingle();

      if (existing) {
        const { data } = await supabase
          .from("gym_staff_attendances")
          .update({ status: input.status })
          .eq("id", existing.id)
          .select("*")
          .single();
        return NextResponse.json({ ok: true, attendance: data });
      }

      const { data, error } = await supabase
        .from("gym_staff_attendances")
        .insert({
          clinic_id: gym.id,
          staff_id: input.staffId,
          work_date: today,
          status: input.status,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, attendance: data });
    }

    if (input.action === "check_out") {
      const { data, error } = await supabase
        .from("gym_staff_attendances")
        .update({ checked_out_at: nowIso })
        .eq("staff_id", input.staffId)
        .eq("clinic_id", gym.id)
        .eq("work_date", today)
        .select("*")
        .maybeSingle();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (!data) {
        return NextResponse.json({ error: "Staff has not checked in today" }, { status: 409 });
      }
      return NextResponse.json({ ok: true, attendance: data });
    }

    if (input.action === "toggle_active") {
      const { error } = await supabase
        .from("gym_staff")
        .update({ is_active: input.is_active })
        .eq("id", input.staffId)
        .eq("clinic_id", gym.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    if (input.action === "add_leave") {
      const { data, error } = await supabase
        .from("gym_staff_leaves")
        .insert({
          clinic_id: gym.id,
          staff_id: input.staffId,
          leave_type: input.leave_type,
          start_date: input.start_date,
          end_date: input.end_date,
          reason: input.reason || null,
          status: "pending",
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, leave: data });
    }

    // decide_leave
    const { error } = await supabase
      .from("gym_staff_leaves")
      .update({ status: input.status })
      .eq("id", input.leaveId)
      .eq("clinic_id", gym.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
