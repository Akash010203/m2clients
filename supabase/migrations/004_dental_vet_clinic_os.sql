-- Clinic Recall & Multi-Niche OS
-- Migration: 004_dental_vet_clinic_os.sql
-- Dental & Veterinary Clinic Management OS (inspired by kienmarkdo/Dental-Clinic-Management-System)
-- Strictly scoped to clinic_id via Clerk Org RLS.
-- Additive & idempotent: does NOT alter existing tables or gym/cafe tables.

-- 1. Doctors & Clinic Staff (Dentists, Hygienists, Vets, Vet Techs, Receptionists, Branch Managers)
create table if not exists public.dc_staff (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  phone text not null,
  email text,
  role text not null default 'doctor' check (role in ('doctor', 'hygienist', 'vet_tech', 'receptionist', 'manager')),
  specialization text,
  branch_city text,
  default_room text,
  annual_salary numeric(12, 2) not null default 0 check (annual_salary >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Clinic Procedure Codes & Fee Schedule (DCMS Procedure_codes + Fee_charge)
create table if not exists public.dc_procedures (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  code text not null,
  name text not null,
  category text not null default 'general',
  default_fee numeric(12, 2) not null default 0 check (default_fee >= 0),
  duration_mins integer not null default 30 check (duration_mins between 5 and 480),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (clinic_id, code)
);

-- 3. Extended Patient / Pet Profiles (minor guardian/rep for Dental <15y, pet details for Vet)
create table if not exists public.dc_patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_code text not null,
  name text not null,
  phone text not null,
  email text,
  gender text check (gender in ('male', 'female', 'other')),
  dob date,
  address text,
  allergies text,
  medical_history text,
  insurance_company text,
  insurance_policy_no text,
  -- Dental minor guardian / representative (DCMS Representative type)
  rep_name text,
  rep_phone text,
  rep_relation text,
  -- Vet-only pet details
  pet_name text,
  pet_species text,
  pet_breed text,
  pet_weight_kg numeric(6, 2),
  created_at timestamptz not null default now(),
  unique (clinic_id, patient_code),
  unique (clinic_id, phone)
);

-- 4. Appointments & Room/Chair Scheduling
create table if not exists public.dc_appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.dc_patients(id) on delete cascade,
  doctor_id uuid references public.dc_staff(id) on delete set null,
  appointment_date date not null default current_date,
  start_time text not null default '10:00',
  end_time text not null default '10:30',
  room text not null default 'Room 1',
  procedure_type text not null,
  status text not null default 'booked' check (status in ('booked', 'completed', 'cancelled', 'no_show')),
  penalty_fee numeric(12, 2) not null default 0 check (penalty_fee >= 0),
  notes text,
  created_at timestamptz not null default now()
);

-- 5. Treatments, Diagnoses, Progress Notes & Tooth/Exam Chart (DCMS Treatment + Patient_records)
create table if not exists public.dc_treatments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.dc_patients(id) on delete cascade,
  appointment_id uuid references public.dc_appointments(id) on delete set null,
  doctor_id uuid references public.dc_staff(id) on delete set null,
  treatment_type text not null,
  tooth_or_area text,
  symptoms text,
  medication text,
  comments text,
  treated_on date not null default current_date,
  created_at timestamptz not null default now()
);

-- 6. Split Patient / Insurance Invoices (DCMS Invoice + Appointment_procedure + Patient_billing)
create table if not exists public.dc_invoices (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.dc_patients(id) on delete cascade,
  appointment_id uuid references public.dc_appointments(id) on delete set null,
  number text not null,
  issue_date date not null default current_date,
  item_summary text not null,
  subtotal numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  penalty numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  patient_charge numeric(12, 2) not null default 0,
  insurance_charge numeric(12, 2) not null default 0,
  paid_amount numeric(12, 2) not null default 0,
  due_amount numeric(12, 2) not null default 0,
  status text not null default 'issued' check (status in ('issued', 'partial', 'paid', 'overdue', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (clinic_id, number)
);

-- 7. Payment Transactions (UPI, Cash, Card, Bank Transfer, Insurance)
create table if not exists public.dc_payments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  invoice_id uuid not null references public.dc_invoices(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null default 'upi' check (method in ('cash', 'upi', 'card', 'bank_transfer', 'insurance')),
  reference_no text,
  notes text,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 8. Insurance Claims Tracker (DCMS Insurance_claim)
create table if not exists public.dc_insurance_claims (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  invoice_id uuid not null references public.dc_invoices(id) on delete cascade,
  patient_id uuid not null references public.dc_patients(id) on delete cascade,
  insurance_company text not null,
  plan_number text not null,
  coverage_amount numeric(12, 2) not null check (coverage_amount >= 0),
  status text not null default 'submitted' check (status in ('draft', 'submitted', 'approved', 'rejected', 'settled')),
  notes text,
  created_at timestamptz not null default now()
);

-- 9. Quality Reviews (DCMS Professionalism, Communication, Cleanliness)
create table if not exists public.dc_reviews (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_name text,
  doctor_name text not null,
  procedure_name text,
  professionalism integer not null check (professionalism between 1 and 5),
  communication integer not null check (communication between 1 and 5),
  cleanliness integer not null check (cleanliness between 1 and 5),
  comment text,
  reviewed_on date not null default current_date,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_dc_patients_clinic_phone on public.dc_patients (clinic_id, phone);
create index if not exists idx_dc_appts_clinic_date on public.dc_appointments (clinic_id, appointment_date desc, status);
create index if not exists idx_dc_treatments_patient on public.dc_treatments (clinic_id, patient_id, treated_on desc);
create index if not exists idx_dc_invoices_clinic_status on public.dc_invoices (clinic_id, status, issue_date desc);
create index if not exists idx_dc_payments_invoice on public.dc_payments (invoice_id, paid_at desc);
create index if not exists idx_dc_claims_clinic_status on public.dc_insurance_claims (clinic_id, status);
create index if not exists idx_dc_reviews_clinic_date on public.dc_reviews (clinic_id, reviewed_on desc);

-- Enable RLS & tenant-scoped policies on all 9 Dental/Vet Clinic OS tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'dc_staff',
    'dc_procedures',
    'dc_patients',
    'dc_appointments',
    'dc_treatments',
    'dc_invoices',
    'dc_payments',
    'dc_insurance_claims',
    'dc_reviews'
  ]
  loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists %I_select on public.%I;', tbl, tbl);
    execute format('drop policy if exists %I_insert on public.%I;', tbl, tbl);
    execute format('drop policy if exists %I_update on public.%I;', tbl, tbl);
    execute format('drop policy if exists %I_delete on public.%I;', tbl, tbl);

    execute format(
      'create policy %I_select on public.%I for select using (clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id()));',
      tbl, tbl
    );
    execute format(
      'create policy %I_insert on public.%I for insert with check (clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id()));',
      tbl, tbl
    );
    execute format(
      'create policy %I_update on public.%I for update using (clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id())) with check (clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id()));',
      tbl, tbl
    );
    execute format(
      'create policy %I_delete on public.%I for delete using (clinic_id in (select id from public.clinics where clerk_org_id = public.clerk_org_id()));',
      tbl, tbl
    );
  end loop;
end $$;
