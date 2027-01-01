# Clinic Recall, Zero-OTP Consent & Smart Review OS

Production-ready, multi-tenant B2B micro-SaaS built for standalone **Dental, Veterinary, and Physiotherapy clinics in Tier-2 India (starting in Bhopal, Madhya Pradesh)**.

- **Flat Pricing Model Built In:** ₹3,500 one-time setup + ₹2,000/month all-inclusive (includes 1,500 automated Fast2SMS Utility messages/month per clinic tracked via live `QuotaMeter`).
- **Zero-OTP Digital Consent (DPDP Act 2023 Sec. 6(1)):** Captures affirmative consent via Counter QR finger-signature (`/c/[token]`) or 1-tap WhatsApp Quick Reply — **never asks any patient for an OTP** — and generates a timestamped 1-page A4 PDF via `pdf-lib` stored in private Supabase Storage (`consent-pdfs`).
- **Smart 5-Star Review Router (`/f/[token]`):** 4–5★ redirects immediately to Google Reviews; 1–3★ hides Google Reviews, shows a bilingual apology box, and fires an instant WhatsApp alert to `clinic.doctor_whatsapp`.
- **Strict 3-Tab Reception UX:** `+ Add Patient` (`/desk`, <10s), `Due Today` (`/due`), and `History / PDFs` (`/history`).
- **Guardrailed Groq Small LLM Layer:** Hinglish reply classifier (`openai/gpt-oss-20b`) with deterministic pre- AND post-LLM medical safety guards, plus Saturday Register-Photo OCR (`qwen/qwen3.8-27b`) with mandatory human verification before any DB write.

---

## 1. Local Development Setup

```bash
npm install
cp .env.example .env.local
# Fill in Clerk, Supabase, Fast2SMS, Groq, Cloudinary, and random secrets
npm run dev
```

Generate random 48-char hex secrets for `CRON_SECRET` and `FAST2SMS_WEBHOOK_SECRET`:

```bash
openssl rand -hex 24
```

Run automated verification (TypeScript + unit/integration test suite + production build):

```bash
npm run typecheck
npm test
npm run build
```

---

## 2. Supabase + Native Clerk Third-Party Auth Setup (No Deprecated JWT Templates)

1. Create a free Supabase project (Mumbai `ap-south-1` recommended for Bhopal latency).
2. Run `supabase/migrations/001_initial_schema.sql`, `002_static_qr_and_niches.sql`, `003_gym_management.sql` (Gym OS), and `004_dental_vet_clinic_os.sql` (Dental & Vet Clinic OS) in the **Supabase SQL Editor**.
   - `001` creates all 6 core tables, composite indexes, RLS policies using `public.clerk_org_id()`, and the private `consent-pdfs` storage bucket.
   - `002` safely adds `clinics.slug`, expands `clinics.specialty` to `('dental', 'vet', 'physio', 'gym', 'salon', 'cafe')`, and enables walk-in `static_qr` reviews (with 6-hour salted SHA-256 anti-spam `submitter_hash`).
   - `003` adds 14 additive, RLS-protected Gym OS tables (`gym_services`, `gym_plans`, `gym_members`, `gym_subscriptions`, `gym_invoices`, `gym_invoice_transactions`, `gym_enquiries`, `gym_follow_ups`, `gym_attendances`, `gym_expenses`, `gym_staff`, `gym_staff_attendances`, `gym_staff_leaves`, `gym_settings`) without touching clinic, salon, or cafe tables.
   - `004` adds 9 additive, RLS-protected Dental & Vet Clinic OS tables (`dc_staff`, `dc_procedures`, `dc_patients`, `dc_appointments`, `dc_treatments`, `dc_invoices`, `dc_payments`, `dc_insurance_claims`, `dc_reviews`).
   - `005` (`supabase/migrations/005_module_entitlements.sql`) adds independent `messaging_enabled` and `management_enabled` toggles so each business can run **Messaging Only**, **Management System Only**, or **Both Active** from Founder Admin.
   - `006` (`supabase/migrations/006_cafe_pos_and_cashier.sql`) adds `clinics.cashier_enabled` and 7 RLS-protected Cafe tables (`cafe_products`, `cafe_tables`, `cafe_customers`, `cafe_orders`, `cafe_order_items`, `cafe_cash_shifts`, `cafe_drawer_entries`) powering the **3-module Cafe Suite** (`/cafe` QR Reviews, `/cafe/pos` + `/cafe/kitchen` + `/cafe/menu` + `/cafe/tables` + `/cafe/loyalty`, and `/cafe/cashier` Register Shifts, Cash Drawer In/Out & Thermal GST Receipts).
