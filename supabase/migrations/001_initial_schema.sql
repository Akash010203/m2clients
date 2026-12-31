-- Clinic Recall, Zero-OTP Consent & Smart Review OS
-- Migration: 001_initial_schema.sql
-- Idempotent PostgreSQL DDL for Supabase with Native Clerk Third-Party Auth RLS

create extension if not exists pgcrypto;

-- Helper function reading Clerk org_id directly from the native third-party JWT
create or replace function public.clerk_org_id()
returns text
language sql
stable
as $$
  select nullif(auth.jwt()->>'org_id', '');
$$;

-- 1. Clinics (1 Clerk Organization = 1 Clinic)
create table if not exists public.clinics (
  id uuid primary key default gen_random_uuid(),
  clerk_org_id text unique not null,
  name text not null,
  specialty text not null check (specialty in ('dental', 'vet', 'physio')),
  city text not null default 'Bhopal',
  logo_url text,
  doctor_name text not null,
  doctor_whatsapp text not null,
  google_review_url text,
  clinic_timings_text text,
  clinic_address_text text,
  whatsapp_mode text not null default 'manual_link' check (whatsapp_mode in ('manual_link', 'fast2sms')),
  ai_auto_reply_enabled boolean not null default false,
  fast2sms_phone_number_id text,
  tpl_recall_id text,
  tpl_feedback_id text,
  tpl_consent_id text,
  tpl_doctor_alert_id text,
  tpl_weekly_digest_id text,
  monthly_msg_cap integer not null default 1500 check (monthly_msg_cap > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Patients (scoped per clinic, unique on clinic_id + normalized 10-digit Indian phone)
create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  phone text not null,
  name text not null,
  pet_name text,
  language text not null default 'hi' check (language in ('hi', 'en')),
  whatsapp_opt_out boolean not null default false,
  opt_out_at timestamptz,
  created_at timestamptz not null default now(),
  unique (clinic_id, phone)
);

-- 3. Visits & Automated Recalls
create table if not exists public.visits_and_recalls (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  treatment_tag text not null,
  treatment_label text not null,
  visit_date date not null default current_date,
  next_due_date date,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'reschedule_requested', 'completed', 'cancelled')),
  reschedule_note text,
  reminded_7d_at timestamptz,
  reminded_2d_at timestamptz,
  reminded_0d_at timestamptz,
  reminded_overdue_at timestamptz,
  feedback_token text unique,
  feedback_due_at timestamptz,
  feedback_sent_at timestamptz,
  consent_required boolean not null default false,
  consent_token text unique,
  completed_at timestamptz,
  created_by_clerk_user_id text,
  created_at timestamptz not null default now()
);

-- Ensure completed_at exists when re-running migration on an older DB
alter table public.visits_and_recalls
  add column if not exists completed_at timestamptz;

-- 4. Zero-OTP Digital Consents (DPDP Act 2023 Section 6(1) aligned)
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  visit_id uuid references public.visits_and_recalls(id) on delete set null,
  method text not null check (method in ('web_signature', 'whatsapp_quick_reply')),
  procedure_name text not null,
  notice_version text not null default 'dpdp-v1-hi-en',
  agreed_treatment boolean not null default false,
  agreed_reminders boolean not null default true,
  agreed_photos boolean not null default false,
  pdf_storage_path text,
  ip_address text,
  user_agent text,
  consented_at timestamptz not null default now(),
  withdrawn_at timestamptz
);

