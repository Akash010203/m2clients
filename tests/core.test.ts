import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";

import {
  normalizeIndianPhone,
  isUuid,
  httpUrlSchema,
  slugSchema,
  slugifyBusinessName,
  staticQrFeedbackSchema,
  createVisitSchema,
  consentSubmitSchema,
  feedbackSubmitSchema,
  clinicConfigSchema,
  batchImportSchema,
  patientReplyAiSchema,
} from "../src/lib/validation";
import {
  TREATMENT_PRESETS,
  addDaysIso,
  diffDaysIso,
  formatDateIndian,
} from "../src/lib/templates/presets";
import { getNicheLabels } from "../src/lib/templates/niche-labels";
import {
  buildRecallWaLink,
  buildConsentWaLink,
  buildFeedbackWaLink,
} from "../src/lib/whatsapp/wa-link";
import {
  containsMedicalDistress,
  SAFE_ESCALATION_REPLY,
} from "../src/lib/ai/safety";
import { generateConsentPdf } from "../src/lib/pdf/consent-pdf";
import { Fast2SmsWhatsAppProvider } from "../src/lib/whatsapp/fast2sms";
import {
  safeEqual,
  verifyBearerSecret,
  verifyQuerySecret,
} from "../src/lib/auth";

// 1x1 transparent PNG data URL for testing embedded finger signature
const SAMPLE_PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" +
  "A".repeat(0);

// Slightly larger valid 4x4 PNG for consentSubmitSchema (>200 chars)
const SAMPLE_VALID_SIG_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAYAAAB3AH1ZAAACaUlEQVR4nBXOIcieCAAA0L8YrjiwGIQlq9U0sAqXrFbTwCosWa2mgVW4ZLWaDqzCktVqtQp37wuvv6+vr1///UVEQkpGTkFJRU1DS0fPwMjEzMLKxs7BycXNw0tASMzX1zcBIhJSMnIKSipqGlo6egZGJmYWVjZ2Dk4ubh5eAkLib5/AdwEiElIycgpKKmoaWjp6BkYmZhZWNnYOTi5uHl4CQuLvn0AmQERCSkZOQUlFTUNLR8/AyMTMwsrGzsHJxc3DS0BInH0CPwSISEjJyCkoqahpaOnoGRiZmFlY2dg5OLm4eXgJCIl/fAJ/CxCRkJKRU1BSUdPQ0tEzMDIxs7CysXNwcnHz8BIQEv/9CdQCRCSkZOQUlFTUNLR09AyMTMwsrGzsHJxc3Dy8BITE9SfwU4CIhJSMnIKSipqGlo6egZGJmYWVjZ2Dk4ubh5eAkPjnJ/BLgIiElIycgpKKmoaWjp6BkYmZhZWNnYOTi5uHl4CQ+NcnMAgQkZCSkVNQUlHT0NLRMzAyMbOwsrFzcHJx8/ASEBIPn8BvASISUjJyCkoqahpaOnoGRiZmFlY2dg5OLm4eXgJC4t+fwD8CRCSkZOQUlFTUNLR09AyMTMwsrGzsHJxc3Dy8BITE/3wCqwARCSkZOQUlFTUNLR09AyMTMwsrGzsHJxc3Dy8BIfH6CfwrQERCSkZOQUlFTUNLR8/AyMTMwsrGzsHJxc3DS0BI/O8n8EeAiISUjJyCkoqahpaOnoGRiZmFlY2dg5OLm4eXgJD4zydwCRCRkJKRU1BSUdPQ0tEzMDIxs7CysXNwcnHz8BIQEvM/v8K2PT3UMkMAAAAASUVORK5CYII=";

test("Indian mobile phone normalizer handles +91, 91, 0, spaces, hyphens, and rejects invalid numbers", () => {
  assert.equal(normalizeIndianPhone("9826012345"), "9826012345");
  assert.equal(normalizeIndianPhone("+91 98260-12345"), "9826012345");
  assert.equal(normalizeIndianPhone("919826012345"), "9826012345");
  assert.equal(normalizeIndianPhone("09826012345"), "9826012345");
  assert.equal(normalizeIndianPhone("(98260) 12345"), "9826012345");

  // Must start with 6-9 and be 10 digits
  assert.equal(normalizeIndianPhone("5826012345"), null);
  assert.equal(normalizeIndianPhone("12345"), null);
  assert.equal(normalizeIndianPhone("9826012345678"), null);
  assert.equal(normalizeIndianPhone(""), null);
});

