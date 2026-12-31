import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import { buildGymInactiveWaUrl } from "@/lib/gym/helpers";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import type { GymAttendanceRow, GymMemberRow, GymSubscriptionRow } from "@/lib/gym/types";
import { gymCheckInSchema } from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { diffDaysIso, todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { gym } = await requireGymContext();
    const today = todayIstIso();

    let members: GymMemberRow[] = [];
    let attendances: GymAttendanceRow[] = [];
    let inactiveDays = 7;

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      members = store.members;
      attendances = store.attendances;
      inactiveDays = store.settings.inactive_member_days;
    } else {
      const supabase = await createServerSupabaseClient();
      const [memRes, attRes, setRes] = await Promise.all([
        supabase.from("gym_members").select("*").eq("clinic_id", gym.id),
        supabase
          .from("gym_attendances")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("checked_in_at", { ascending: false })
          .limit(500),
        supabase
          .from("gym_settings")
          .select("inactive_member_days")
          .eq("clinic_id", gym.id)
          .maybeSingle(),
      ]);
      members = (memRes.data ?? []) as GymMemberRow[];
      attendances = (attRes.data ?? []) as GymAttendanceRow[];
      if (setRes.data?.inactive_member_days) {
        inactiveDays = setRes.data.inactive_member_days;
      }
    }

    const memberById = new Map(members.map((m) => [m.id, m]));
    const lastVisitMap = new Map<string, string>();
    const checkedInIds = new Set<string>();

    const todayList = attendances
      .filter((a) => a.visited_on === today)
      .map((a) => {
        checkedInIds.add(a.member_id);
        const m = memberById.get(a.member_id);
        return {
          ...a,
          memberName: m?.name ?? "Member",
          memberCode: m?.member_code ?? "",
          phone: m?.phone ?? "",
        };
      });

    for (const a of attendances) {
      const prev = lastVisitMap.get(a.member_id);
      if (!prev || a.visited_on > prev) lastVisitMap.set(a.member_id, a.visited_on);
    }

    const inactive = members
      .filter((m) => m.status === "active")
      .map((m) => {
        const last = lastVisitMap.get(m.id) ?? null;
        const daysAbsent = last ? diffDaysIso(today, last) : diffDaysIso(today, m.joined_on);
        return {
          memberId: m.id,
          name: m.name,
          memberCode: m.member_code,
          phone: m.phone,
          lastVisitedOn: last,
          daysAbsent,
          waUrl: buildGymInactiveWaUrl({
            phone: m.phone,
            memberName: m.name,
            gymName: gym.name,
            daysAbsent,
          }),
        };
      })
      .filter((x) => x.daysAbsent >= inactiveDays)
      .sort((a, b) => b.daysAbsent - a.daysAbsent);

    const roster = members
      .filter((m) => m.status === "active")
      .map((m) => ({
        id: m.id,
        name: m.name,
        memberCode: m.member_code,
        phone: m.phone,
        checkedInToday: checkedInIds.has(m.id),
      }));

    return NextResponse.json({ today, todayList, inactive, roster, inactiveDays });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymCheckInSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || (!parsed.data.memberId && !parsed.data.query)) {
      return NextResponse.json(
        { error: "Select a member or enter phone / code / name" },
        { status: 400 }
      );
    }

    const { memberId, query } = parsed.data;
    const today = todayIstIso();
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      let member: GymMemberRow | undefined;
      if (memberId) {
        member = store.members.find((m) => m.id === memberId && m.clinic_id === gym.id);
      } else if (query) {
        const needle = query.toLowerCase();
        member = store.members.find(
          (m) =>
            m.clinic_id === gym.id &&
            (m.phone.includes(needle) ||
              m.member_code.toLowerCase() === needle ||
              m.name.toLowerCase().includes(needle))
        );
      }

      if (!member) {
        return NextResponse.json({ error: "Member not found" }, { status: 404 });
      }
      if (member.status === "frozen") {
        return NextResponse.json(
          { error: `${member.name}'s membership is currently frozen.` },
          { status: 409 }
        );
      }

      const existing = store.attendances.find(
        (a) => a.member_id === member!.id && a.visited_on === today
      );
      if (existing) {
        return NextResponse.json({
          ok: true,
          alreadyCheckedIn: true,
          attendance: existing,
          memberName: member.name,
        });
      }

      const sub: GymSubscriptionRow | undefined = store.subscriptions.find(
        (s) => s.member_id === member!.id && s.status !== "renewed"
      );

      const att: GymAttendanceRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        member_id: member.id,
        subscription_id: sub?.id ?? null,
        visited_on: today,
        checked_in_at: nowIso,
        created_at: nowIso,
      };
      store.attendances.unshift(att);

      return NextResponse.json(
        {
          ok: true,
          alreadyCheckedIn: false,
          attendance: att,
          memberName: member.name,
        },
        { status: 201 }
      );
    }

    const supabase = await createServerSupabaseClient();
    let member: GymMemberRow | null = null;
    if (memberId) {
      const { data } = await supabase
        .from("gym_members")
        .select("*")
        .eq("id", memberId)
        .eq("clinic_id", gym.id)
        .maybeSingle();
      member = (data as GymMemberRow) ?? null;
    } else if (query) {
      const clean = query.trim();
      const { data } = await supabase
        .from("gym_members")
        .select("*")
        .eq("clinic_id", gym.id)
        .or(`phone.eq.${clean},member_code.ilike.${clean},name.ilike.%${clean}%`)
        .limit(1)
        .maybeSingle();
      member = (data as GymMemberRow) ?? null;
    }

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    if (member.status === "frozen") {
      return NextResponse.json(
        { error: `${member.name}'s membership is currently frozen.` },
        { status: 409 }
      );
    }

    const { data: existing } = await supabase
      .from("gym_attendances")
      .select("*")
      .eq("member_id", member.id)
      .eq("visited_on", today)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({
        ok: true,
        alreadyCheckedIn: true,
        attendance: existing,
        memberName: member.name,
      });
    }

    const { data: latestSub } = await supabase
      .from("gym_subscriptions")
      .select("id")
      .eq("member_id", member.id)
      .eq("clinic_id", gym.id)
      .neq("status", "renewed")
      .order("end_date", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: inserted, error } = await supabase
      .from("gym_attendances")
      .insert({
        clinic_id: gym.id,
        member_id: member.id,
        subscription_id: latestSub?.id ?? null,
        visited_on: today,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        ok: true,
        alreadyCheckedIn: false,
        attendance: inserted,
        memberName: member.name,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
