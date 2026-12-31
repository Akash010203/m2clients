-- Clinic Recall, Zero-OTP Consent & Smart Review OS
-- Migration: 002_static_qr_and_niches.sql
-- Safe, backward-compatible extension for Static QR Reviews (/r/[slug]) and Multi-Niche Support (gym, salon, cafe)

-- 1. Extend clinics table with optional public slug and expanded specialties
alter table public.clinics
  add column if not exists slug text;

-- Ensure unique slug constraint
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'clinics_slug_key'
      and conrelid = 'public.clinics'::regclass
  ) then
    alter table public.clinics
      add constraint clinics_slug_key unique (slug);
  end if;
end $$;

-- Enforce lowercase alphanumeric + hyphens slug format (allows NULL for legacy clinics)
alter table public.clinics
  drop constraint if exists clinics_slug_format_check;

alter table public.clinics
  add constraint clinics_slug_format_check
  check (slug is null or slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');

create index if not exists idx_clinics_slug
  on public.clinics (slug)
  where slug is not null;

-- Drop old specialty check constraint and recreate with gym, salon, cafe
alter table public.clinics
  drop constraint if exists clinics_specialty_check;

alter table public.clinics
  add constraint clinics_specialty_check
  check (specialty in ('dental', 'vet', 'physio', 'gym', 'salon', 'cafe'));

-- 2. Extend feedback table to allow walk-in static QR reviews without visit_id or patient_id
alter table public.feedback
  alter column visit_id drop not null;

alter table public.feedback
  alter column patient_id drop not null;

alter table public.feedback
  add column if not exists source text not null default 'visit_link';

alter table public.feedback
  drop constraint if exists feedback_source_check;

alter table public.feedback
  add constraint feedback_source_check
  check (source in ('visit_link', 'static_qr'));

alter table public.feedback
  add column if not exists customer_name text;

alter table public.feedback
  add column if not exists customer_phone text;

alter table public.feedback
  add column if not exists table_or_ref text;

alter table public.feedback
  add column if not exists submitter_hash text;

create index if not exists idx_feedback_ratelimit
  on public.feedback (clinic_id, submitter_hash, created_at desc)
  where submitter_hash is not null;