-- 5. Smart 5-Star Feedback & Review Router
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  visit_id uuid unique not null references public.visits_and_recalls(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  routed_to_google boolean not null default false,
  doctor_alerted_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. WhatsApp Message & Quota Audit Logs
create table if not exists public.message_logs (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  direction text not null check (direction in ('outbound', 'inbound')),
  channel_mode text not null check (channel_mode in ('fast2sms', 'manual_link')),
  category text not null check (category in (
    'utility_recall',
    'utility_feedback',
    'utility_consent',
    'doctor_alert',
    'weekly_digest',
    'ai_service_reply',
    'inbound_patient'
  )),
  fast2sms_request_id text,
  status text not null default 'queued' check (status in (
    'queued',
    'sent',
    'delivered',
    'failed',
    'manual_clicked',
    'blocked_quota',
    'blocked_optout'
  )),
  ai_intent text,
  payload_preview text,
  created_at timestamptz not null default now()
);

-- Composite Indexes
create index if not exists idx_patients_clinic_phone
  on public.patients (clinic_id, phone);

create index if not exists idx_recalls_clinic_due_status
  on public.visits_and_recalls (clinic_id, next_due_date, status);

create index if not exists idx_recalls_clinic_completed
  on public.visits_and_recalls (clinic_id, completed_at)
  where status = 'completed';

create index if not exists idx_recalls_feedback_queue
  on public.visits_and_recalls (feedback_due_at)
  where feedback_sent_at is null and feedback_due_at is not null;

create index if not exists idx_msg_logs_quota
  on public.message_logs (clinic_id, direction, channel_mode, created_at);

create index if not exists idx_msg_logs_req_id
  on public.message_logs (fast2sms_request_id)
  where fast2sms_request_id is not null;

-- Enable Row Level Security on all 6 tables
alter table public.clinics enable row level security;
alter table public.patients enable row level security;
alter table public.visits_and_recalls enable row level security;
alter table public.consents enable row level security;
alter table public.feedback enable row level security;
alter table public.message_logs enable row level security;

-- Drop existing policies for idempotency
drop policy if exists clinics_select_own_org on public.clinics;
drop policy if exists patients_tenant_select on public.patients;
drop policy if exists patients_tenant_insert on public.patients;
drop policy if exists patients_tenant_update on public.patients;
drop policy if exists visits_tenant_select on public.visits_and_recalls;
drop policy if exists visits_tenant_insert on public.visits_and_recalls;
drop policy if exists visits_tenant_update on public.visits_and_recalls;
drop policy if exists consents_tenant_select on public.consents;
drop policy if exists consents_tenant_insert on public.consents;
drop policy if exists consents_tenant_update on public.consents;
drop policy if exists feedback_tenant_select on public.feedback;
drop policy if exists feedback_tenant_insert on public.feedback;
drop policy if exists feedback_tenant_update on public.feedback;
drop policy if exists msg_logs_tenant_select on public.message_logs;
drop policy if exists msg_logs_tenant_insert on public.message_logs;
drop policy if exists msg_logs_tenant_update on public.message_logs;

-- Clinics RLS: members can only read their own active org's clinic row
create policy clinics_select_own_org on public.clinics
  for select
  using (clerk_org_id = public.clerk_org_id());

-- Patients RLS
create policy patients_tenant_select on public.patients
  for select
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy patients_tenant_insert on public.patients
  for insert
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy patients_tenant_update on public.patients
  for update
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  )
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

-- Visits & Recalls RLS
create policy visits_tenant_select on public.visits_and_recalls
  for select
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy visits_tenant_insert on public.visits_and_recalls
  for insert
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy visits_tenant_update on public.visits_and_recalls
  for update
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  )
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

-- Consents RLS
create policy consents_tenant_select on public.consents
  for select
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy consents_tenant_insert on public.consents
  for insert
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy consents_tenant_update on public.consents
  for update
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  )
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

-- Feedback RLS
create policy feedback_tenant_select on public.feedback
  for select
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy feedback_tenant_insert on public.feedback
  for insert
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy feedback_tenant_update on public.feedback
  for update
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  )
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

-- Message Logs RLS
create policy msg_logs_tenant_select on public.message_logs
  for select
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy msg_logs_tenant_insert on public.message_logs
  for insert
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

create policy msg_logs_tenant_update on public.message_logs
  for update
  using (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  )
  with check (
    clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())
  );

-- Private Storage Bucket for Consent PDFs (public = false)
insert into storage.buckets (id, name, public)
values ('consent-pdfs', 'consent-pdfs', false)
on conflict (id) do nothing;