3. In **Clerk Dashboard → Configure → Organizations**, enable Organizations (1 Organization = 1 Clinic).
4. In **Clerk Dashboard → Integrations → Supabase**, activate the **Native Supabase Third-Party Auth integration** (adds the `role: "authenticated"` claim and passes `org_id` automatically — do NOT create legacy JWT templates).
5. In **Supabase Dashboard → Authentication → Third-Party Auth**, add **Clerk** and paste your Clerk Frontend API domain.
6. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` and Netlify.
7. Add your own Clerk `user_...` ID to `SUPER_ADMIN_CLERK_IDS` to unlock `/admin`.

---

## 3. Cloudinary Signed Uploads Setup

1. Create a free Cloudinary account.
2. Copy **Cloud Name**, **API Key**, and **API Secret** into `.env.local` / Netlify (`NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
3. Uploads are signed server-side via `POST /api/upload/sign` and strictly whitelisted to `clinic_logos/{clinicId}` and `before_after/{clinicId}` with `c_limit,w_1280,q_auto:good`. Patient consent PDFs and handwritten register photos are **never** sent to Cloudinary.

---

## 4. Fast2SMS WhatsApp Business API (Coexistence Onboarding)

1. Create a Fast2SMS account (₹0 monthly platform fee; pay-as-you-go wallet funded by the founder).
2. Copy your 60-char API key into `FAST2SMS_API_KEY`.
   - **Important:** `src/lib/whatsapp/fast2sms.ts` sends `Authorization: <FAST2SMS_API_KEY>` **raw** (never prefixed with `Bearer `).
3. Onboard each clinic's WhatsApp Business number via **Meta WhatsApp Coexistence** inside Fast2SMS so reception can keep using the WhatsApp Business mobile app simultaneously.
4. Submit and approve 5 Utility templates per WABA:
   - `tpl_recall_id`: Variables `{{1}} Patient/Pet`, `{{2}} Clinic`, `{{3}} Treatment`, `{{4}} Due Date` (Quick Replies: `Confirm`, `Reschedule`)
   - `tpl_feedback_id`: Variables `{{1}} Patient`, `{{2}} Clinic`, `{{3}} Feedback URL`
   - `tpl_consent_id`: Variables `{{1}} Patient`, `{{2}} Procedure`, `{{3}} Consent URL` (Quick Reply: `Haan, Sahmat Hoon`)
   - `tpl_doctor_alert_id`: Variables `{{1}} Doctor`, `{{2}} Patient`, `{{3}} Phone`, `{{4}} Alert Reason`
   - `tpl_weekly_digest_id`: Variables `{{1}} Doctor`, `{{2}} Clinic`, `{{3}} Reminders Sent`, `{{4}} Completed`, `{{5}} 4-5★ Routed`, `{{6}} 1-3★ Caught`
5. Configure the Fast2SMS webhook URL to:
   ```text
   https://<your-site>.netlify.app/api/webhooks/fast2sms?secret=<FAST2SMS_WEBHOOK_SECRET>
   ```
   Using **Standard Webhook** format, map incoming messages to:
   ```json
   {
     "webhook_type": "{{webhook_type}}",
     "from": "{{from}}",
     "body": "{{body}}",
     "button_title": "{{button_title}}",
     "button_id": "{{button_id}}",
     "phone_number_id": "{{phone_number_id}}",
     "request_id": "{{request_id}}",
     "status": "{{status}}"
   }
   ```
   (The webhook handler also accepts **Meta Direct** nested payloads and legacy `text`/`message`/`button_text` fields. 24-hour session replies use `POST https://www.fast2sms.com/dev/whatsapp-session?phone_number_id=...&to=91...` with raw `Authorization` header and `{ "type": "text", "text": "..." }`.)
6. In `/admin/clinics/[id]`, save the clinic's `fast2sms_phone_number_id` and template IDs, then click **Send Live Test** to verify instant delivery before switching `whatsapp_mode` from `manual_link` to `fast2sms`.

---

## 5. Groq Small LLM Setup

1. Create a free Groq Console API key and set `GROQ_API_KEY`.
2. Default models:
   - `GROQ_TEXT_MODEL=openai/gpt-oss-20b` (Hinglish 24-hr reply classifier)
   - `GROQ_VISION_MODEL=qwen/qwen3.8-27b` (Saturday handwritten register photo OCR)