test("Specialty treatment presets cover Dental, Vet, and Physio with exact tags and intervals", () => {
  assert.deepEqual(
    TREATMENT_PRESETS.dental.map((p) => [p.tag, p.defaultDays]),
    [
      ["RCT_CROWN", 14],
      ["SCALING_6M", 180],
      ["BRACES_CHECK", 30],
      ["EXTRACTION_CHECK", 7],
      ["IMPLANT_STAGE2", 90],
      ["CUSTOM", 7],
    ]
  );

  assert.deepEqual(
    TREATMENT_PRESETS.vet.map((p) => [p.tag, p.defaultDays]),
    [
      ["PUPPY_BOOSTER", 21],
      ["ANNUAL_RABIES", 365],
      ["DEWORMING", 90],
      ["VET_FOLLOWUP", 7],
      ["CUSTOM", 7],
    ]
  );

  assert.deepEqual(
    TREATMENT_PRESETS.physio.map((p) => [p.tag, p.defaultDays]),
    [
      ["PHYSIO_SESSION", 2],
      ["PHYSIO_WEEKLY", 7],
      ["PHYSIO_MONTHLY", 30],
      ["CUSTOM", 7],
    ]
  );

  assert.equal(addDaysIso("2026-12-31", 14), "2027-01-14");
  assert.equal(diffDaysIso("2027-01-14", "2026-12-31"), 14);
  assert.equal(diffDaysIso("2026-12-28", "2026-12-31"), -3);
  assert.match(formatDateIndian("2027-01-14"), /14.*Jan.*2027/);
});

test("Zod schemas enforce DPDP unticked consent, 1-5 rating, and clinic/visit validation", () => {
  const visitOk = createVisitSchema.safeParse({
    phone: "+91 98260-12345",
    name: "Rajesh Sharma",
    language: "hi",
    treatmentTag: "RCT_CROWN",
    treatmentLabel: "RCT / Crown Sitting",
    nextDueDate: "2027-01-14",
    sendFeedback: true,
    consentRequired: true,
  });
  assert.equal(visitOk.success, true);
  if (visitOk.success) {
    assert.equal(visitOk.data.phone, "9826012345");
  }

  // Consent MUST reject agreedTreatment: false
  const consentBad = consentSubmitSchema.safeParse({
    agreedTreatment: false,
    agreedPhotos: false,
    signatureDataUrl: SAMPLE_VALID_SIG_PNG,
  });
  assert.equal(consentBad.success, false);

  const consentGood = consentSubmitSchema.safeParse({
    agreedTreatment: true,
    agreedPhotos: false,
    signatureDataUrl: SAMPLE_VALID_SIG_PNG,
  });
  assert.equal(consentGood.success, true);

  // Feedback rating bounds
  assert.equal(feedbackSubmitSchema.safeParse({ rating: 5 }).success, true);
  assert.equal(feedbackSubmitSchema.safeParse({ rating: 0 }).success, false);
  assert.equal(feedbackSubmitSchema.safeParse({ rating: 6 }).success, false);

  // Clinic config validation
  const clinicOk = clinicConfigSchema.safeParse({
    clerk_org_id: "org_bhopal_dental_1",
    name: "SmileCare Dental",
    specialty: "dental",
    city: "Bhopal",
    doctor_name: "Dr. Ananya Verma",
    doctor_whatsapp: "+91 98260 55555",
  });
  assert.equal(clinicOk.success, true);

  // Batch import validation
  const batchOk = batchImportSchema.safeParse({
    clinicId: "550e8400-e29b-41d4-a716-446655440000",
    rows: [
      {
        phone: "09826012345",
        name: "Meena Joshi",
        treatmentLabel: "Scaling",
        language: "hi",
      },
    ],
  });
  assert.equal(batchOk.success, true);

  // AI reply JSON schema
  const aiOk = patientReplyAiSchema.safeParse({
    intent: "reschedule",
    extracted_date_time: "Tomorrow 6 PM",
    reply_text: "Noted! We have informed reception.",
    confidence: 0.92,
  });
  assert.equal(aiOk.success, true);
});

