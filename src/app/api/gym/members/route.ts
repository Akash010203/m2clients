import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import {
  buildGymRenewalWaUrl,
  computeEndDate,
  computeLiveSubscriptionStatus,
  formatInvoiceNumber,
  formatMemberCode,
  parseMaxSeqFromCodes,
} from "@/lib/gym/helpers";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import type {
  GymAttendanceRow,
  GymInvoiceRow,
  GymMemberRow,
  GymPlanRow,
  GymSettingsRow,
  GymSubscriptionRow,
} from "@/lib/gym/types";
import {
  calculateInvoiceTotals,
  gymEnrollMemberSchema,
  gymMemberActionSchema,
} from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const statusFilter = (url.searchParams.get("status") ?? "all").trim();
    const today = todayIstIso();

    let members: GymMemberRow[] = [];
    let subscriptions: GymSubscriptionRow[] = [];
    let invoices: GymInvoiceRow[] = [];
    let attendances: GymAttendanceRow[] = [];
    let plans: GymPlanRow[] = [];
    let expiringSoonDays = 7;

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      members = store.members;
      subscriptions = store.subscriptions;
      invoices = store.invoices;
      attendances = store.attendances;
      plans = store.plans;
      expiringSoonDays = store.settings.expiring_soon_days;
    } else {
      const supabase = await createServerSupabaseClient();
      const [memRes, subRes, invRes, attRes, planRes, setRes] = await Promise.all([
        supabase
          .from("gym_members")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("gym_subscriptions")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("end_date", { ascending: false }),
        supabase.from("gym_invoices").select("*").eq("clinic_id", gym.id),
        supabase
          .from("gym_attendances")
          .select("member_id, visited_on")
          .eq("clinic_id", gym.id)
          .order("visited_on", { ascending: false })
          .limit(500),
        supabase
          .from("gym_plans")
          .select("*")
          .eq("clinic_id", gym.id)
          .eq("is_active", true)
          .order("duration_days"),
        supabase
          .from("gym_settings")
          .select("expiring_soon_days")
          .eq("clinic_id", gym.id)
          .maybeSingle(),
      ]);

      if (memRes.error) {
        return NextResponse.json({ error: memRes.error.message }, { status: 500 });
      }
      members = (memRes.data ?? []) as GymMemberRow[];
      subscriptions = (subRes.data ?? []) as GymSubscriptionRow[];
      invoices = (invRes.data ?? []) as GymInvoiceRow[];
      attendances = (attRes.data ?? []) as GymAttendanceRow[];
      plans = (planRes.data ?? []) as GymPlanRow[];
      if (setRes.data?.expiring_soon_days) {
        expiringSoonDays = setRes.data.expiring_soon_days;
      }
    }

    const latestSub = new Map<string, GymSubscriptionRow>();
    for (const sub of subscriptions) {
      if (sub.status === "renewed") continue;
      const existing = latestSub.get(sub.member_id);
      if (!existing || sub.end_date > existing.end_date) {
        latestSub.set(sub.member_id, sub);
      }
    }

    const dueByMember = new Map<string, number>();
    for (const inv of invoices) {
      if (inv.status === "cancelled" || inv.status === "refund") continue;
      dueByMember.set(
        inv.member_id,
        (dueByMember.get(inv.member_id) ?? 0) + (Number(inv.due_amount) || 0)
      );
    }

    const lastAtt = new Map<string, string>();
    for (const att of attendances) {
      const prev = lastAtt.get(att.member_id);
      if (!prev || att.visited_on > prev) lastAtt.set(att.member_id, att.visited_on);
    }

    const enriched = members
      .map((m) => {
        const sub = latestSub.get(m.id) ?? null;
        const liveSubStatus = sub
          ? computeLiveSubscriptionStatus({
              storedStatus: sub.status,
              startDate: sub.start_date,
              endDate: sub.end_date,
              todayIso: today,
              expiringSoonDays,
            })
          : null;
        const pendingDue = dueByMember.get(m.id) ?? 0;
        const waUrl = sub
          ? buildGymRenewalWaUrl({
              phone: m.phone,
              memberName: m.name,
              gymName: gym.name,
              planName: sub.plan_name,
              endDate: sub.end_date,
            })
          : `https://wa.me/91${m.phone.replace(/\D/g, "").slice(-10)}`;

        return {
          ...m,
          subscription: sub ? { ...sub, liveStatus: liveSubStatus } : null,
          pendingDue,
          lastVisitedOn: lastAtt.get(m.id) ?? null,
          waUrl,
        };
      })
      .filter((m) => {
        if (q) {
          const hit =
            m.name.toLowerCase().includes(q) ||
            m.phone.includes(q) ||
            m.member_code.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (statusFilter === "all") return true;
        if (statusFilter === "frozen") return m.status === "frozen";
        if (statusFilter === "inactive") return m.status === "inactive";
        if (statusFilter === "expiring") return m.subscription?.liveStatus === "expiring";
        if (statusFilter === "expired") return m.subscription?.liveStatus === "expired";
        if (statusFilter === "active") return m.status === "active";
        return true;
      });

    return NextResponse.json({ members: enriched, plans });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymEnrollMemberSchema.safeParse(
      await req.json().catch(() => null)
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid member details" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const startDate = input.start_date || today;
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      const dup = store.members.find(
        (m) => m.clinic_id === gym.id && m.phone === input.phone
      );
      if (dup) {
        return NextResponse.json(
          { error: `A member with phone ${input.phone} already exists (${dup.member_code}).` },
          { status: 409 }
        );
      }

      store.memberSeq += 1;
      const member: GymMemberRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        patient_id: null,
        member_code: formatMemberCode(store.memberSeq),
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        emergency_contact: input.emergency_contact || null,
        health_issue: input.health_issue || null,
        gender: input.gender,
        dob: input.dob || null,
        address: input.address || null,
        city: gym.city,
        goal: input.goal,
        source: input.source,
        status: "active",
        photo_url: null,
        joined_on: today,
        created_at: nowIso,
      };
      store.members.unshift(member);

      let subscription: GymSubscriptionRow | null = null;
      let invoice: GymInvoiceRow | null = null;

      if (input.plan_id) {
        const plan = store.plans.find((p) => p.id === input.plan_id);
        if (!plan) {
          return NextResponse.json({ error: "Selected plan not found" }, { status: 404 });
        }
        const endDate = computeEndDate(startDate, plan.duration_days);
        const liveStatus = computeLiveSubscriptionStatus({
          storedStatus: "ongoing",
          startDate,
          endDate,
          todayIso: today,
          expiringSoonDays: store.settings.expiring_soon_days,
        });
        subscription = {
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          member_id: member.id,
          plan_id: plan.id,
          plan_name: plan.name,
          renewed_from_id: null,
          start_date: startDate,
          end_date: endDate,
          status: liveStatus,
          created_at: nowIso,
        };
        store.subscriptions.unshift(subscription);

        const subtotal = Number(plan.fee_inr) + Number(plan.admission_fee_inr || 0);
        const totals = calculateInvoiceTotals({
          subtotal,
          discountAmount: input.discount_amount,
          gstPercent: Number(store.settings.gst_percent || 0),
          initialPayment: input.initial_payment,
          dueDate: startDate,
          todayIso: today,
        });

        store.invoiceSeq += 1;
        invoice = {
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          member_id: member.id,
          subscription_id: subscription.id,
          number: formatInvoiceNumber(
            store.settings.invoice_prefix,
            today,
            store.invoiceSeq
          ),
          issue_date: today,
          due_date: startDate,
          subtotal: totals.subtotal,
          discount_amount: totals.discountAmount,
          discount_note: input.discount_note || null,
          tax_amount: totals.taxAmount,
          total_amount: totals.totalAmount,
          paid_amount: totals.paidAmount,
          due_amount: totals.dueAmount,
          status: totals.status,
          created_at: nowIso,
        };
        store.invoices.unshift(invoice);

        if (totals.paidAmount > 0) {
          store.transactions.unshift({
            id: crypto.randomUUID(),
            clinic_id: gym.id,
            invoice_id: invoice.id,
            amount: totals.paidAmount,
            method: input.payment_method,
            reference_no: input.reference_no || null,
            notes: "Initial enrollment payment",
            paid_at: nowIso,
            created_at: nowIso,
          });
        }
      }

      return NextResponse.json({ member, subscription, invoice }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const [existingMemberRes, codeRes, settingsRes] = await Promise.all([
      supabase
        .from("gym_members")
        .select("id, member_code")
        .eq("clinic_id", gym.id)
        .eq("phone", input.phone)
        .maybeSingle(),
      supabase.from("gym_members").select("member_code").eq("clinic_id", gym.id),
      supabase.from("gym_settings").select("*").eq("clinic_id", gym.id).maybeSingle(),
    ]);

    if (existingMemberRes.data) {
      return NextResponse.json(
        {
          error: `A member with phone ${input.phone} already exists (${existingMemberRes.data.member_code}).`,
        },
        { status: 409 }
      );
    }

    const settings: GymSettingsRow = (settingsRes.data as GymSettingsRow) ?? {
      clinic_id: gym.id,
      invoice_prefix: "INV",
      gst_percent: 0,
      expiring_soon_days: 7,
      inactive_member_days: 7,
      gym_timings: null,
      updated_at: nowIso,
    };

    const nextSeq =
      parseMaxSeqFromCodes((codeRes.data ?? []).map((r) => r.member_code)) + 1;

    const { data: member, error: memberErr } = await supabase
      .from("gym_members")
      .insert({
        clinic_id: gym.id,
        member_code: formatMemberCode(nextSeq),
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        emergency_contact: input.emergency_contact || null,
        health_issue: input.health_issue || null,
        gender: input.gender,
        dob: input.dob || null,
        address: input.address || null,
        city: gym.city,
        goal: input.goal,
        source: input.source,
        status: "active",
        joined_on: today,
      })
      .select("*")
      .single();

    if (memberErr || !member) {
      return NextResponse.json(
        { error: memberErr?.message ?? "Failed to create member" },
        { status: 500 }
      );
    }

    let subscription = null;
    let invoice = null;

    if (input.plan_id) {
      const { data: plan } = await supabase
        .from("gym_plans")
        .select("*")
        .eq("id", input.plan_id)
        .eq("clinic_id", gym.id)
        .maybeSingle();

      if (plan) {
        const endDate = computeEndDate(startDate, plan.duration_days);
        const liveStatus = computeLiveSubscriptionStatus({
          storedStatus: "ongoing",
          startDate,
          endDate,
          todayIso: today,
          expiringSoonDays: settings.expiring_soon_days,
        });

        const { data: subRow, error: subErr } = await supabase
          .from("gym_subscriptions")
          .insert({
            clinic_id: gym.id,
            member_id: member.id,
            plan_id: plan.id,
            plan_name: plan.name,
            start_date: startDate,
            end_date: endDate,
            status: liveStatus,
          })
          .select("*")
          .single();

        if (!subErr && subRow) {
          subscription = subRow;
          const { data: invNums } = await supabase
            .from("gym_invoices")
            .select("number")
            .eq("clinic_id", gym.id);
          const invSeq =
            parseMaxSeqFromCodes((invNums ?? []).map((r) => r.number)) + 1;

          const subtotal = Number(plan.fee_inr) + Number(plan.admission_fee_inr || 0);
          const totals = calculateInvoiceTotals({
            subtotal,
            discountAmount: input.discount_amount,
            gstPercent: Number(settings.gst_percent || 0),
            initialPayment: input.initial_payment,
            dueDate: startDate,
            todayIso: today,
          });

          const { data: invRow } = await supabase
            .from("gym_invoices")
            .insert({
              clinic_id: gym.id,
              member_id: member.id,
              subscription_id: subRow.id,
              number: formatInvoiceNumber(settings.invoice_prefix, today, invSeq),
              issue_date: today,
              due_date: startDate,
              subtotal: totals.subtotal,
              discount_amount: totals.discountAmount,
              discount_note: input.discount_note || null,
              tax_amount: totals.taxAmount,
              total_amount: totals.totalAmount,
              paid_amount: totals.paidAmount,
              due_amount: totals.dueAmount,
              status: totals.status,
            })
            .select("*")
            .single();

          if (invRow) {
            invoice = invRow;
            if (totals.paidAmount > 0) {
              await supabase.from("gym_invoice_transactions").insert({
                clinic_id: gym.id,
                invoice_id: invRow.id,
                amount: totals.paidAmount,
                method: input.payment_method,
                reference_no: input.reference_no || null,
                notes: "Initial enrollment payment",
              });
            }
          }
        }
      }
    }

    return NextResponse.json({ member, subscription, invoice }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymMemberActionSchema.safeParse(
      await req.json().catch(() => null)
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid action" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      const member = store.members.find(
        (m) => m.id === input.memberId && m.clinic_id === gym.id
      );
      if (!member) {
        return NextResponse.json({ error: "Member not found" }, { status: 404 });
      }

      if (input.action === "freeze") {
        member.status = "frozen";
        for (const s of store.subscriptions) {
          if (s.member_id === member.id && (s.status === "ongoing" || s.status === "expiring")) {
            s.status = "frozen";
          }
        }
        return NextResponse.json({ ok: true, member });
      }

      if (input.action === "resume") {
        member.status = "active";
        for (const s of store.subscriptions) {
          if (s.member_id === member.id && s.status === "frozen") {
            s.status = computeLiveSubscriptionStatus({
              storedStatus: "ongoing",
              startDate: s.start_date,
              endDate: s.end_date,
              todayIso: today,
              expiringSoonDays: store.settings.expiring_soon_days,
            });
          }
        }
        return NextResponse.json({ ok: true, member });
      }

      if (input.action === "deactivate") {
        member.status = "inactive";
        return NextResponse.json({ ok: true, member });
      }

      // renew
      const plan = store.plans.find((p) => p.id === input.planId);
      if (!plan) {
        return NextResponse.json({ error: "Plan not found" }, { status: 404 });
      }
      const prevSub = store.subscriptions.find(
        (s) => s.member_id === member.id && s.status !== "renewed"
      );
      if (prevSub) prevSub.status = "renewed";

      const startDate = input.startDate || today;
      const endDate = computeEndDate(startDate, plan.duration_days);
      const sub: GymSubscriptionRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        member_id: member.id,
        plan_id: plan.id,
        plan_name: plan.name,
        renewed_from_id: prevSub?.id ?? null,
        start_date: startDate,
        end_date: endDate,
        status: computeLiveSubscriptionStatus({
          storedStatus: "ongoing",
          startDate,
          endDate,
          todayIso: today,
          expiringSoonDays: store.settings.expiring_soon_days,
        }),
        created_at: nowIso,
      };
      member.status = "active";
      store.subscriptions.unshift(sub);

      const totals = calculateInvoiceTotals({
        subtotal: Number(plan.fee_inr),
        discountAmount: input.discountAmount,
        gstPercent: Number(store.settings.gst_percent || 0),
        initialPayment: input.initialPayment,
        dueDate: startDate,
        todayIso: today,
      });

      store.invoiceSeq += 1;
      const invoice: GymInvoiceRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        member_id: member.id,
        subscription_id: sub.id,
        number: formatInvoiceNumber(
          store.settings.invoice_prefix,
          today,
          store.invoiceSeq
        ),
        issue_date: today,
        due_date: startDate,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
        discount_note: input.discountNote || null,
        tax_amount: totals.taxAmount,
        total_amount: totals.totalAmount,
        paid_amount: totals.paidAmount,
        due_amount: totals.dueAmount,
        status: totals.status,
        created_at: nowIso,
      };
      store.invoices.unshift(invoice);

      if (totals.paidAmount > 0) {
        store.transactions.unshift({
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          invoice_id: invoice.id,
          amount: totals.paidAmount,
          method: input.paymentMethod,
          reference_no: null,
          notes: "Membership renewal",
          paid_at: nowIso,
          created_at: nowIso,
        });
      }

      return NextResponse.json({ ok: true, member, subscription: sub, invoice });
    }

    const supabase = await createServerSupabaseClient();
    const { data: member } = await supabase
      .from("gym_members")
      .select("*")
      .eq("id", input.memberId)
      .eq("clinic_id", gym.id)
      .maybeSingle();

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    if (input.action === "freeze") {
      await Promise.all([
        supabase
          .from("gym_members")
          .update({ status: "frozen" })
          .eq("id", member.id)
          .eq("clinic_id", gym.id),
        supabase
          .from("gym_subscriptions")
          .update({ status: "frozen" })
          .eq("member_id", member.id)
          .eq("clinic_id", gym.id)
          .in("status", ["ongoing", "expiring"]),
      ]);
      return NextResponse.json({ ok: true });
    }

    if (input.action === "resume") {
      const { data: settings } = await supabase
        .from("gym_settings")
        .select("expiring_soon_days")
        .eq("clinic_id", gym.id)
        .maybeSingle();
      const { data: frozenSubs } = await supabase
        .from("gym_subscriptions")
        .select("*")
        .eq("member_id", member.id)
        .eq("clinic_id", gym.id)
        .eq("status", "frozen");

      await supabase
        .from("gym_members")
        .update({ status: "active" })
        .eq("id", member.id)
        .eq("clinic_id", gym.id);

      for (const s of frozenSubs ?? []) {
        await supabase
          .from("gym_subscriptions")
          .update({
            status: computeLiveSubscriptionStatus({
              storedStatus: "ongoing",
              startDate: s.start_date,
              endDate: s.end_date,
              todayIso: today,
              expiringSoonDays: settings?.expiring_soon_days ?? 7,
            }),
          })
          .eq("id", s.id);
      }
      return NextResponse.json({ ok: true });
    }

    if (input.action === "deactivate") {
      await supabase
        .from("gym_members")
        .update({ status: "inactive" })
        .eq("id", member.id)
        .eq("clinic_id", gym.id);
      return NextResponse.json({ ok: true });
    }

    // renew
    const [{ data: plan }, { data: prevSubs }, { data: settingsRes }, { data: invNums }] =
      await Promise.all([
        supabase
          .from("gym_plans")
          .select("*")
          .eq("id", input.planId)
          .eq("clinic_id", gym.id)
          .maybeSingle(),
        supabase
          .from("gym_subscriptions")
          .select("*")
          .eq("member_id", member.id)
          .eq("clinic_id", gym.id)
          .neq("status", "renewed")
          .order("end_date", { ascending: false })
          .limit(1),
        supabase.from("gym_settings").select("*").eq("clinic_id", gym.id).maybeSingle(),
        supabase.from("gym_invoices").select("number").eq("clinic_id", gym.id),
      ]);

    if (!plan) {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }

    const prevSub = prevSubs?.[0] ?? null;
    if (prevSub) {
      await supabase
        .from("gym_subscriptions")
        .update({ status: "renewed" })
        .eq("id", prevSub.id);
    }

    const startDate = input.startDate || today;
    const endDate = computeEndDate(startDate, plan.duration_days);
    const expiringSoonDays = settingsRes?.expiring_soon_days ?? 7;

    const { data: sub, error: subErr } = await supabase
      .from("gym_subscriptions")
      .insert({
        clinic_id: gym.id,
        member_id: member.id,
        plan_id: plan.id,
        plan_name: plan.name,
        renewed_from_id: prevSub?.id ?? null,
        start_date: startDate,
        end_date: endDate,
        status: computeLiveSubscriptionStatus({
          storedStatus: "ongoing",
          startDate,
          endDate,
          todayIso: today,
          expiringSoonDays,
        }),
      })
      .select("*")
      .single();

    if (subErr || !sub) {
      return NextResponse.json(
        { error: subErr?.message ?? "Failed to renew subscription" },
        { status: 500 }
      );
    }

    await supabase
      .from("gym_members")
      .update({ status: "active" })
      .eq("id", member.id)
      .eq("clinic_id", gym.id);

    const invSeq = parseMaxSeqFromCodes((invNums ?? []).map((r) => r.number)) + 1;
    const totals = calculateInvoiceTotals({
      subtotal: Number(plan.fee_inr),
      discountAmount: input.discountAmount,
      gstPercent: Number(settingsRes?.gst_percent ?? 0),
      initialPayment: input.initialPayment,
      dueDate: startDate,
      todayIso: today,
    });

    const { data: invoice } = await supabase
      .from("gym_invoices")
      .insert({
        clinic_id: gym.id,
        member_id: member.id,
        subscription_id: sub.id,
        number: formatInvoiceNumber(
          settingsRes?.invoice_prefix ?? "INV",
          today,
          invSeq
        ),
        issue_date: today,
        due_date: startDate,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
        discount_note: input.discountNote || null,
        tax_amount: totals.taxAmount,
        total_amount: totals.totalAmount,
        paid_amount: totals.paidAmount,
        due_amount: totals.dueAmount,
        status: totals.status,
      })
      .select("*")
      .single();

    if (invoice && totals.paidAmount > 0) {
      await supabase.from("gym_invoice_transactions").insert({
        clinic_id: gym.id,
        invoice_id: invoice.id,
        amount: totals.paidAmount,
        method: input.paymentMethod,
        notes: "Membership renewal",
      });
    }

    return NextResponse.json({ ok: true, subscription: sub, invoice });
  } catch (err) {
    return handleApiError(err);
  }
}
