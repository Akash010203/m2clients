import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { addDaysIso, todayIstIso } from "@/lib/templates/presets";
import type { Specialty } from "@/lib/types";

export const dynamic = "force-dynamic";

const sampleSchema = z.object({
  specialty: z.enum(["dental", "vet", "physio", "gym", "salon", "cafe"]),
});

interface SampleBlueprint {
  name: string;
  doctorName: string;
  city: string;
  timings: string;
  address: string;
  managementEnabled: boolean;
  cashierEnabled: boolean;
  slugPrefix?: string;
}

const BLUEPRINTS: Record<Specialty, SampleBlueprint> = {
  dental: {
    name: "SmileCare Dental Bhopal",
    doctorName: "Dr. Ananya Sharma",
    city: "Bhopal",
    timings: "Mon–Sat 10:00 AM – 8:00 PM",
    address: "MP Nagar Zone 2, Bhopal",
    managementEnabled: true,
    cashierEnabled: false,
  },
  vet: {
    name: "Paws & Care Vet Clinic",
    doctorName: "Dr. Vikram Joshi",
    city: "Bhopal",
    timings: "Mon–Sun 9:30 AM – 7:30 PM",
    address: "Arera Colony, E-4, Bhopal",
    managementEnabled: true,
    cashierEnabled: false,
  },
  physio: {
    name: "FlexFit Physio Center",
    doctorName: "Dr. Meera Kulkarni",
    city: "Indore",
    timings: "Mon–Sat 9:00 AM – 7:00 PM",
    address: "Vijay Nagar, Indore",
    managementEnabled: false,
    cashierEnabled: false,
  },
  gym: {
    name: "IronPeak Fitness Bhopal",
    doctorName: "Coach Siddharth Verma",
    city: "Bhopal",
    timings: "Mon–Sat 6:00 AM – 10:00 PM",
    address: "Kolar Road, Bhopal",
    managementEnabled: true,
    cashierEnabled: false,
  },
  salon: {
    name: "Studio Glow Salon",
    doctorName: "Riya Malhotra",
    city: "Bhopal",
    timings: "Tue–Sun 11:00 AM – 9:00 PM",
    address: "10 No. Market, Bhopal",
    managementEnabled: false,
    cashierEnabled: false,
  },
  cafe: {
    name: "Brew House Cafe Bhopal",
    doctorName: "Kabir Malhotra",
    city: "Bhopal",
    timings: "Daily 11:00 AM – 11:30 PM",
    address: "DB City Road, Bhopal",
    managementEnabled: true,
    cashierEnabled: true,
    slugPrefix: "brew-house-sample",
  },
};