3. Medical safety is enforced deterministically **before and after** Groq (`src/lib/ai/safety.ts`): any pain/swelling/bleeding/fever/medicine keyword short-circuits without calling the LLM and alerts `clinic.doctor_whatsapp`.

---

## 6. Netlify Free Deployment & Credit Conservation Workflow

1. Connect the repository to **Netlify Free** (300 credits/month). Netlify automatically detects Next.js (OpenNext) and the 3 Scheduled Functions in `netlify/functions/`:
   - `cron-recalls.mts`: `0 4 * * *` (9:30 AM IST daily)
   - `cron-feedback.mts`: `*/30 * * * *` (every 30 minutes)
   - `cron-weekly-digest.mts`: `30 3 * * 0` (Sunday 9:00 AM IST)
2. Add all environment variables from `.env.example` in **Netlify Site Configuration → Environment Variables**.
3. **Conserving Netlify Free Credits:**
   - Develop and batch commits on a `dev` branch locally; run `npm run typecheck && npm test && npm run build` locally before pushing.
   - Disable automatic Deploy Previews for WIP branches and merge into `main` only when ready to ship production builds.
   - Consent PDF downloads use 120-second direct Supabase Storage signed URLs (0 Netlify bandwidth).
   - Clinic images upload browser-direct to Cloudinary and serve from `res.cloudinary.com` (0 Netlify bandwidth).
   - Cafe printable standee QR PNGs (`1024×1024` & `1200×1800`) generate 100% client-side in the browser (0 Netlify compute/bandwidth).

---

## 7. Multi-Niche Mode & Local Preview Mode

- **Dental, Vet, Physio, Gym, Salon:** All use the exact same Reception Desk (`/desk`) number entry flow → automated recalls → DPDP consent/waiver PDFs → **automated 2-hour smart 5★ Google review link** (`/f/[token]`), with niche-specific labels (`Patient Name`, `Member Name`, `Customer Name`) and presets.
- **Dental & Vet Clinic Management OS (`dental` & `vet` ONLY, `/clinic`):** Full DCMS-inspired management suite strictly scoped to `dental` and `vet` accounts (accessible via **Dental OS** / **Vet OS** on `/admin` cards, with a `Dental | Vet` switcher in local preview mode): Dashboard & Quality Ratings, Patients & Pets (minor `<15y` guardian & pet profile/weight/allergies), Chair/Exam Room Appointments (no-show/cancel penalties), Interactive FDI Tooth Chart (Dental) / Exam Area Picker (Vet) & Progress Notes, Procedure Fee Catalog (`D01–D10`, `V01–V06`), Split Patient/Insurance Invoices & Claims Tracker (with typed manual walk-in billing + printable receipts), Doctors/Staff Roster, and 3-Metric Quality Reviews (Professionalism, Communication, Cleanliness).
- **Gym Management OS (`gym` ONLY, `/gym`):** Full Gymie-inspired management suite strictly scoped to `specialty === "gym"` accounts (accessible via **Open Gym OS** on `/admin` gym cards or `/gym` in preview mode): Dashboard KPIs & cashflow, Services & Plans, Members & Subscriptions (enroll/renew/freeze), Attendance & Inactive Alerts, Enquiries/Leads CRM & 1-click conversion, Invoices & Partial Payments (UPI/Cash/Card/Bank + printable receipt), Expenses Ledger, Staff/Trainer Attendance & Leaves, and Gym Settings.
- **Cafes & Restaurants (`cafe` ONLY):** Use the zero-entry **Static Table/Counter QR Review System** (`/r/[slug]`), the 1-click **Printable QR Standee Generator**, and the **Cafe Table QR Reviews & Manager Alerts list** inside `/admin/clinics/[id]` (plus `/due` and `/history` if a cafe owner logs in). When creating a cafe's Fast2SMS weekly digest template, phrase the 4 numeric slots as QR Scans, `0`, 4–5★ Google Routes, and 1–3★ Manager Alerts.
- **Local Preview Mode (Dev Only):** Setting `LOCAL_PREVIEW_NO_AUTH=true` in `.env.local` switches off Clerk login and enables an in-memory demo store (including demo cafe `/r/brew-house-bhopal`). It is hard-disabled whenever `NODE_ENV === "production"`, and must **never** be set on Netlify.
