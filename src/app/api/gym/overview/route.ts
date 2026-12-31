import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import {
  buildGymEnquiryWaUrl,
  buildGymInactiveWaUrl,
  buildGymRenewalWaUrl,
  computeLiveSubscriptionStatus,
  currentMonthStartIso,
} from "@/lib/gym/helpers";
import type {
  GymAttendanceRow,
  GymEnquiryRow,
  GymExpenseRow,
  GymFollowUpRow,
  GymInvoiceRow,
  GymMemberRow,
  GymPlanRow,
  GymServiceRow,
  GymSettingsRow,
  GymSubscriptionRow,
  GymTransactionRow,
} from "@/lib/gym/types";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { diffDaysIso, todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { gym } = await requireGymContext();
    const today = todayIstIso();
    const monthStart = currentMonthStartIso(today);

    let services: GymServiceRow[] = [];
    let plans: GymPlanRow[] = [];
    let members: GymMemberRow[] = [];
    let subscriptions: GymSubscriptionRow[] = [];
    let invoices: GymInvoiceRow[] = [];
    let transactions: GymTransactionRow[] = [];
    let enquiries: GymEnquiryRow[] = [];
    let followUps: GymFollowUpRow[] = [];
    let attendances: GymAttendanceRow[] = [];
    let expenses: GymExpenseRow[] = [];
    let settings: GymSettingsRow = {
      clinic_id: gym.id,
      invoice_prefix: "INV",
      gst_percent: 0,
      expiring_soon_days: 7,
      inactive_member_days: 7,
      gym_timings: gym.clinic_timings_text ?? "Mon-Sat 6 AM - 10 PM",
      updated_at: new Date().toISOString(),
    };

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      services = store.services;
      plans = store.plans;
      members = store.members;
      subscriptions = store.subscriptions;
      invoices = store.invoices;
      transactions = store.transactions;
      enquiries = store.enquiries;
      followUps = store.followUps;
      attendances = store.attendances;
      expenses = store.expenses;
      settings = store.settings;
    } else {
      const supabase = await createServerSupabaseClient();
      const [
        svcRes,
        planRes,
        memRes,
        subRes,
        invRes,
        txRes,
        enqRes,
        fuRes,
        attRes,
        expRes,
        setRes,
      ] = await Promise.all([
        supabase.from("gym_services").select("*").eq("clinic_id", gym.id).order("name"),
        supabase.from("gym_plans").select("*").eq("clinic_id", gym.id).order("duration_days"),
        supabase.from("gym_members").select("*").eq("clinic_id", gym.id),
        supabase
          .from("gym_subscriptions")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("end_date", { ascending: false }),
        supabase.from("gym_invoices").select("*").eq("clinic_id", gym.id),
        supabase
          .from("gym_invoice_transactions")
          .select("*")
          .eq("clinic_id", gym.id)
          .gte("paid_at", `${monthStart}T00:00:00+05:30`),
        supabase.from("gym_enquiries").select("*").eq("clinic_id", gym.id),
        supabase
          .from("gym_follow_ups")
          .select("*")
          .eq("clinic_id", gym.id)
          .eq("done", false)
          .order("due_date", { ascending: true }),
        supabase
          .from("gym_attendances")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("visited_on", { ascending: false })
          .limit(500),
        supabase
          .from("gym_expenses")
          .select("*")
          .eq("clinic_id", gym.id)
          .gte("expense_date", monthStart),
        supabase.from("gym_settings").select("*").eq("clinic_id", gym.id).maybeSingle(),
      ]);

      services = (svcRes.data ?? []) as GymServiceRow[];
      plans = (planRes.data ?? []) as GymPlanRow[];
      members = (memRes.data ?? []) as GymMemberRow[];
      subscriptions = (subRes.data ?? []) as GymSubscriptionRow[];
      invoices = (invRes.data ?? []) as GymInvoiceRow[];
      transactions = (txRes.data ?? []) as GymTransactionRow[];
      enquiries = (enqRes.data ?? []) as GymEnquiryRow[];
      followUps = (fuRes.data ?? []) as GymFollowUpRow[];
      attendances = (attRes.data ?? []) as GymAttendanceRow[];
      expenses = (expRes.data ?? []) as GymExpenseRow[];
      if (setRes.data) settings = setRes.data as GymSettingsRow;
    }

    const memberById = new Map(members.map((m) => [m.id, m]));
    const enquiryById = new Map(enquiries.map((e) => [e.id, e]));

    // Latest non-renewed subscription per member
    const latestSubByMember = new Map<string, GymSubscriptionRow>();
    for (const sub of subscriptions) {
      if (sub.status === "renewed") continue;
      const existing = latestSubByMember.get(sub.member_id);
      if (!existing || sub.end_date > existing.end_date) {
        latestSubByMember.set(sub.member_id, sub);
      }
    }

    // Last attendance per member
    const lastAttByMember = new Map<string, string>();
    let todayCheckIns = 0;
    for (const att of attendances) {
      if (att.visited_on === today) todayCheckIns += 1;
      const prev = lastAttByMember.get(att.member_id);
      if (!prev || att.visited_on > prev) {
        lastAttByMember.set(att.member_id, att.visited_on);
      }
    }

    const expiringSoon: Array<{
      subscriptionId: string;
      memberId: string;
      memberName: string;
      memberCode: string;
      phone: string;
      planName: string;
      endDate: string;
      daysLeft: number;
      status: string;
      waUrl: string;
    }> = [];

    for (const sub of latestSubByMember.values()) {
      const member = memberById.get(sub.member_id);
      if (!member || member.status !== "active") continue;
      const liveStatus = computeLiveSubscriptionStatus({
        storedStatus: sub.status,
        startDate: sub.start_date,
        endDate: sub.end_date,
        todayIso: today,
        expiringSoonDays: settings.expiring_soon_days,
      });
      if (liveStatus === "expiring" || liveStatus === "expired") {
        const daysLeft = diffDaysIso(sub.end_date, today);
        expiringSoon.push({
          subscriptionId: sub.id,
          memberId: member.id,
          memberName: member.name,
          memberCode: member.member_code,
          phone: member.phone,
          planName: sub.plan_name,
          endDate: sub.end_date,
          daysLeft,
          status: liveStatus,
          waUrl: buildGymRenewalWaUrl({
            phone: member.phone,
            memberName: member.name,
            gymName: gym.name,
            planName: sub.plan_name,
            endDate: sub.end_date,
          }),
        });
      }
    }
    expiringSoon.sort((a, b) => a.daysLeft - b.daysLeft);

    const inactiveMembers: Array<{
      memberId: string;
      memberName: string;
      memberCode: string;
      phone: string;
      lastVisitedOn: string | null;
      daysAbsent: number | null;
      waUrl: string;
    }> = [];

    for (const m of members) {
      if (m.status !== "active") continue;
      const lastVisit = lastAttByMember.get(m.id) ?? null;
      if (lastVisit) {
        const daysAbsent = diffDaysIso(today, lastVisit);
        if (daysAbsent >= settings.inactive_member_days) {
          inactiveMembers.push({
            memberId: m.id,
            memberName: m.name,
            memberCode: m.member_code,
            phone: m.phone,
            lastVisitedOn: lastVisit,
            daysAbsent,
            waUrl: buildGymInactiveWaUrl({
              phone: m.phone,
              memberName: m.name,
              gymName: gym.name,
              daysAbsent,
            }),
          });
        }
      } else {
        const sinceJoin = diffDaysIso(today, m.joined_on);
        if (sinceJoin >= settings.inactive_member_days) {
          inactiveMembers.push({
            memberId: m.id,
            memberName: m.name,
            memberCode: m.member_code,
            phone: m.phone,
            lastVisitedOn: null,
            daysAbsent: sinceJoin,
            waUrl: buildGymInactiveWaUrl({
              phone: m.phone,
              memberName: m.name,
              gymName: gym.name,
              daysAbsent: sinceJoin,
            }),
          });
        }
      }
    }
    inactiveMembers.sort((a, b) => (b.daysAbsent ?? 0) - (a.daysAbsent ?? 0));

    const pendingFollowUps = followUps
      .filter((fu) => !fu.done)
      .map((fu) => {
        const enq = enquiryById.get(fu.enquiry_id);
        return {
          followUpId: fu.id,
          enquiryId: fu.enquiry_id,
          name: enq?.name ?? "Lead",
          phone: enq?.phone ?? "",
          status: enq?.status ?? "lead",
          dueDate: fu.due_date,
          method: fu.method,
          waUrl: enq
            ? buildGymEnquiryWaUrl({
                phone: enq.phone,
                name: enq.name,
                gymName: gym.name,
              })
            : null,
        };
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 12);

    const monthlyCollections = transactions
      .filter((t) => t.paid_at.slice(0, 10) >= monthStart)
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const pendingDues = invoices
      .filter((inv) => inv.status !== "cancelled" && inv.status !== "refund")
      .reduce((sum, inv) => sum + (Number(inv.due_amount) || 0), 0);

    const monthlyExpensesTotal = expenses
      .filter((e) => e.expense_date >= monthStart)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const monthlyPaidExpenses = expenses
      .filter((e) => e.expense_date >= monthStart && e.status === "paid")
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const openLeads = enquiries.filter(
      (e) => e.status === "lead" || e.status === "trial"
    ).length;

    const activeMembers = members.filter((m) => m.status === "active").length;
    const frozenMembers = members.filter((m) => m.status === "frozen").length;

    return NextResponse.json({
      gymName: gym.name,
      today,
      settings,
      kpis: {
        activeMembers,
        frozenMembers,
        totalMembers: members.length,
        todayCheckIns,
        expiringSoonCount: expiringSoon.filter((e) => e.status === "expiring").length,
        expiredCount: expiringSoon.filter((e) => e.status === "expired").length,
        monthlyCollections,
        pendingDues,
        monthlyExpenses: monthlyExpensesTotal,
        monthlyPaidExpenses,
        netCashflow: monthlyCollections - monthlyPaidExpenses,
        openLeads,
        pendingFollowUpsCount: pendingFollowUps.length,
      },
      expiringSoon: expiringSoon.slice(0, 15),
      inactiveMembers: inactiveMembers.slice(0, 15),
      pendingFollowUps,
      services,
      plans,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
