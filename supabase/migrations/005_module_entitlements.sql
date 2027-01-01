-- Clinic Recall & Multi-Niche OS
-- Migration: 005_module_entitlements.sql
-- Independent per-business feature switches controlled manually in Founder Admin:
--   - messaging_enabled: Recalls, 2-hr Google reviews, zero-OTP consents, WhatsApp (or Cafe Table QR)
--   - management_enabled: Full Management OS (/gym for Gym, /clinic for Dental & Vet)
-- Additive & idempotent.

alter table public.clinics
  add column if not exists messaging_enabled boolean not null default true,
  add column if not exists management_enabled boolean not null default false;

-- Backfill existing Dental, Vet, and Gym accounts so their current OS remains active.
update public.clinics
set management_enabled = true
where specialty in ('dental', 'vet', 'gym')
  and management_enabled = false;