test("Zero-cost wa.me manual WhatsApp link builders produce valid Hindi & English URLs", () => {
  const recallHi = buildRecallWaLink({
    phone: "9826012345",
    patientName: "Rajesh",
    clinicName: "SmileCare Bhopal",
    treatmentLabel: "RCT Crown",
    nextDueDate: "2027-01-14",
    language: "hi",
  });
  assert.ok(recallHi.startsWith("https://wa.me/919826012345?text="));
  assert.ok(decodeURIComponent(recallHi).includes("STOP"));

  const consentEn = buildConsentWaLink({
    phone: "9826012345",
    patientName: "Rajesh",
    clinicName: "SmileCare Bhopal",
    treatmentLabel: "RCT Crown",
    consentUrl: "https://app.example.com/c/abc123",
    language: "en",
  });
  assert.ok(consentEn.includes("wa.me/919826012345"));
  assert.ok(decodeURIComponent(consentEn).includes("zero-OTP"));

  const feedbackHi = buildFeedbackWaLink({
    phone: "9826012345",
    patientName: "Rajesh",
    clinicName: "SmileCare Bhopal",
    feedbackUrl: "https://app.example.com/f/xyz789",
    language: "hi",
  });
  assert.ok(feedbackHi.includes("wa.me/919826012345"));
});

test("Deterministic medical safety guardrail catches English & Hinglish symptoms and drugs", () => {
  assert.equal(containsMedicalDistress("Sir daant mein bahut dard hai"), true);
  assert.equal(containsMedicalDistress("Swelling aa gayi hai gaal par"), true);
  assert.equal(containsMedicalDistress("Khoon aa raha hai"), true);
  assert.equal(containsMedicalDistress("Kaunsi dawai ya painkiller lu?"), true);
  assert.equal(containsMedicalDistress("High fever and bukhar"), true);
  assert.equal(containsMedicalDistress("500mg lena hai kya?"), true);
  assert.equal(containsMedicalDistress("दांत में दर्द और सूजन है"), true);

  // Safe non-medical reception messages must NOT false-positive
  assert.equal(containsMedicalDistress("Sir kal shaam 6 baje aa jaunga"), false);
  assert.equal(containsMedicalDistress("Clinic Sunday khula hai?"), false);
  assert.equal(containsMedicalDistress("Haan confirm kar dijiye"), false);
  assert.equal(containsMedicalDistress("कल शाम 6 बजे आ जाऊंगा"), false);

  // Escalation replies must never contain drug advice
  assert.equal(containsMedicalDistress(SAFE_ESCALATION_REPLY.en), false);
  assert.equal(containsMedicalDistress(SAFE_ESCALATION_REPLY.hi), false);
});

