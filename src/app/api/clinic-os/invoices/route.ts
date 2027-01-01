import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import { getClinicOsPreviewStore } from "@/lib/clinic-os/preview-store";
import type {
  DcInsuranceClaimRow,
  DcInvoiceRow,
  DcPatientRow,
  DcPaymentRow,
} from "@/lib/clinic-os/types";
import {
  calculateSplitInvoiceTotals,
  dcInvoiceCreateSchema,
  dcInvoicePatchSchema,
  formatClinicCode,
  formatClinicInr,
  formatClinicWaUrl,
  parseClinicMaxSeq,
} from "@/lib/clinic-os/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayIstIso } from "@/lib/templates/presets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);

    let invoices: DcInvoiceRow[] = [];
    let payments: DcPaymentRow[] = [];
    let claims: DcInsuranceClaimRow[] = [];
    let patients: DcPatientRow[] = [];

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      invoices = store.invoices;
      payments = store.payments;
      claims = store.claims;
      patients = store.patients;
    } else {
      const supabase = await createServerSupabaseClient();
      const [iRes, pyRes, clRes, paRes] = await Promise.all([
        supabase
          .from("dc_invoices")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("dc_payments")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("paid_at", { ascending: false }),
        supabase
          .from("dc_insurance_claims")
          .select("*")
          .eq("clinic_id", clinic.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("dc_patients")
          .select("id, name, phone, patient_code, pet_name, insurance_company, insurance_policy_no")
          .eq("clinic_id", clinic.id),
      ]);
      if (iRes.error) return NextResponse.json({ error: iRes.error.message }, { status: 500 });
      invoices = (iRes.data ?? []) as DcInvoiceRow[];
      payments = (pyRes.data ?? []) as DcPaymentRow[];
      claims = (clRes.data ?? []) as DcInsuranceClaimRow[];
      patients = (paRes.data ?? []) as DcPatientRow[];
    }

    const patById = new Map(patients.map((p) => [p.id, p]));
    const payByInv = new Map<string, DcPaymentRow[]>();
    for (const p of payments) {
      const arr = payByInv.get(p.invoice_id) ?? [];
      arr.push(p);
      payByInv.set(p.invoice_id, arr);
    }

    const enrichedInvoices = invoices.map((inv) => {
      const pat = patById.get(inv.patient_id);
      const due = Number(inv.due_amount) || 0;
      return {
        ...inv,
        subtotal: Number(inv.subtotal) || 0,
        discount: Number(inv.discount) || 0,
        penalty: Number(inv.penalty) || 0,
        total_amount: Number(inv.total_amount) || 0,
        patient_charge: Number(inv.patient_charge) || 0,
        insurance_charge: Number(inv.insurance_charge) || 0,
        paid_amount: Number(inv.paid_amount) || 0,
        due_amount: due,
        patientName: pat?.name ?? "Patient",
        patientCode: pat?.patient_code ?? "",
        petName: pat?.pet_name ?? null,
        phone: pat?.phone ?? "",
        payments: payByInv.get(inv.id) ?? [],
        waUrl:
          pat && due > 0
            ? formatClinicWaUrl(
                pat.phone,
                `Hi ${pat.name}, balance of ${formatClinicInr(due)} is pending for invoice ${inv.number} at ${clinic.name}. You can clear it via UPI or at reception. Thank you!`
              )
            : null,
      };
    });

    const enrichedClaims = claims.map((c) => {
      const pat = patById.get(c.patient_id);
      const inv = invoices.find((i) => i.id === c.invoice_id);
      return {
        ...c,
        coverage_amount: Number(c.coverage_amount) || 0,
        patientName: pat?.name ?? "Patient",
        invoiceNumber: inv?.number ?? "",
      };
    });

    return NextResponse.json({
      specialty: clinic.specialty,
      summary: {
        totalBilled: invoices
          .filter((i) => i.status !== "cancelled")
          .reduce((s, i) => s + (Number(i.total_amount) || 0), 0),
        totalCollected: invoices
          .filter((i) => i.status !== "cancelled")
          .reduce((s, i) => s + (Number(i.paid_amount) || 0), 0),
        totalPending: invoices
          .filter((i) => i.status !== "cancelled")
          .reduce((s, i) => s + (Number(i.due_amount) || 0), 0),
        insuranceBilled: invoices
          .filter((i) => i.status !== "cancelled")
          .reduce((s, i) => s + (Number(i.insurance_charge) || 0), 0),
      },
      invoices: enrichedInvoices,
      claims: enrichedClaims,
      patients: patients.map((p) => ({
        id: p.id,
        name: p.name,
        patient_code: p.patient_code,
        pet_name: p.pet_name,
        insurance_company: p.insurance_company,
        insurance_policy_no: p.insurance_policy_no,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcInvoiceCreateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invoice data" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const today = todayIstIso();
    const year = today.slice(0, 4);
    const prefix = clinic.specialty === "vet" ? "VET" : "DEN";
    const now = new Date().toISOString();

    const totals = calculateSplitInvoiceTotals({
      subtotal: input.subtotal,
      discount: input.discount,
      penalty: input.penalty,
      insuranceCharge: input.insurance_charge,
      initialPayment: input.initial_payment,
    });

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      let patient: DcPatientRow | undefined;
      if (input.patient_id) {
        patient = store.patients.find((p) => p.id === input.patient_id);
        if (!patient) return NextResponse.json({ error: "Patient not found" }, { status: 404 });
      } else if (input.customer_name && input.customer_phone) {
        patient = store.patients.find((p) => p.phone === input.customer_phone);
        if (!patient) {
          store.patientSeq += 1;
          patient = {
            id: crypto.randomUUID(),
            clinic_id: clinic.id,
            patient_code: formatClinicCode(prefix, store.patientSeq),
            name: input.customer_name,
            phone: input.customer_phone,
            email: null,
            gender: null,
            dob: null,
            address: null,
            allergies: null,
            medical_history: null,
            insurance_company: input.insurance_company || null,
            insurance_policy_no: input.insurance_plan_no || null,
            rep_name: null,
            rep_phone: null,
            rep_relation: null,
            pet_name: null,
            pet_species: null,
            pet_breed: null,
            pet_weight_kg: null,
            created_at: now,
          };
          store.patients.unshift(patient);
        }
      }
      if (!patient) {
        return NextResponse.json({ error: "Patient details required" }, { status: 400 });
      }

      store.invoiceSeq += 1;
      const inv: DcInvoiceRow = {
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        patient_id: patient.id,
        appointment_id: input.appointment_id || null,
        number: `${prefix}-${year}-${String(store.invoiceSeq).padStart(4, "0")}`,
        issue_date: today,
        item_summary: input.item_summary,
        subtotal: totals.subtotal,
        discount: totals.discount,
        penalty: totals.penalty,
        total_amount: totals.totalAmount,
        patient_charge: totals.patientCharge,
        insurance_charge: totals.insuranceCharge,
        paid_amount: totals.paidAmount,
        due_amount: totals.dueAmount,
        status: totals.status,
        created_at: now,
      };
      store.invoices.unshift(inv);

      if (totals.paidAmount > 0) {
        store.payments.unshift({
          id: crypto.randomUUID(),
          clinic_id: clinic.id,
          invoice_id: inv.id,
          amount: totals.paidAmount,
          method: input.payment_method,
          reference_no: input.reference_no || null,
          notes: "Initial payment",
          paid_at: now,
          created_at: now,
        });
      }

      if (totals.insuranceCharge > 0) {
        store.claims.unshift({
          id: crypto.randomUUID(),
          clinic_id: clinic.id,
          invoice_id: inv.id,
          patient_id: patient.id,
          insurance_company:
            input.insurance_company || patient.insurance_company || "Insurance Provider",
          plan_number:
            input.insurance_plan_no || patient.insurance_policy_no || "PENDING",
          coverage_amount: totals.insuranceCharge,
          status: "submitted",
          notes: `Auto-linked to ${inv.number}`,
          created_at: now,
        });
      }

      return NextResponse.json({ invoice: inv }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    let resolvedPatientId = input.patient_id ?? null;

    if (!resolvedPatientId && input.customer_name && input.customer_phone) {
      const { data: existing } = await supabase
        .from("dc_patients")
        .select("id")
        .eq("clinic_id", clinic.id)
        .eq("phone", input.customer_phone)
        .maybeSingle();
      if (existing?.id) {
        resolvedPatientId = existing.id;
      } else {
        const { data: codes } = await supabase
          .from("dc_patients")
          .select("patient_code")
          .eq("clinic_id", clinic.id);
        const nextPSeq = parseClinicMaxSeq((codes ?? []).map((c) => c.patient_code)) + 1;
        const { data: created, error: createErr } = await supabase
          .from("dc_patients")
          .insert({
            clinic_id: clinic.id,
            patient_code: formatClinicCode(prefix, nextPSeq),
            name: input.customer_name,
            phone: input.customer_phone,
            insurance_company: input.insurance_company || null,
            insurance_policy_no: input.insurance_plan_no || null,
          })
          .select("id")
          .single();
        if (createErr || !created) {
          return NextResponse.json(
            { error: createErr?.message ?? "Failed to create patient" },
            { status: 500 }
          );
        }
        resolvedPatientId = created.id;
      }
    }

    if (!resolvedPatientId) {
      return NextResponse.json({ error: "Patient details required" }, { status: 400 });
    }

    const { data: invNums } = await supabase
      .from("dc_invoices")
      .select("number")
      .eq("clinic_id", clinic.id);
    const invSeq = parseClinicMaxSeq((invNums ?? []).map((r) => r.number)) + 1;

    const { data: inv, error } = await supabase
      .from("dc_invoices")
      .insert({
        clinic_id: clinic.id,
        patient_id: resolvedPatientId,
        appointment_id: input.appointment_id || null,
        number: `${prefix}-${year}-${String(invSeq).padStart(4, "0")}`,
        issue_date: today,
        item_summary: input.item_summary,
        subtotal: totals.subtotal,
        discount: totals.discount,
        penalty: totals.penalty,
        total_amount: totals.totalAmount,
        patient_charge: totals.patientCharge,
        insurance_charge: totals.insuranceCharge,
        paid_amount: totals.paidAmount,
        due_amount: totals.dueAmount,
        status: totals.status,
      })
      .select("*")
      .single();

    if (error || !inv) {
      return NextResponse.json({ error: error?.message ?? "Failed to create invoice" }, { status: 500 });
    }

    if (totals.paidAmount > 0) {
      await supabase.from("dc_payments").insert({
        clinic_id: clinic.id,
        invoice_id: inv.id,
        amount: totals.paidAmount,
        method: input.payment_method,
        reference_no: input.reference_no || null,
        notes: "Initial payment",
      });
    }

    if (totals.insuranceCharge > 0) {
      await supabase.from("dc_insurance_claims").insert({
        clinic_id: clinic.id,
        invoice_id: inv.id,
        patient_id: resolvedPatientId,
        insurance_company: input.insurance_company || "Insurance Provider",
        plan_number: input.insurance_plan_no || "PENDING",
        coverage_amount: totals.insuranceCharge,
        status: "submitted",
        notes: `Auto-linked to ${inv.number}`,
      });
    }

    return NextResponse.json({ invoice: inv }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const niche = new URL(req.url).searchParams.get("niche");
    const { clinic } = await requireClinicOsContext(niche);
    const parsed = dcInvoicePatchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid action" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getClinicOsPreviewStore(clinic.specialty);
      if (input.action === "claim_status") {
        const claim = store.claims.find((c) => c.id === input.claimId);
        if (!claim) return NextResponse.json({ error: "Claim not found" }, { status: 404 });
        claim.status = input.status;
        return NextResponse.json({ ok: true, claim });
      }
      const inv = store.invoices.find((i) => i.id === input.invoiceId);
      if (!inv) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
      if (input.action === "cancel") {
        inv.status = "cancelled";
        inv.due_amount = 0;
        return NextResponse.json({ ok: true, invoice: inv });
      }
      const applied = Math.min(Number(inv.due_amount), input.amount);
      if (applied <= 0) return NextResponse.json({ error: "Already paid" }, { status: 409 });
      inv.paid_amount = Math.round((Number(inv.paid_amount) + applied) * 100) / 100;
      inv.due_amount = Math.round(Math.max(0, Number(inv.total_amount) - inv.paid_amount) * 100) / 100;
      inv.status = inv.due_amount <= 0 ? "paid" : "partial";
      store.payments.unshift({
        id: crypto.randomUUID(),
        clinic_id: clinic.id,
        invoice_id: inv.id,
        amount: applied,
        method: input.method,
        reference_no: input.reference_no || null,
        notes: input.notes || null,
        paid_at: now,
        created_at: now,
      });
      return NextResponse.json({ ok: true, invoice: inv });
    }

    const supabase = await createServerSupabaseClient();
    if (input.action === "claim_status") {
      const { error } = await supabase
        .from("dc_insurance_claims")
        .update({ status: input.status })
        .eq("id", input.claimId)
        .eq("clinic_id", clinic.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    const { data: inv } = await supabase
      .from("dc_invoices")
      .select("*")
      .eq("id", input.invoiceId)
      .eq("clinic_id", clinic.id)
      .maybeSingle();
    if (!inv) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

    if (input.action === "cancel") {
      await supabase
        .from("dc_invoices")
        .update({ status: "cancelled", due_amount: 0 })
        .eq("id", inv.id)
        .eq("clinic_id", clinic.id);
      return NextResponse.json({ ok: true });
    }

    const applied = Math.min(Number(inv.due_amount) || 0, input.amount);
    if (applied <= 0) return NextResponse.json({ error: "Already paid" }, { status: 409 });
    const newPaid = Math.round(((Number(inv.paid_amount) || 0) + applied) * 100) / 100;
    const newDue = Math.round(Math.max(0, (Number(inv.total_amount) || 0) - newPaid) * 100) / 100;
    const newStatus = newDue <= 0 ? "paid" : "partial";

    await Promise.all([
      supabase.from("dc_payments").insert({
        clinic_id: clinic.id,
        invoice_id: inv.id,
        amount: applied,
        method: input.method,
        reference_no: input.reference_no || null,
        notes: input.notes || null,
      }),
      supabase
        .from("dc_invoices")
        .update({ paid_amount: newPaid, due_amount: newDue, status: newStatus })
        .eq("id", inv.id)
        .eq("clinic_id", clinic.id),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
