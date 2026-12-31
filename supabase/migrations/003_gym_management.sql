-- Clinic Recall & Multi-Niche OS
-- Migration: 003_gym_management.sql
-- Complete Gym Management System (inspired by lubusIN/gymie) scoped strictly to clinic_id (Clerk Org RLS).
-- Additive & idempotent: does NOT alter existing clinic/salon/cafe tables.

-- 1. Gym Services (Gym Floor, Cardio, CrossFit, Zumba, Personal Training, Locker, etc.)
create table if not exists public.gym_services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Membership Plans
create table if not exists public.gym_plans (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  service_id uuid references public.gym_services(id) on delete set null,
  code text,
  name text not null,
  duration_days integer not null check (duration_days > 0),
  fee_inr numeric(12, 2) not null check (fee_inr >= 0),
  admission_fee_inr numeric(12, 2) not null default 0 check (admission_fee_inr >= 0),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Gym Members
create table if not exists public.gym_members (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  member_code text not null,
  name text not null,
  phone text not null,
  email text,
  emergency_contact text,
  health_issue text,
  gender text check (gender in ('male', 'female', 'other')),
  dob date,
  address text,
  city text,
  goal text default 'fitness',
  source text default 'walk_in',
  status text not null default 'active' check (status in ('active', 'inactive', 'frozen')),
  photo_url text,
  joined_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (clinic_id, member_code),
  unique (clinic_id, phone)
);

-- 4. Subscriptions
create table if not exists public.gym_subscriptions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  member_id uuid not null references public.gym_members(id) on delete cascade,
  plan_id uuid references public.gym_plans(id) on delete set null,
  plan_name text not null,
  renewed_from_id uuid references public.gym_subscriptions(id) on delete set null,
  start_date date not null,
  end_date date not null,
  status text not null default 'ongoing' check (status in ('upcoming', 'ongoing', 'expiring', 'expired', 'renewed', 'frozen')),
  created_at timestamptz not null default now()
);

-- 5. Invoices
create table if not exists public.gym_invoices (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  member_id uuid not null references public.gym_members(id) on delete cascade,
  subscription_id uuid unique references public.gym_subscriptions(id) on delete set null,
  number text not null,
  issue_date date not null default current_date,
  due_date date,
  subtotal numeric(12, 2) not null default 0,
  discount_amount numeric(12, 2) not null default 0,
  discount_note text,
  tax_amount numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  paid_amount numeric(12, 2) not null default 0,
  due_amount numeric(12, 2) not null default 0,
  status text not null default 'issued' check (status in ('issued', 'partial', 'paid', 'overdue', 'refund', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (clinic_id, number)
);

-- 6. Invoice Payment Transactions (supports partial & multi-mode payments)
create table if not exists public.gym_invoice_transactions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  invoice_id uuid not null references public.gym_invoices(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null default 'upi' check (method in ('cash', 'upi', 'card', 'bank_transfer')),
  reference_no text,
  notes text,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 7. Enquiries / Leads CRM
create table if not exists public.gym_enquiries (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  phone text not null,
  email text,
  gender text check (gender in ('male', 'female', 'other')),
  goal text default 'fitness',
  source text default 'walk_in',
  interested_plan_id uuid references public.gym_plans(id) on delete set null,
  enquiry_date date not null default current_date,
  start_by date,
  status text not null default 'lead' check (status in ('lead', 'trial', 'converted', 'lost')),
  converted_member_id uuid references public.gym_members(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

-- 8. Enquiry Follow-ups
create table if not exists public.gym_follow_ups (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  enquiry_id uuid not null references public.gym_enquiries(id) on delete cascade,
  due_date date not null,
  method text not null default 'call' check (method in ('call', 'whatsapp', 'walk_in')),
  outcome text,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

-- 9. Member Daily Attendance Check-ins
create table if not exists public.gym_attendances (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  member_id uuid not null references public.gym_members(id) on delete cascade,
  subscription_id uuid references public.gym_subscriptions(id) on delete set null,
  visited_on date not null default current_date,
  checked_in_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (member_id, visited_on)
);

-- 10. Expenses Ledger
create table if not exists public.gym_expenses (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  category text not null default 'General',
  vendor text,
  amount numeric(12, 2) not null check (amount >= 0),
  expense_date date not null default current_date,
  due_date date,
  payment_method text not null default 'upi' check (payment_method in ('cash', 'upi', 'card', 'bank_transfer')),
  status text not null default 'pending' check (status in ('pending', 'paid', 'overdue')),
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

-- 11. Staff & Trainers
create table if not exists public.gym_staff (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  phone text not null,
  role text not null default 'trainer' check (role in ('trainer', 'manager', 'receptionist', 'cleaner')),
  shift text,
  monthly_salary numeric(12, 2) not null default 0 check (monthly_salary >= 0),
  joined_on date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 12. Staff Daily Attendance
create table if not exists public.gym_staff_attendances (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  staff_id uuid not null references public.gym_staff(id) on delete cascade,
  work_date date not null default current_date,
  checked_in_at timestamptz not null default now(),
  checked_out_at timestamptz,
  status text not null default 'present' check (status in ('present', 'late', 'half_day', 'absent')),
  created_at timestamptz not null default now(),
  unique (staff_id, work_date)
);

-- 13. Staff Leave Requests
create table if not exists public.gym_staff_leaves (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  staff_id uuid not null references public.gym_staff(id) on delete cascade,
  leave_type text not null default 'casual' check (leave_type in ('casual', 'sick', 'paid', 'unpaid')),
  start_date date not null,
  end_date date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- 14. Gym Operational Settings
create table if not exists public.gym_settings (
  clinic_id uuid primary key references public.clinics(id) on delete cascade,
  invoice_prefix text not null default 'INV',
  gst_percent numeric(5, 2) not null default 0 check (gst_percent >= 0 and gst_percent <= 28),
  expiring_soon_days integer not null default 7 check (expiring_soon_days between 1 and 60),
  inactive_member_days integer not null default 7 check (inactive_member_days between 2 and 60),
  gym_timings text default 'Mon-Sat 6 AM - 10 PM, Sun 7 AM - 12 PM',
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_gym_members_clinic_status on public.gym_members (clinic_id, status);
create index if not exists idx_gym_subs_clinic_end on public.gym_subscriptions (clinic_id, status, end_date);
create index if not exists idx_gym_invoices_clinic_status on public.gym_invoices (clinic_id, status, issue_date);
create index if not exists idx_gym_tx_invoice on public.gym_invoice_transactions (invoice_id, paid_at desc);
create index if not exists idx_gym_enquiries_clinic_status on public.gym_enquiries (clinic_id, status);
create index if not exists idx_gym_followups_due on public.gym_follow_ups (clinic_id, done, due_date);
create index if not exists idx_gym_attendance_date on public.gym_attendances (clinic_id, visited_on desc);
create index if not exists idx_gym_expenses_clinic_date on public.gym_expenses (clinic_id, status, expense_date desc);
create index if not exists idx_gym_staff_att_date on public.gym_staff_attendances (clinic_id, work_date desc);
create index if not exists idx_gym_staff_leaves_status on public.gym_staff_leaves (clinic_id, status);

-- Enable RLS & tenant-scoped policies on all 14 gym tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'gym_services',
    'gym_plans',
    'gym_members',
    'gym_subscriptions',
    'gym_invoices',
    'gym_invoice_transactions',
    'gym_enquiries',
    'gym_follow_ups',
    'gym_attendances',
    'gym_expenses',
    'gym_staff',
    'gym_staff_attendances',
    'gym_staff_leaves',
    'gym_settings'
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