export async function POST(req: Request) {
  try {
    await requireSuperAdmin();
    const body = await req.json().catch(() => null);
    const parsed = sampleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid specialty", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { specialty } = parsed.data;
    const bp = BLUEPRINTS[specialty];
    const shortId = crypto.randomBytes(3).toString("hex");
    const today = todayIstIso();
    const admin = getSupabaseAdmin();

    const clerkOrgId = `sample_${specialty}_${shortId}`;
    const slug = bp.slugPrefix ? `${bp.slugPrefix}-${shortId}` : null;

    // 1. Create the sample business row in `clinics`
    const { data: clinic, error: clinicErr } = await admin
      .from("clinics")
      .insert({
        clerk_org_id: clerkOrgId,
        name: `${bp.name} (Sample)`,
        specialty,
        city: bp.city,
        slug,
        doctor_name: bp.doctorName,
        doctor_whatsapp: "9826000001",
        google_review_url: "https://g.page/r/sample-review-link/review",
        clinic_timings_text: bp.timings,
        clinic_address_text: bp.address,
        whatsapp_mode: "manual_link",
        ai_auto_reply_enabled: false,
        monthly_msg_cap: 1500,
        messaging_enabled: true,
        management_enabled: bp.managementEnabled,
        cashier_enabled: bp.cashierEnabled,
        is_active: true,
      })
      .select("*")
      .single();

    if (clinicErr || !clinic) {
      return NextResponse.json(
        { error: clinicErr?.message ?? "Could not create sample business" },
        { status: 500 }
      );
    }

    const clinicId = clinic.id as string;

    // 2. Seed core recall/review data for non-cafe businesses
    if (specialty !== "cafe") {
      const samplePeople =
        specialty === "vet"
          ? [
              { name: "Priya Deshmukh", phone: "9826011101", pet_name: "Bruno", language: "hi" },
              { name: "Arjun Tiwari", phone: "9826011102", pet_name: "Coco", language: "en" },
              { name: "Neha Saxena", phone: "9826011103", pet_name: "Rocky", language: "hi" },
              { name: "Rohan Jain", phone: "9826011104", pet_name: "Simba", language: "en" },
            ]
          : [
              { name: "Aarav Patel", phone: "9826011101", pet_name: null, language: "hi" },
              { name: "Sneha Verma", phone: "9826011102", pet_name: null, language: "en" },
              { name: "Rajesh Gupta", phone: "9826011103", pet_name: null, language: "hi" },
              { name: "Kavita Nair", phone: "9826011104", pet_name: null, language: "en" },
            ];

      const { data: patients } = await admin
        .from("patients")
        .insert(samplePeople.map((p) => ({ ...p, clinic_id: clinicId })))
        .select("id, name");

      if (patients && patients.length >= 4) {
        const labels: Record<Specialty, [string, string, string, string]> = {
          dental: ["RCT Crown Sitting", "6-Month Scaling", "Braces Tightening", "Extraction Check"],
          vet: ["Puppy Booster Vaccine", "Annual Rabies Shot", "90-Day Deworming", "Post-Op Checkup"],
          physio: ["Back Pain Session", "Weekly Knee Rehab", "Shoulder Mobility", "Monthly Review"],
          gym: ["Monthly Membership", "Quarterly Renewal", "PT Renewal", "Fitness Check-in"],
          salon: ["Hair / Grooming Follow-up", "Keratin Touch-up", "Bridal Sitting", "Skin Facial"],
          cafe: ["", "", "", ""],
        };
        const tags = labels[specialty];

        const { data: visits } = await admin
          .from("visits_and_recalls")
          .insert([
            {
              clinic_id: clinicId,
              patient_id: patients[0].id,
              treatment_tag: "SAMPLE_OVERDUE",
              treatment_label: tags[0],
              visit_date: addDaysIso(today, -17),
              next_due_date: addDaysIso(today, -3),
              status: "pending",
              feedback_token: `sample-${shortId}-fb1`,
              consent_required: specialty === "dental" || specialty === "vet",
              consent_token: `sample-${shortId}-c1`,
            },
            {
              clinic_id: clinicId,
              patient_id: patients[1].id,
              treatment_tag: "SAMPLE_TODAY",
              treatment_label: tags[1],
              visit_date: addDaysIso(today, -14),
              next_due_date: today,
              status: "confirmed",
              feedback_token: `sample-${shortId}-fb2`,
            },
            {
              clinic_id: clinicId,
              patient_id: patients[2].id,
              treatment_tag: "SAMPLE_UPCOMING",
              treatment_label: tags[2],
              visit_date: addDaysIso(today, -5),
              next_due_date: addDaysIso(today, 2),
              status: "reschedule_requested",
              reschedule_note: "Kal shaam 6 baje aa jaunga",
              feedback_token: `sample-${shortId}-fb3`,
            },
            {
              clinic_id: clinicId,
              patient_id: patients[3].id,
              treatment_tag: "SAMPLE_DONE",
              treatment_label: tags[3],
              visit_date: addDaysIso(today, -2),
              next_due_date: addDaysIso(today, 14),
              status: "completed",
              feedback_token: `sample-${shortId}-fb4`,
            },
          ])
          .select("id, patient_id");

        if (visits && visits.length >= 2) {
          await admin.from("feedback").insert([
            {
              clinic_id: clinicId,
              visit_id: visits[0].id,
              patient_id: visits[0].patient_id,
              rating: 5,
              comment: "Quick service, friendly staff and clean place!",
              routed_to_google: true,
              source: "visit_link",
            },
            {
              clinic_id: clinicId,
              visit_id: visits[1].id,
              patient_id: visits[1].patient_id,
              rating: 2,
              comment: "Waited 25 minutes past my slot time.",
              routed_to_google: false,
              source: "visit_link",
              doctor_alerted_at: new Date().toISOString(),
            },
          ]);
        }
      }
    }

    // 3. Niche-specific Management OS seed data
    if (specialty === "dental" || specialty === "vet") {
      const isVet = specialty === "vet";
      const { data: staff } = await admin
        .from("dc_staff")
        .insert([
          {
            clinic_id: clinicId,
            name: bp.doctorName,
            phone: "9826000001",
            role: "doctor",
            specialization: isVet ? "Small Animal Medicine" : "Endodontics & Implants",
            branch_city: bp.city,
            default_room: "Room 1",
            annual_salary: 960000,
          },
          {
            clinic_id: clinicId,
            name: isVet ? "Ritu Verma" : "Pooja Jain",
            phone: "9826000002",
            role: "receptionist",
            branch_city: bp.city,
            default_room: "Front Desk",
            annual_salary: 240000,
          },
        ])
        .select("id, name");

      await admin.from("dc_procedures").insert(
        isVet
          ? [
              { clinic_id: clinicId, code: "V01", name: "General Consultation", category: "Consult", default_fee: 400, duration_mins: 20 },
              { clinic_id: clinicId, code: "V02", name: "Puppy Booster Vaccine", category: "Vaccine", default_fee: 900, duration_mins: 15 },
              { clinic_id: clinicId, code: "V03", name: "Annual Rabies Vaccine", category: "Vaccine", default_fee: 600, duration_mins: 15 },
              { clinic_id: clinicId, code: "V04", name: "Deworming & Check", category: "Preventive", default_fee: 350, duration_mins: 15 },
            ]
          : [
              { clinic_id: clinicId, code: "D01", name: "Dental Consultation", category: "Consult", default_fee: 300, duration_mins: 20 },
              { clinic_id: clinicId, code: "D02", name: "Scaling & Polishing", category: "Hygiene", default_fee: 1500, duration_mins: 45 },
              { clinic_id: clinicId, code: "D03", name: "RCT + Ceramic Crown", category: "Endodontics", default_fee: 6500, duration_mins: 60 },
              { clinic_id: clinicId, code: "D04", name: "Braces Adjustment", category: "Ortho", default_fee: 1200, duration_mins: 30 },
            ]
      );

      const { data: dcPatients } = await admin
        .from("dc_patients")
        .insert([
          {
            clinic_id: clinicId,
            patient_code: `${isVet ? "PET" : "PAT"}-001`,
            name: isVet ? "Priya Deshmukh" : "Aarav Patel",
            phone: "9826011101",
            gender: isVet ? "female" : "male",
            pet_name: isVet ? "Bruno" : null,
            pet_species: isVet ? "Dog" : null,
            pet_breed: isVet ? "Labrador" : null,
            pet_weight_kg: isVet ? 24.5 : null,
          },
          {
            clinic_id: clinicId,
            patient_code: `${isVet ? "PET" : "PAT"}-002`,
            name: isVet ? "Arjun Tiwari" : "Sneha Verma",
            phone: "9826011102",
            gender: isVet ? "male" : "female",
            pet_name: isVet ? "Coco" : null,
            pet_species: isVet ? "Cat" : null,
            pet_breed: isVet ? "Persian" : null,
            pet_weight_kg: isVet ? 3.8 : null,
          },
        ])
        .select("id");

      if (dcPatients && dcPatients.length >= 2) {
        const doctorId = staff?.[0]?.id ?? null;
        await admin.from("dc_appointments").insert([
          {
            clinic_id: clinicId,
            patient_id: dcPatients[0].id,
            doctor_id: doctorId,
            appointment_date: today,
            start_time: "11:00",
            end_time: "11:30",
            room: "Room 1",
            procedure_type: isVet ? "Puppy Booster Vaccine" : "RCT + Ceramic Crown",
            status: "booked",
          },
          {
            clinic_id: clinicId,
            patient_id: dcPatients[1].id,
            doctor_id: doctorId,
            appointment_date: today,
            start_time: "12:30",
            end_time: "13:00",
            room: "Room 1",
            procedure_type: isVet ? "Annual Rabies Vaccine" : "Scaling & Polishing",
            status: "completed",
          },
        ]);

        await admin.from("dc_invoices").insert({
          clinic_id: clinicId,
          patient_id: dcPatients[0].id,
          number: `INV-${shortId.toUpperCase()}-001`,
          issue_date: today,
          item_summary: isVet ? "Puppy Booster + Consult" : "RCT Stage 1 + X-Ray",
          subtotal: isVet ? 1300 : 4000,
          discount: 0,
          penalty: 0,
          total_amount: isVet ? 1300 : 4000,
          patient_charge: isVet ? 1300 : 3000,
          insurance_charge: isVet ? 0 : 1000,
          paid_amount: isVet ? 1300 : 2000,
          due_amount: isVet ? 0 : 1000,
          status: isVet ? "paid" : "partial",
        });

        await admin.from("dc_reviews").insert({
          clinic_id: clinicId,
          patient_name: isVet ? "Priya Deshmukh" : "Aarav Patel",
          doctor_name: bp.doctorName,
          procedure_name: isVet ? "Puppy Booster" : "Scaling & Polishing",
          professionalism: 5,
          communication: 5,
          cleanliness: 5,
          comment: "Very polite doctor and spotless room!",
          reviewed_on: today,
        });
      }
    }

    if (specialty === "gym") {
      await admin.from("gym_settings").insert({
        clinic_id: clinicId,
        invoice_prefix: "FIT",
        gst_rate: 18,
      });

      const { data: svc } = await admin
        .from("gym_services")
        .insert([
          { clinic_id: clinicId, name: "Gym Floor & Cardio", description: "Strength & treadmill access" },
          { clinic_id: clinicId, name: "Personal Training", description: "1-on-1 certified coach" },
        ])
        .select("id");

      const { data: plans } = await admin
        .from("gym_plans")
        .insert([
          { clinic_id: clinicId, service_id: svc?.[0]?.id ?? null, code: "M1", name: "Monthly Plan", duration_days: 30, fee_inr: 1800, admission_fee_inr: 500 },
          { clinic_id: clinicId, service_id: svc?.[0]?.id ?? null, code: "Q1", name: "Quarterly Plan", duration_days: 90, fee_inr: 4500, admission_fee_inr: 0 },
          { clinic_id: clinicId, service_id: svc?.[1]?.id ?? null, code: "PT1", name: "Personal Training (1M)", duration_days: 30, fee_inr: 6500, admission_fee_inr: 0 },
        ])
        .select("id, name, duration_days, fee_inr");

      const { data: members } = await admin
        .from("gym_members")
        .insert([
          { clinic_id: clinicId, member_code: "MEM-001", name: "Aarav Patel", phone: "9826011101", gender: "male", goal: "muscle_gain", status: "active" },
          { clinic_id: clinicId, member_code: "MEM-002", name: "Sneha Verma", phone: "9826011102", gender: "female", goal: "fat_loss", status: "active" },
          { clinic_id: clinicId, member_code: "MEM-003", name: "Rajesh Gupta", phone: "9826011103", gender: "male", goal: "fitness", status: "active" },
        ])
        .select("id");

      if (members && members.length >= 2 && plans && plans.length >= 2) {
        const { data: sub } = await admin
          .from("gym_subscriptions")
          .insert({
            clinic_id: clinicId,
            member_id: members[0].id,
            plan_id: plans[0].id,
            plan_name: plans[0].name,
            start_date: addDaysIso(today, -25),
            end_date: addDaysIso(today, 5),
            status: "expiring",
          })
          .select("id")
          .single();

        await admin.from("gym_invoices").insert({
          clinic_id: clinicId,
          member_id: members[0].id,
          subscription_id: sub?.id ?? null,
          number: `FIT-${shortId.toUpperCase()}-001`,
          issue_date: addDaysIso(today, -25),
          subtotal: 1800,
          discount_amount: 0,
          tax_amount: 324,
          total_amount: 2124,
          paid_amount: 1500,
          due_amount: 624,
          status: "partial",
        });

        await admin.from("gym_enquiries").insert([
          { clinic_id: clinicId, name: "Karan Mehta", phone: "9826022201", goal: "fat_loss", source: "instagram", status: "trial" },
          { clinic_id: clinicId, name: "Divya Joshi", phone: "9826022202", goal: "fitness", source: "walk_in", status: "lead" },
        ]);

        await admin.from("gym_staff").insert({
          clinic_id: clinicId,
          name: "Coach Siddharth",
          phone: "9826000001",
          role: "trainer",
          shift: "Morning 6AM–12PM",
          monthly_salary: 28000,
        });
      }
    }

    if (specialty === "cafe") {
      const { data: products } = await admin
        .from("cafe_products")
        .insert([
          { clinic_id: clinicId, sku: "CF-01", name: "Iced Latte", category: "Coffee", price_inr: 180, stock_qty: 60, is_veg: true },
          { clinic_id: clinicId, sku: "CF-02", name: "Cappuccino", category: "Coffee", price_inr: 160, stock_qty: 60, is_veg: true },
          { clinic_id: clinicId, sku: "FD-01", name: "Paneer Tikka Panini", category: "Food", price_inr: 240, stock_qty: 30, is_veg: true },
          { clinic_id: clinicId, sku: "FD-02", name: "Peri Peri Fries", category: "Snacks", price_inr: 150, stock_qty: 40, is_veg: true },
          { clinic_id: clinicId, sku: "DS-01", name: "Chocolate Brownie", category: "Dessert", price_inr: 190, stock_qty: 25, is_veg: true },
        ])
        .select("id, name, price_inr");

      const { data: tables } = await admin
        .from("cafe_tables")
        .insert([
          { clinic_id: clinicId, zone: "Main Floor", label: "Table 1", capacity: 4, status: "occupied" },
          { clinic_id: clinicId, zone: "Main Floor", label: "Table 2", capacity: 4, status: "available" },
          { clinic_id: clinicId, zone: "Balcony", label: "Table 3", capacity: 2, status: "available" },
          { clinic_id: clinicId, zone: "Balcony", label: "Table 4", capacity: 6, status: "available" },
        ])
        .select("id, label");

      await admin.from("cafe_customers").insert([
        { clinic_id: clinicId, phone: "9826033301", name: "Aarav Patel", loyalty_points: 120, total_spent: 1840, visit_count: 5 },
        { clinic_id: clinicId, phone: "9826033302", name: "Sneha Verma", loyalty_points: 60, total_spent: 920, visit_count: 3 },
      ]);

      await admin.from("cafe_cash_shifts").insert({
        clinic_id: clinicId,
        cashier_name: "Cashier 1",
        status: "open",
        opening_float: 2000,
      });

      if (products && products.length >= 2 && tables && tables.length >= 1) {
        const subtotal = Number(products[0].price_inr) + Number(products[1].price_inr);
        const cgst = Math.round(subtotal * 0.09 * 100) / 100;
        const sgst = cgst;
        const { data: order } = await admin
          .from("cafe_orders")
          .insert({
            clinic_id: clinicId,
            order_number: `ORD-${shortId.toUpperCase()}-01`,
            table_id: tables[0].id,
            table_label: tables[0].label,
            order_type: "dine_in",
            customer_name: "Aarav Patel",
            customer_phone: "9826033301",
            kitchen_status: "preparing",
            payment_status: "unpaid",
            subtotal,
            cgst_amount: cgst,
            sgst_amount: sgst,
            total_amount: subtotal + cgst + sgst,
          })
          .select("id")
          .single();

        if (order) {
          await admin.from("cafe_order_items").insert([
            { clinic_id: clinicId, order_id: order.id, product_id: products[0].id, product_name: products[0].name, unit_price: products[0].price_inr, quantity: 1, line_total: products[0].price_inr },
            { clinic_id: clinicId, order_id: order.id, product_id: products[1].id, product_name: products[1].name, unit_price: products[1].price_inr, quantity: 1, line_total: products[1].price_inr },
          ]);
        }
      }

      // Sample static QR reviews (3 happy + 1 private manager alert)
      await admin.from("feedback").insert([
        { clinic_id: clinicId, rating: 5, comment: "Best cold coffee in Bhopal!", routed_to_google: true, source: "static_qr", customer_name: "Riya", table_or_ref: "Table 2" },
        { clinic_id: clinicId, rating: 4, comment: "Loved the ambience & fries.", routed_to_google: true, source: "static_qr", customer_name: "Dev", table_or_ref: "Table 3" },
        { clinic_id: clinicId, rating: 2, comment: "Order took 25 mins during rush hour.", routed_to_google: false, source: "static_qr", customer_name: "Aarav", customer_phone: "9826033301", table_or_ref: "Table 4", doctor_alerted_at: new Date().toISOString() },
      ]);
    }

    return NextResponse.json({ ok: true, clinic }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