test("URL and UUID validation guards reject javascript:/data: URLs and malformed IDs", () => {
  assert.equal(isUuid("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isUuid("not-a-uuid"), false);
  assert.equal(isUuid(""), false);

  assert.equal(
    httpUrlSchema.safeParse("https://g.page/r/example/review").success,
    true
  );
  assert.equal(
    httpUrlSchema.safeParse("javascript:alert(1)").success,
    false
  );
  assert.equal(
    httpUrlSchema.safeParse("data:text/html,<script>alert(1)</script>").success,
    false
  );
});

test("Pure-JS pdf-lib Consent Certificate generates valid A4 PDF for both web_signature and whatsapp_quick_reply", async () => {
  const webPdfBytes = await generateConsentPdf({
    consentId: "11111111-2222-3333-4444-555555555555",
    clinicName: "SmileCare Dental Clinic",
    clinicCity: "Bhopal",
    patientName: "राजेश / Rajesh Sharma",
    patientPhone: "9826012345",
    procedureName: "RCT / Crown Sitting",
    method: "web_signature",
    noticeVersion: "dpdp-v1-hi-en",
    agreedTreatment: true,
    agreedReminders: true,
    agreedPhotos: false,
    consentedAtIso: "2026-12-31T06:30:00.000Z",
    ipAddress: "103.21.124.10",
    userAgent: "Mozilla/5.0 Android Chrome",
    signatureDataUrl: SAMPLE_PNG_1X1,
  });

  assert.ok(webPdfBytes instanceof Uint8Array);
  assert.ok(webPdfBytes.byteLength > 1000);
  // Check PDF magic header "%PDF-"
  assert.equal(Buffer.from(webPdfBytes.slice(0, 5)).toString("ascii"), "%PDF-");

  const loadedWeb = await PDFDocument.load(webPdfBytes);
  assert.equal(loadedWeb.getPageCount(), 1);

  const waPdfBytes = await generateConsentPdf({
    consentId: "22222222-3333-4444-5555-666666666666",
    clinicName: "Paws & Care Vet",
    clinicCity: "Bhopal",
    patientName: "Amit Verma",
    patientPhone: "9826099999",
    procedureName: "Puppy Booster Vaccine",
    method: "whatsapp_quick_reply",
    noticeVersion: "dpdp-v1-hi-en",
    agreedTreatment: true,
    agreedReminders: true,
    agreedPhotos: false,
    consentedAtIso: "2026-12-31T06:35:00.000Z",
  });

  const loadedWa = await PDFDocument.load(waPdfBytes);
  assert.equal(loadedWa.getPageCount(), 1);
});

test("Fast2SMS adapter sends raw Authorization header (NEVER Bearer) and parses request_id", async () => {
  const prevKey = process.env.FAST2SMS_API_KEY;
  const prevFetch = globalThis.fetch;

  process.env.FAST2SMS_API_KEY = "raw_test_fast2sms_key_60chars";
  let capturedUrl = "";
  let capturedAuthHeader = "";

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    const headers = new Headers(init?.headers);
    capturedAuthHeader = headers.get("Authorization") ?? "";
    return new Response(
      JSON.stringify({ return: true, request_id: "W987654321", status_code: 200 }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const provider = new Fast2SmsWhatsAppProvider();
    const res = await provider.sendTemplate({
      phoneNumberId: "100200300400",
      templateId: "551122",
      toPhone10: "9826012345",
      variables: ["Rajesh", "SmileCare", "RCT Crown", "14 Jan 2027"],
    });

    assert.equal(res.ok, true);
    assert.equal(res.requestId, "W987654321");
    assert.equal(capturedAuthHeader, "raw_test_fast2sms_key_60chars");
    assert.ok(!capturedAuthHeader.startsWith("Bearer "));
    assert.ok(capturedUrl.startsWith("https://www.fast2sms.com/dev/whatsapp?"));
    assert.ok(capturedUrl.includes("message_id=551122"));
    assert.ok(capturedUrl.includes("phone_number_id=100200300400"));
    assert.ok(capturedUrl.includes("numbers=9826012345"));

    // Verify 24-hr session reply hits Fast2SMS whatsapp-session endpoint & JSON schema
    let sessionUrl = "";
    let sessionAuth = "";
    let sessionMethod = "";
    let sessionBody = "";
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      sessionUrl = String(input);
      sessionMethod = init?.method ?? "";
      sessionAuth = new Headers(init?.headers).get("Authorization") ?? "";
      sessionBody = String(init?.body ?? "");
      return new Response(
        JSON.stringify({ return: true, request_id: "WSESS123", status_code: 200 }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const sessRes = await provider.sendSessionReply({
      phoneNumberId: "100200300400",
      toPhone10: "9826012345",
      text: "Clinic timings: Mon-Sat 10 AM - 8 PM.",
    });

    assert.equal(sessRes.ok, true);
    assert.equal(sessRes.requestId, "WSESS123");
    assert.equal(sessionMethod, "POST");
    assert.equal(sessionAuth, "raw_test_fast2sms_key_60chars");
    assert.ok(
      sessionUrl.startsWith("https://www.fast2sms.com/dev/whatsapp-session?")
    );
    assert.ok(sessionUrl.includes("phone_number_id=100200300400"));
    assert.ok(sessionUrl.includes("to=919826012345"));
    assert.deepEqual(JSON.parse(sessionBody), {
      type: "text",
      text: "Clinic timings: Mon-Sat 10 AM - 8 PM.",
    });
  } finally {
    process.env.FAST2SMS_API_KEY = prevKey;
    globalThis.fetch = prevFetch;
  }
});

test("Timing-safe secret verification works for Bearer cron headers and webhook query params", () => {
  assert.equal(safeEqual("abc123", "abc123"), true);
  assert.equal(safeEqual("abc123", "abc124"), false);
  assert.equal(safeEqual("abc", "abcd"), false);

  const cronReq = new Request("https://example.com/api/cron/run-recalls", {
    headers: { Authorization: "Bearer super_secret_cron_token" },
  });
  assert.equal(verifyBearerSecret(cronReq, "super_secret_cron_token"), true);
  assert.equal(verifyBearerSecret(cronReq, "wrong_token"), false);

  const webhookReq = new Request(
    "https://example.com/api/webhooks/fast2sms?secret=wh_secret_hex_123"
  );
  assert.equal(
    verifyQuerySecret(webhookReq, "secret", "wh_secret_hex_123"),
    true
  );
  assert.equal(verifyQuerySecret(webhookReq, "secret", "wrong_secret"), false);
});

import { extractIndianContactsFromText } from "../src/lib/import/extract-phones";
import {
  calculateInvoiceTotals,
  gymEnrollMemberSchema,
  gymExpenseSchema,
  gymManualInvoiceSchema,
  gymStaffActionSchema,
} from "../src/lib/gym/validation";
import {
  ageYearsFromDob,
  calculateSplitInvoiceTotals,
  dcInvoiceCreateSchema,
  dcReviewSchema,
} from "../src/lib/clinic-os/validation";
import {
  calculateCafeOrderTotals,
  cafeShiftActionSchema,
} from "../src/lib/cafe/validation";

test("Excel/CSV/PDF phone extractor normalizes, deduplicates, and filters invalid numbers", () => {
  const messySheet = [
    "1. Rajesh Sharma, +91 98260-12345, RCT Crown",
    "2. Priya Verma | 919826012345 | Duplicate should be ignored",
    "3. Invalid Landline 0755-2456789 and short 5123456789",
    "4. Meena Joshi\t78981 23456",
    "9826099887",
  ].join("\n");

  const extracted = extractIndianContactsFromText(messySheet, "Scaling 6M");
  assert.equal(extracted.length, 3);
  assert.deepEqual(
    extracted.map((c) => c.phone),
    ["9826012345", "7898123456", "9826099887"]
  );
  assert.ok(extracted[0].name.includes("Rajesh Sharma"));
  assert.equal(extracted[2].name, "Patient");
  assert.equal(extracted[2].confidence, "medium");
  assert.equal(extracted[2].treatmentLabel, "Scaling 6M");
});

test("Multi-niche presets (gym, salon, cafe), niche labels, slugs, and static QR feedback schema", () => {
  assert.equal(TREATMENT_PRESETS.gym.length, 5);
  assert.equal(TREATMENT_PRESETS.salon.length, 4);
  assert.equal(TREATMENT_PRESETS.cafe.length, 0);

  assert.equal(getNicheLabels("gym").personLabel, "Member Name");
  assert.match(getNicheLabels("gym").consentTitleEn, /Injury Waiver/);
  assert.equal(getNicheLabels("salon").personLabel, "Customer Name");
  assert.equal(getNicheLabels("cafe").reviewOnly, true);
  assert.equal(getNicheLabels("cafe").showTableRef, true);

  assert.equal(
    slugifyBusinessName("Brew House Cafe — Bhopal!"),
    "brew-house-cafe-bhopal"
  );
  assert.equal(slugSchema.safeParse("brew-house-bhopal").success, true);
  assert.equal(slugSchema.safeParse("Bad Slug!").success, false);
  assert.equal(slugSchema.safeParse("-leading-hyphen").success, false);

  // 4-5★ needs no comment
  assert.equal(
    staticQrFeedbackSchema.safeParse({ rating: 5 }).success,
    true
  );
  // 1-3★ requires comment for Tell the Manager Right Now
  assert.equal(
    staticQrFeedbackSchema.safeParse({ rating: 2, comment: "" }).success,
    false
  );
  assert.equal(
    staticQrFeedbackSchema.safeParse({
      rating: 2,
      comment: "Cold coffee took 25 minutes",
      customerName: "Aarav",
      customerPhone: "+91 98260 12345",
      tableOrRef: "Table 4",
    }).success,
    true
  );

  // Cafes MUST supply slug, google_review_url, and doctor_whatsapp
  const cafeMissing = clinicConfigSchema.safeParse({
    clerk_org_id: "org_brew_bhopal",
    name: "Brew House Cafe",
    specialty: "cafe",
    city: "Bhopal",
    doctor_name: "Kabir Malhotra",
    doctor_whatsapp: "9826044444",
  });
  assert.equal(cafeMissing.success, false);

  const cafeMissingGoogle = clinicConfigSchema.safeParse({
    clerk_org_id: "org_brew_bhopal",
    slug: "brew-house-bhopal",
    name: "Brew House Cafe",
    specialty: "cafe",
    city: "Bhopal",
    doctor_name: "Kabir Malhotra",
    doctor_whatsapp: "9826044444",
  });
  assert.equal(cafeMissingGoogle.success, false);

  const cafeValid = clinicConfigSchema.safeParse({
    clerk_org_id: "org_brew_bhopal",
    slug: "brew-house-bhopal",
    name: "Brew House Cafe",
    specialty: "cafe",
    city: "Bhopal",
    doctor_name: "Kabir Malhotra",
    doctor_whatsapp: "9826044444",
    google_review_url: "https://g.page/r/brew-house-bhopal/review",
  });
  assert.equal(cafeValid.success, true);
});

test("Gym OS invoice totals (discount before GST, paid/partial/overdue) and Zod schemas", () => {
  const paid = calculateInvoiceTotals({
    subtotal: 2000,
    discountAmount: 200,
    gstPercent: 18,
    initialPayment: 2124,
    dueDate: "2026-12-31",
    todayIso: "2026-12-31",
  });
  assert.equal(paid.discountAmount, 200);
  assert.equal(paid.taxAmount, 324); // 18% of 1800
  assert.equal(paid.totalAmount, 2124);
  assert.equal(paid.dueAmount, 0);
  assert.equal(paid.status, "paid");

  const partial = calculateInvoiceTotals({
    subtotal: 6500,
    discountAmount: 500,
    gstPercent: 0,
    initialPayment: 4000,
    dueDate: "2027-01-05",
    todayIso: "2026-12-31",
  });
  assert.equal(partial.totalAmount, 6000);
  assert.equal(partial.paidAmount, 4000);
  assert.equal(partial.dueAmount, 2000);
  assert.equal(partial.status, "partial");

  const overdue = calculateInvoiceTotals({
    subtotal: 1500,
    discountAmount: 0,
    gstPercent: 0,
    initialPayment: 0,
    dueDate: "2026-12-25",
    todayIso: "2026-12-31",
  });
  assert.equal(overdue.status, "overdue");
  assert.equal(overdue.dueAmount, 1500);

  // Enroll member validation
  const enrollOk = gymEnrollMemberSchema.safeParse({
    name: "Arjun Mehta",
    phone: "+91 98261 00001",
    gender: "male",
    goal: "muscle_gain",
    plan_id: "51000000-0000-4000-8000-000000000001",
    discount_amount: 100,
    initial_payment: 1400,
    payment_method: "upi",
  });
  assert.equal(enrollOk.success, true);
  if (enrollOk.success) assert.equal(enrollOk.data.phone, "9826100001");

  assert.equal(
    gymEnrollMemberSchema.safeParse({ name: "X", phone: "12345" }).success,
    false
  );

  // Expense validation
  assert.equal(
    gymExpenseSchema.safeParse({
      name: "Gym Rent",
      category: "Rent",
      amount: 35000,
      status: "paid",
      payment_method: "bank_transfer",
    }).success,
    true
  );
  assert.equal(
    gymExpenseSchema.safeParse({ name: "Bad", category: "Rent", amount: -10 }).success,
    false
  );

  // Staff discriminated union validation
  assert.equal(
    gymStaffActionSchema.safeParse({
      action: "check_in",
      staffId: "5a000000-0000-4000-8000-000000000001",
      status: "present",
    }).success,
    true
  );
  assert.equal(
    gymStaffActionSchema.safeParse({
      action: "decide_leave",
      leaveId: "5c000000-0000-4000-8000-000000000001",
      status: "approved",
    }).success,
    true
  );

  // Manual typed invoice validation (without selecting dropdown memberId)
  const manualInvOk = gymManualInvoiceSchema.safeParse({
    customer_name: "Walk-in Rahul",
    customer_phone: "+91 98265 11223",
    discount_note: "Whey Protein 1kg",
    subtotal: 2400,
    discount_amount: 100,
    initial_payment: 2300,
    payment_method: "upi",
  });
  assert.equal(manualInvOk.success, true);
  if (manualInvOk.success) assert.equal(manualInvOk.data.customer_phone, "9826511223");

  assert.equal(
    gymManualInvoiceSchema.safeParse({ subtotal: 500 }).success,
    false
  );
});

test("Dental & Vet Clinic OS split billing, age check, typed invoice & 3-metric review schemas", () => {
  const split = calculateSplitInvoiceTotals({
    subtotal: 13000,
    discount: 500,
    penalty: 250,
    insuranceCharge: 7000,
    initialPayment: 3500,
  });
  assert.equal(split.totalAmount, 12750);
  assert.equal(split.patientCharge, 5750);
  assert.equal(split.insuranceCharge, 7000);
  assert.equal(split.dueAmount, 9250);
  assert.equal(split.status, "partial");

  assert.equal(ageYearsFromDob("2016-08-22", "2027-01-01"), 10);
  assert.equal(ageYearsFromDob("1995-01-01", "2027-01-01"), 32);

  const manualDcInv = dcInvoiceCreateSchema.safeParse({
    customer_name: "Walk-in Patient",
    customer_phone: "+91 98260 55443",
    item_summary: "Consultation + Scaling",
    subtotal: 1500,
    discount: 0,
    penalty: 0,
    insurance_charge: 500,
    initial_payment: 1000,
    payment_method: "upi",
  });
  assert.equal(manualDcInv.success, true);

  assert.equal(
    dcReviewSchema.safeParse({
      doctor_name: "Dr. Ananya Verma",
      professionalism: 5,
      communication: 5,
      cleanliness: 5,
      comment: "Great care!",
    }).success,
    true
  );
  assert.equal(
    dcReviewSchema.safeParse({
      doctor_name: "Dr. Ananya Verma",
      professionalism: 6,
      communication: 5,
      cleanliness: 5,
    }).success,
    false
  );
});

test("Independent module switches enforce Messaging Only, Management Only, Both, and reject Both OFF", () => {
  const base = {
    clerk_org_id: "org_test_gym",
    name: "IronPeak Test",
    specialty: "gym" as const,
    city: "Bhopal",
    doctor_name: "Coach Sid",
    doctor_whatsapp: "9826055555",
  };

  assert.equal(
    clinicConfigSchema.safeParse({ ...base, messaging_enabled: true, management_enabled: false }).success,
    true
  );
  assert.equal(
    clinicConfigSchema.safeParse({ ...base, messaging_enabled: false, management_enabled: true }).success,
    true
  );
  assert.equal(
    clinicConfigSchema.safeParse({ ...base, messaging_enabled: true, management_enabled: true }).success,
    true
  );
  assert.equal(
    clinicConfigSchema.safeParse({ ...base, messaging_enabled: false, management_enabled: false }).success,
    false
  );
});

test("Cafe POS server-authoritative GST split (9%+9%), Earn-XOR-Redeem loyalty & Cashier shift schemas", () => {
  // Earn 10% when redeeming 0
  const earnOrder = calculateCafeOrderTotals({
    subtotal: 500,
    discountAmount: 0,
    requestedRedeemPoints: 0,
    availablePoints: 100,
    hasCustomer: true,
    gstRate: 18,
  });
  assert.equal(earnOrder.cgstAmount, 45);
  assert.equal(earnOrder.sgstAmount, 45);
  assert.equal(earnOrder.totalAmount, 590);
  assert.equal(earnOrder.pointsRedeemed, 0);
  assert.equal(earnOrder.pointsEarned, 59);

  // Redeem clamps to available points and earns 0 (Earn XOR Redeem)
  const redeemOrder = calculateCafeOrderTotals({
    subtotal: 500,
    discountAmount: 50,
    requestedRedeemPoints: 200,
    availablePoints: 80,
    hasCustomer: true,
    gstRate: 18,
  });
  assert.equal(redeemOrder.pointsRedeemed, 80);
  assert.equal(redeemOrder.pointsEarned, 0);
  assert.equal(redeemOrder.cgstAmount, 33.3);
  assert.equal(redeemOrder.sgstAmount, 33.3);
  assert.equal(redeemOrder.totalAmount, 436.6);

  assert.equal(
    cafeShiftActionSchema.safeParse({
      action: "open",
      cashier_name: "Kabir",
      opening_float: 2000,
    }).success,
    true
  );
  assert.equal(
    cafeShiftActionSchema.safeParse({
      action: "drawer_entry",
      shiftId: "85000000-0000-4000-8000-000000000001",
      entry_type: "cash_out",
      amount: 180,
      reason: "Milk delivery",
    }).success,
    true
  );
});
