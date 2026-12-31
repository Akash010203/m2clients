import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import {
  buildGymDueWaUrl,
  formatInvoiceNumber,
  formatMemberCode,
  parseMaxSeqFromCodes,
} from "@/lib/gym/helpers";
import { getGymPreviewStore } from "@/lib/gym/preview-store";
import type {
  GymInvoiceRow,
  GymMemberRow,
  GymTransactionRow,
} from "@/lib/gym/types";
import {
  calculateInvoiceTotals,
  gymCancelInvoiceSchema,
  gymManualInvoiceSchema,
  gymRecordPaymentSchema,
} from "@/lib/gym/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

const patchSchema = z.discriminatedUnion("action", [
  gymRecordPaymentSchema,
  gymCancelInvoiceSchema,
]);

export async function GET(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const statusFilter = (new URL(req.url).searchParams.get("status") ?? "all").trim();

    let invoices: GymInvoiceRow[] = [];
    let transactions: GymTransactionRow[] = [];
    let members: GymMemberRow[] = [];

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      invoices = store.invoices;
      transactions = store.transactions;
      members = store.members;
    } else {
      const supabase = await createServerSupabaseClient();
      const [invRes, txRes, memRes] = await Promise.all([
        supabase
          .from("gym_invoices")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("gym_invoice_transactions")
          .select("*")
          .eq("clinic_id", gym.id)
          .order("paid_at", { ascending: false }),
        supabase
          .from("gym_members")
          .select("id, name, phone, member_code")
          .eq("clinic_id", gym.id),
      ]);
      if (invRes.error) {
        return NextResponse.json({ error: invRes.error.message }, { status: 500 });
      }
      invoices = (invRes.data ?? []) as GymInvoiceRow[];
      transactions = (txRes.data ?? []) as GymTransactionRow[];
      members = (memRes.data ?? []) as GymMemberRow[];
    }

    const memberById = new Map(members.map((m) => [m.id, m]));
    const txByInv = new Map<string, GymTransactionRow[]>();
    for (const tx of transactions) {
      const list = txByInv.get(tx.invoice_id) ?? [];
      list.push(tx);
      txByInv.set(tx.invoice_id, list);
    }

    const enriched = invoices
      .map((inv) => {
        const m = memberById.get(inv.member_id);
        const dueAmount = Number(inv.due_amount) || 0;
        return {
          ...inv,
          subtotal: Number(inv.subtotal) || 0,
          discount_amount: Number(inv.discount_amount) || 0,
          tax_amount: Number(inv.tax_amount) || 0,
          total_amount: Number(inv.total_amount) || 0,
          paid_amount: Number(inv.paid_amount) || 0,
          due_amount: dueAmount,
          memberName: m?.name ?? "Member",
          memberCode: m?.member_code ?? "",
          phone: m?.phone ?? "",
          transactions: txByInv.get(inv.id) ?? [],
          waUrl:
            m && dueAmount > 0
              ? buildGymDueWaUrl({
                  phone: m.phone,
                  memberName: m.name,
                  gymName: gym.name,
                  invoiceNumber: inv.number,
                  dueAmount,
                })
              : null,
        };
      })
      .filter((inv) => (statusFilter === "all" ? true : inv.status === statusFilter));

    const summary = {
      totalBilled: invoices
        .filter((i) => i.status !== "cancelled")
        .reduce((s, i) => s + (Number(i.total_amount) || 0), 0),
      totalCollected: invoices
        .filter((i) => i.status !== "cancelled")
        .reduce((s, i) => s + (Number(i.paid_amount) || 0), 0),
      totalPending: invoices
        .filter((i) => i.status !== "cancelled" && i.status !== "refund")
        .reduce((s, i) => s + (Number(i.due_amount) || 0), 0),
      overdueCount: invoices.filter((i) => i.status === "overdue").length,
    };

    return NextResponse.json({
      gymName: gym.name,
      summary,
      invoices: enriched,
      members: members.map((m) => ({
        id: m.id,
        name: m.name,
        member_code: m.member_code,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = gymManualInvoiceSchema.safeParse(
      await req.json().catch(() => null)
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invoice data" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      let member: GymMemberRow | undefined;

      if (input.memberId) {
        member = store.members.find(
          (m) => m.id === input.memberId && m.clinic_id === gym.id
        );
        if (!member) {
          return NextResponse.json({ error: "Member not found" }, { status: 404 });
        }
      } else if (input.customer_name && input.customer_phone) {
        member = store.members.find(
          (m) => m.clinic_id === gym.id && m.phone === input.customer_phone
        );
        if (!member) {
          store.memberSeq += 1;
          member = {
            id: crypto.randomUUID(),
            clinic_id: gym.id,
            patient_id: null,
            member_code: formatMemberCode(store.memberSeq),
            name: input.customer_name,
            phone: input.customer_phone,
            email: null,
            emergency_contact: null,
            health_issue: null,
            gender: null,
            dob: null,
            address: null,
            city: gym.city,
            goal: "walk_in_bill",
            source: "manual_invoice",
            status: "active",
            photo_url: null,
            joined_on: today,
            created_at: nowIso,
          };
          store.members.unshift(member);
        }
      }

      if (!member) {
        return NextResponse.json(
          { error: "Select an existing member or enter Name & Phone" },
          { status: 400 }
        );
      }

      const totals = calculateInvoiceTotals({
        subtotal: input.subtotal,
        discountAmount: input.discount_amount,
        gstPercent: Number(store.settings.gst_percent || 0),
        initialPayment: input.initial_payment,
        dueDate: input.due_date || today,
        todayIso: today,
      });

      store.invoiceSeq += 1;
      const inv: GymInvoiceRow = {
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        member_id: member.id,
        subscription_id: null,
        number: formatInvoiceNumber(
          store.settings.invoice_prefix,
          today,
          store.invoiceSeq
        ),
        issue_date: today,
        due_date: input.due_date || today,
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
      store.invoices.unshift(inv);

      if (totals.paidAmount > 0) {
        store.transactions.unshift({
          id: crypto.randomUUID(),
          clinic_id: gym.id,
          invoice_id: inv.id,
          amount: totals.paidAmount,
          method: input.payment_method,
          reference_no: null,
          notes: "Payment at invoice creation",
          paid_at: nowIso,
          created_at: nowIso,
        });
      }

      return NextResponse.json({ invoice: inv }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    let resolvedMemberId = input.memberId ?? null;

    if (!resolvedMemberId && input.customer_name && input.customer_phone) {
      const { data: existingByPhone } = await supabase
        .from("gym_members")
        .select("id")
        .eq("clinic_id", gym.id)
        .eq("phone", input.customer_phone)
        .maybeSingle();

      if (existingByPhone?.id) {
        resolvedMemberId = existingByPhone.id;
      } else {
        const { data: codeRows } = await supabase
          .from("gym_members")
          .select("member_code")
          .eq("clinic_id", gym.id);
        const nextMemberSeq =
          parseMaxSeqFromCodes((codeRows ?? []).map((r) => r.member_code)) + 1;
        const { data: createdMember, error: createMemErr } = await supabase
          .from("gym_members")
          .insert({
            clinic_id: gym.id,
            member_code: formatMemberCode(nextMemberSeq),
            name: input.customer_name,
            phone: input.customer_phone,
            city: gym.city,
            goal: "walk_in_bill",
            source: "manual_invoice",
            status: "active",
            joined_on: today,
          })
          .select("id")
          .single();
        if (createMemErr || !createdMember?.id) {
          return NextResponse.json(
            { error: createMemErr?.message ?? "Failed to create customer record" },
            { status: 500 }
          );
        }
        resolvedMemberId = createdMember.id;
      }
    }

    if (!resolvedMemberId) {
      return NextResponse.json(
        { error: "Select an existing member or enter Name & Phone" },
        { status: 400 }
      );
    }

    const [{ data: settings }, { data: invNums }] = await Promise.all([
      supabase.from("gym_settings").select("*").eq("clinic_id", gym.id).maybeSingle(),
      supabase.from("gym_invoices").select("number").eq("clinic_id", gym.id),
    ]);

    const seq = parseMaxSeqFromCodes((invNums ?? []).map((r) => r.number)) + 1;
    const totals = calculateInvoiceTotals({
      subtotal: input.subtotal,
      discountAmount: input.discount_amount,
      gstPercent: Number(settings?.gst_percent ?? 0),
      initialPayment: input.initial_payment,
      dueDate: input.due_date || today,
      todayIso: today,
    });

    const { data: inv, error } = await supabase
      .from("gym_invoices")
      .insert({
        clinic_id: gym.id,
        member_id: resolvedMemberId,
        number: formatInvoiceNumber(settings?.invoice_prefix ?? "INV", today, seq),
        issue_date: today,
        due_date: input.due_date || today,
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

    if (error || !inv) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create invoice" },
        { status: 500 }
      );
    }

    if (totals.paidAmount > 0) {
      await supabase.from("gym_invoice_transactions").insert({
        clinic_id: gym.id,
        invoice_id: inv.id,
        amount: totals.paidAmount,
        method: input.payment_method,
        notes: "Payment at invoice creation",
      });
    }

    return NextResponse.json({ invoice: inv }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { gym } = await requireGymContext();
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment request" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const nowIso = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getGymPreviewStore();
      const inv = store.invoices.find(
        (i) => i.id === input.invoiceId && i.clinic_id === gym.id
      );
      if (!inv) {
        return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
      }

      if (input.action === "cancel") {
        inv.status = "cancelled";
        inv.due_amount = 0;
        return NextResponse.json({ ok: true, invoice: inv });
      }

      if (inv.status === "cancelled") {
        return NextResponse.json(
          { error: "Cannot pay a cancelled invoice" },
          { status: 409 }
        );
      }

      const applied = Math.min(Number(inv.due_amount), input.amount);
      if (applied <= 0) {
        return NextResponse.json(
          { error: "Invoice is already paid in full" },
          { status: 409 }
        );
      }

      inv.paid_amount = Math.round((Number(inv.paid_amount) + applied) * 100) / 100;
      inv.due_amount = Math.round(Math.max(0, Number(inv.total_amount) - inv.paid_amount) * 100) / 100;
      inv.status = inv.due_amount <= 0 ? "paid" : "partial";

      store.transactions.unshift({
        id: crypto.randomUUID(),
        clinic_id: gym.id,
        invoice_id: inv.id,
        amount: applied,
        method: input.method,
        reference_no: input.reference_no || null,
        notes: input.notes || null,
        paid_at: nowIso,
        created_at: nowIso,
      });

      return NextResponse.json({ ok: true, invoice: inv });
    }

    const supabase = await createServerSupabaseClient();
    const { data: inv } = await supabase
      .from("gym_invoices")
      .select("*")
      .eq("id", input.invoiceId)
      .eq("clinic_id", gym.id)
      .maybeSingle();

    if (!inv) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (input.action === "cancel") {
      await supabase
        .from("gym_invoices")
        .update({ status: "cancelled", due_amount: 0 })
        .eq("id", inv.id)
        .eq("clinic_id", gym.id);
      return NextResponse.json({ ok: true });
    }

    if (inv.status === "cancelled") {
      return NextResponse.json(
        { error: "Cannot pay a cancelled invoice" },
        { status: 409 }
      );
    }

    const currentDue = Number(inv.due_amount) || 0;
    const applied = Math.min(currentDue, input.amount);
    if (applied <= 0) {
      return NextResponse.json(
        { error: "Invoice is already paid in full" },
        { status: 409 }
      );
    }

    const newPaid = Math.round(((Number(inv.paid_amount) || 0) + applied) * 100) / 100;
    const newDue = Math.round(Math.max(0, (Number(inv.total_amount) || 0) - newPaid) * 100) / 100;
    const newStatus = newDue <= 0 ? "paid" : "partial";

    const [txRes, updRes] = await Promise.all([
      supabase.from("gym_invoice_transactions").insert({
        clinic_id: gym.id,
        invoice_id: inv.id,
        amount: applied,
        method: input.method,
        reference_no: input.reference_no || null,
        notes: input.notes || null,
      }),
      supabase
        .from("gym_invoices")
        .update({ paid_amount: newPaid, due_amount: newDue, status: newStatus })
        .eq("id", inv.id)
        .eq("clinic_id", gym.id)
        .select("*")
        .single(),
    ]);

    if (txRes.error || updRes.error) {
      return NextResponse.json(
        { error: txRes.error?.message || updRes.error?.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, invoice: updRes.data });
  } catch (err) {
    return handleApiError(err);
  }
}
