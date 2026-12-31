import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import {
  buildGymEnquiryWaUrl,
  computeEndDate,
  computeLiveSubscriptionStatus,
  formatInvoiceNumber,
  formatMemberCode,
  parseMaxSeqFromCodes,
} from "@/lib/gym/helpers";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import type {
  GymEnquiryRow,
  GymFollowUpRow,
  GymInvoiceRow,
  GymMemberRow,
  GymPlanRow,
  GymSubscriptionRow,
} from "@/lib/gym/types";
import {
  calculateInvoiceTotals,
  gymEnquiryCreateSchema,
  gymEnquiryPatchSchema,
} from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const statusFilter = (new URL(req.url).searchParams.get("status") ?? "all").trim();

    let enquiries: GymEnquiryRow[] = [];
    let followUps: GymFollowUpRow[] = [];
    let plans: GymPlanRow[] = [];

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      enquiries = store.enquiries;
      followUps = store.followUps;
      plans = store.plans;
    } else {
      const supabase = await createServerSupabaseClient();
      const [enqRes, fuRes, planRes] = await Promise.all([
        supabase
          .from("gym_enquiries")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("gym_follow_ups")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("due_date", { ascending: true }),
        supabase
          .from("gym_plans")
          .select("*")
          .eq("clinic_id", gym.id)
          .eq("is_active", true)
          .order("duration_days"),
      ]);
      if (enqRes.error) {
        return NextResponse.json({ error: enqRes.error.message }, { status: 500 });
      }
      enquiries = (enqRes.data ?? []) as GymEnquiryRow[];
      followUps = (fuRes.data ?? []) as GymFollowUpRow[];
      plans = (planRes.data ?? []) as GymPlanRow[];
    }

    const fuByEnq = new Map<string, GymFollowUpRow[]>();
    for (const fu of followUps) {
      const arr = fuByEnq.get(fu.enquiry_id) ?? [];
      arr.push(fu);
      fuByEnq.set(fu.enquiry_id, arr);
    }

    const planNameById = new Map(plans.map((p) => [p.id, p.name]));

    const enriched = enquiries
      .filter((e) => (statusFilter === "all" ? true : e.status === statusFilter))
      .map((e) => ({
        ...e,
        interestedPlanName: e.interested_plan_id
          ? planNameById.get(e.interested_plan_id) ?? null
          : null,
        followUps: fuByEnq.get(e.id) ?? [],
        waUrl: buildGymEnquiryWaUrl({
          phone: e.phone,
          name: e.name,
          gymName: gym.name,
        }),
      }));

    return NextResponse.json({ enquiries: enriched, plans });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymEnquiryCreateSchema.safeParse(
      await req.json().catch(() => null)
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid enquiry data" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      const enq: GymEnquiryRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        gender: input.gender,
        goal: input.goal,
        source: input.source,
        interested_plan_id: input.interested_plan_id || null,
        enquiry_date: today,
        start_by: input.start_by || null,
        status: "lead",
        converted_member_id: null,
        notes: input.notes || null,
        created_at: nowIso,
      };
      store.enquiries.unshift(enq);

      if (input.follow_up_date) {
        store.followUps.unshift({
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          enquiry_id: enq.id,
          due_date: input.follow_up_date,
          method: input.follow_up_method,
          outcome: null,
          done: false,
          done_at: null,
          created_at: nowIso,
        });
      }

      return NextResponse.json({ enquiry: enq }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: enq, error } = await supabase
      .from("gym_enquiries")
      .insert({
        clinic_id: gym.id,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        gender: input.gender,
        goal: input.goal,
        source: input.source,
        interested_plan_id: input.interested_plan_id || null,
        enquiry_date: today,
        start_by: input.start_by || null,
        status: "lead",
        notes: input.notes || null,
      })
      .select("*")
      .single();

    if (error || !enq) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create enquiry" },
        { status: 500 }
      );
    }

    if (input.follow_up_date) {
      await supabase.from("gym_follow_ups").insert({
        clinic_id: gym.id,
        enquiry_id: enq.id,
        due_date: input.follow_up_date,
        method: input.follow_up_method,
      });
    }

    return NextResponse.json({ enquiry: enq }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymEnquiryPatchSchema.safeParse(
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
      if (input.action === "status") {
        const enq = store.enquiries.find(
          (e) => e.id === input.enquiryId && e.clinic_id === gym.id
        );
        if (!enq) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
        enq.status = input.status;
        return NextResponse.json({ ok: true, enquiry: enq });
      }
      if (input.action === "add_follow_up") {
        const enq = store.enquiries.find(
          (e) => e.id === input.enquiryId && e.clinic_id === gym.id
        );
        if (!enq) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
        const fu: GymFollowUpRow = {
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          enquiry_id: enq.id,
          due_date: input.due_date,
          method: input.method,
          outcome: input.outcome || null,
          done: false,
          done_at: null,
          created_at: nowIso,
        };
        store.followUps.unshift(fu);
        return NextResponse.json({ ok: true, followUp: fu });
      }
      if (input.action === "complete_follow_up") {
        const fu = store.followUps.find(
          (f) => f.id === input.followUpId && f.clinic_id === gym.id
        );
        if (!fu) return NextResponse.json({ error: "Follow-up not found" }, { status: 404 });
        fu.done = true;
        fu.done_at = nowIso;
        if (input.outcome) fu.outcome = input.outcome;
        return NextResponse.json({ ok: true, followUp: fu });
      }

      // convert
      const enq = store.enquiries.find(
        (e) => e.id === input.enquiryId && e.clinic_id === gym.id
      );
      if (!enq) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
      const plan = store.plans.find((p) => p.id === input.planId);
      if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

      const existing = store.members.find(
        (m) => m.clinic_id === gym.id && m.phone === enq.phone
      );
      let member: GymMemberRow;
      if (existing) {
        member = existing;
        member.status = "active";
      } else {
        store.memberSeq += 1;
        member = {
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          patient_id: null,
          member_code: formatMemberCode(store.memberSeq),
          name: enq.name,
          phone: enq.phone,
          email: enq.email,
          emergency_contact: null,
          health_issue: null,
          gender: enq.gender,
          dob: null,
          address: null,
          city: gym.city,
          goal: enq.goal,
          source: enq.source,
          status: "active",
          photo_url: null,
          joined_on: today,
          created_at: nowIso,
        };
        store.members.unshift(member);
      }

      const startDate = input.startDate || today;
      const endDate = computeEndDate(startDate, plan.duration_days);
      const sub: GymSubscriptionRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        member_id: member.id,
        plan_id: plan.id,
        plan_name: plan.name,
        renewed_from_id: null,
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
      store.subscriptions.unshift(sub);

      const subtotal = Number(plan.fee_inr) + Number(plan.admission_fee_inr || 0);
      const totals = calculateInvoiceTotals({
        subtotal,
        discountAmount: input.discountAmount,
        gstPercent: Number(store.settings.gst_percent || 0),
        initialPayment: input.initialPayment,
        dueDate: startDate,
        todayIso: today,
      });

      store.invoiceSeq += 1;
      const inv: GymInvoiceRow = {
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
        discount_note: null,
        tax_amount: totals.taxAmount,
        total_amount: totals.totalAmount,
        paid_amount: totals.paidAmount,
        due_amount: totals.dueAmount,
        status: totals.status,
        created_at: nowIso,
      };
      store.invoices.unshift(inv);

      if (totals.paidAmount > 0) {
        store.transactions.unshift({
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          invoice_id: inv.id,
          amount: totals.paidAmount,
          method: input.paymentMethod,
          reference_no: null,
          notes: "Converted from enquiry",
          paid_at: nowIso,
          created_at: nowIso,
        });
      }

      enq.status = "converted";
      enq.converted_member_id = member.id;
      for (const f of store.followUps) {
        if (f.enquiry_id === enq.id && !f.done) {
          f.done = true;
          f.done_at = nowIso;
          f.outcome = "Converted to member";
        }
      }

      return NextResponse.json({ ok: true, member, subscription: sub, invoice: inv });
    }

    const supabase = await createServerSupabaseClient();
    if (input.action === "status") {
      const { error } = await supabase
        .from("gym_enquiries")
        .update({ status: input.status })
        .eq("id", input.enquiryId)
        .eq("clinic_id", gym.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    if (input.action === "add_follow_up") {
      const { data, error } = await supabase
        .from("gym_follow_ups")
        .insert({
          clinic_id: gym.id,
          enquiry_id: input.enquiryId,
          due_date: input.due_date,
          method: input.method,
          outcome: input.outcome || null,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, followUp: data });
    }

    if (input.action === "complete_follow_up") {
      const { error } = await supabase
        .from("gym_follow_ups")
        .update({
          done: true,
          done_at: nowIso,
          ...(input.outcome ? { outcome: input.outcome } : {}),
        })
        .eq("id", input.followUpId)
        .eq("clinic_id", gym.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    // convert
    const [{ data: enq }, { data: plan }, { data: settings }, { data: codes }, { data: invNums }] =
      await Promise.all([
        supabase
          .from("gym_enquiries")
          .select("*")
          .eq("id", input.enquiryId)
          .eq("clinic_id", gym.id)
          .maybeSingle(),
        supabase
          .from("gym_plans")
          .select("*")
          .eq("id", input.planId)
          .eq("clinic_id", gym.id)
          .maybeSingle(),
        supabase.from("gym_settings").select("*").eq("clinic_id", gym.id).maybeSingle(),
        supabase.from("gym_members").select("member_code").eq("clinic_id", gym.id),
        supabase.from("gym_invoices").select("number").eq("clinic_id", gym.id),
      ]);

    if (!enq) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

    let { data: member } = await supabase
      .from("gym_members")
      .select("*")
      .eq("clinic_id", gym.id)
      .eq("phone", enq.phone)
      .maybeSingle();

    if (!member) {
      const nextCode =
        parseMaxSeqFromCodes((codes ?? []).map((r) => r.member_code)) + 1;
      const { data: created, error: memErr } = await supabase
        .from("gym_members")
        .insert({
          clinic_id: gym.id,
          member_code: formatMemberCode(nextCode),
          name: enq.name,
          phone: enq.phone,
          email: enq.email,
          gender: enq.gender,
          city: gym.city,
          goal: enq.goal,
          source: enq.source,
          status: "active",
          joined_on: today,
        })
        .select("*")
        .single();
      if (memErr || !created) {
        return NextResponse.json(
          { error: memErr?.message ?? "Failed to create member" },
          { status: 500 }
        );
      }
      member = created;
    }

    const startDate = input.startDate || today;
    const endDate = computeEndDate(startDate, plan.duration_days);
    const { data: sub } = await supabase
      .from("gym_subscriptions")
      .insert({
        clinic_id: gym.id,
        member_id: member.id,
        plan_id: plan.id,
        plan_name: plan.name,
        start_date: startDate,
        end_date: endDate,
        status: computeLiveSubscriptionStatus({
          storedStatus: "ongoing",
          startDate,
          endDate,
          todayIso: today,
          expiringSoonDays: settings?.expiring_soon_days ?? 7,
        }),
      })
      .select("*")
      .single();

    const subtotal = Number(plan.fee_inr) + Number(plan.admission_fee_inr || 0);
    const totals = calculateInvoiceTotals({
      subtotal,
      discountAmount: input.discountAmount,
      gstPercent: Number(settings?.gst_percent ?? 0),
      initialPayment: input.initialPayment,
      dueDate: startDate,
      todayIso: today,
    });
    const invSeq = parseMaxSeqFromCodes((invNums ?? []).map((r) => r.number)) + 1;

    const { data: invoice } = await supabase
      .from("gym_invoices")
      .insert({
        clinic_id: gym.id,
        member_id: member.id,
        subscription_id: sub?.id ?? null,
        number: formatInvoiceNumber(
          settings?.invoice_prefix ?? "INV",
          today,
          invSeq
        ),
        issue_date: today,
        due_date: startDate,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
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
        notes: "Converted from enquiry",
      });
    }

    await Promise.all([
      supabase
        .from("gym_enquiries")
        .update({ status: "converted", converted_member_id: member.id })
        .eq("id", enq.id)
        .eq("clinic_id", gym.id),
      supabase
        .from("gym_follow_ups")
        .update({ done: true, done_at: nowIso, outcome: "Converted to member" })
        .eq("enquiry_id", enq.id)
        .eq("clinic_id", gym.id)
        .eq("done", false),
    ]);

    return NextResponse.json({ ok: true, member, subscription: sub, invoice });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid enquiry id" }, { status: 400 });
    }

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      store.enquiries = store.enquiries.filter(
        (e) => !(e.id === id && e.clinic_id === gym.id)
      );
      store.followUps = store.followUps.filter((f) => f.enquiry_id !== id);
      return NextResponse.json({ ok: true });
    }

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("gym_enquiries")
      .delete()
      .eq("id", id)
      .eq("clinic_id", gym.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
