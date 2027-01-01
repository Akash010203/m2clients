-- Clinic Recall & Multi-Niche OS
-- Migration: 006_cafe_pos_and_cashier.sql
-- Cafe 3-Module Suite (strictly scoped to clinic_id via Clerk Org RLS):
--   1. Reviews & Table QR (already built, messaging_enabled)
--   2. Cafe POS, Menu, Tables, KDS & Loyalty (inspired by R204570/Cafe-POS, management_enabled)
--   3. Cashier Shifts, Cash Drawer In/Out, Payments, Refunds & Receipts (cashier_enabled)
-- Additive & idempotent.

alter table public.clinics
  add column if not exists cashier_enabled boolean not null default false;

update public.clinics
set management_enabled = true,
    cashier_enabled = true
where specialty = 'cafe'
  and management_enabled = false
  and cashier_enabled = false;

-- 1. Menu Products (Categories + Price + Stock)
create table if not exists public.cafe_products (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  sku text,
  name text not null,
  category text not null default 'Coffee',
  price_inr numeric(12, 2) not null check (price_inr > 0),
  stock_qty integer not null default 50 check (stock_qty >= 0),
  is_veg boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Floors & Tables
create table if not exists public.cafe_tables (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  zone text not null default 'Main Floor',
  label text not null,
  capacity integer not null default 4 check (capacity between 1 and 24),
  status text not null default 'available' check (status in ('available', 'occupied', 'reserved')),
  created_at timestamptz not null default now(),
  unique (clinic_id, label)
);

-- 3. Loyalty Customers (Phone-based Earn 10% XOR Redeem 1 pt = ₹1)
create table if not exists public.cafe_customers (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  phone text not null,
  name text not null,
  loyalty_points integer not null default 0 check (loyalty_points >= 0),
  total_spent numeric(12, 2) not null default 0 check (total_spent >= 0),
  visit_count integer not null default 0 check (visit_count >= 0),
  created_at timestamptz not null default now(),
  unique (clinic_id, phone)
);

-- 4. Orders (POS + KDS + Server-Authoritative CGST 9% / SGST 9% + Loyalty)
create table if not exists public.cafe_orders (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  order_number text not null,
  table_id uuid references public.cafe_tables(id) on delete set null,
  table_label text,
  order_type text not null default 'dine_in' check (order_type in ('dine_in', 'takeaway')),
  customer_id uuid references public.cafe_customers(id) on delete set null,
  customer_name text,
  customer_phone text,
  kitchen_status text not null default 'pending' check (kitchen_status in ('pending', 'preparing', 'ready', 'served', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded')),
  payment_method text check (payment_method in ('cash', 'upi', 'card', 'split')),
  subtotal numeric(12, 2) not null default 0,
  discount_amount numeric(12, 2) not null default 0,
  points_redeemed integer not null default 0,
  points_earned integer not null default 0,
  gst_rate numeric(5, 2) not null default 18,
  cgst_amount numeric(12, 2) not null default 0,
  sgst_amount numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  amount_tendered numeric(12, 2) not null default 0,
  change_due numeric(12, 2) not null default 0,
  cash_paid numeric(12, 2) not null default 0,
  upi_paid numeric(12, 2) not null default 0,
  card_paid numeric(12, 2) not null default 0,
  notes text,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (clinic_id, order_number)
);

-- 5. Order Items
create table if not exists public.cafe_order_items (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  order_id uuid not null references public.cafe_orders(id) on delete cascade,
  product_id uuid references public.cafe_products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12, 2) not null,
  quantity integer not null check (quantity > 0),
  line_total numeric(12, 2) not null
);

-- 6. Cashier Register Shifts (Open Float → Cash In/Out → Close Count / Z-Report)
create table if not exists public.cafe_cash_shifts (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  cashier_name text not null default 'Cashier',
  status text not null default 'open' check (status in ('open', 'closed')),
  opening_float numeric(12, 2) not null default 0 check (opening_float >= 0),
  closing_counted numeric(12, 2),
  expected_cash numeric(12, 2),
  variance numeric(12, 2),
  notes text,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

-- 7. Cashier Drawer Entries (Manual Cash In / Cash Out / Petty Expense)
create table if not exists public.cafe_drawer_entries (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  shift_id uuid not null references public.cafe_cash_shifts(id) on delete cascade,
  entry_type text not null check (entry_type in ('cash_in', 'cash_out')),
  amount numeric(12, 2) not null check (amount > 0),
  reason text not null,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_cafe_products_clinic on public.cafe_products (clinic_id, is_active);
create index if not exists idx_cafe_orders_clinic_created on public.cafe_orders (clinic_id, created_at desc);
create index if not exists idx_cafe_orders_kds on public.cafe_orders (clinic_id, kitchen_status);
create index if not exists idx_cafe_order_items_order on public.cafe_order_items (order_id);
create index if not exists idx_cafe_shifts_clinic on public.cafe_cash_shifts (clinic_id, opened_at desc);
create index if not exists idx_cafe_drawer_shift on public.cafe_drawer_entries (shift_id, created_at desc);

-- Enable RLS & tenant-scoped policies on all 7 Cafe POS & Cashier tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'cafe_products',
    'cafe_tables',
    'cafe_customers',
    'cafe_orders',
    'cafe_order_items',
    'cafe_cash_shifts',
    'cafe_drawer_entries'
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
