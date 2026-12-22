-- SheetLux schema. Applied once, in order. Safe to run on an empty project.
create extension if not exists pgcrypto;

-- ---------- enums ----------
create type app_role as enum ('buyer', 'merchant', 'admin');
create type application_status as enum ('pending', 'needs_info', 'approved', 'rejected', 'suspended');
create type order_status as enum (
  'pending', 'accepted', 'queued', 'processing', 'printing', 'completed',
  'ready_for_collection', 'collected', 'rejected', 'cancelled', 'failed',
  'refund_pending', 'refunded'
);
create type payment_status as enum ('pending', 'paid', 'failed', 'refunded', 'cancelled');
create type payment_method as enum ('online', 'cash_at_store');
create type print_job_status as enum ('queued', 'claimed', 'downloading', 'rendered', 'spooled', 'printing', 'completed', 'failed', 'cancelled');
create type commission_type as enum ('percentage', 'fixed', 'hybrid');

-- ---------- identity ----------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- ---------- merchants ----------
create table merchant_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status application_status not null default 'pending',
  full_name text not null,
  email text not null,
  phone text not null,
  store_name text not null,
  store_description text,
  store_category text,
  store_phone text,
  store_email text,
  logo_url text,
  cover_url text,
  country text not null default 'India',
  state text,
  district text,
  city text not null,
  area text,
  pincode text not null,
  address_line text not null,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  opening_hours jsonb not null default '{}'::jsonb,
  working_days int[] not null default '{1,2,3,4,5,6}',
  services text[] not null default '{}',
  paper_sizes text[] not null default '{A4}',
  printer_count int not null default 1,
  rejected_reason text,
  admin_note text,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index merchant_applications_user_idx on merchant_applications (user_id);
create index merchant_applications_status_idx on merchant_applications (status, created_at desc);

create table shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id),
  application_id uuid references merchant_applications (id),
  name text not null,
  slug text not null unique,
  description text,
  category text,
  contact_phone text,
  contact_email text,
  logo_url text,
  cover_url text,
  country text not null default 'India',
  state text,
  district text,
  city text not null,
  area text,
  pincode text not null,
  address_line text not null,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  opening_hours jsonb not null default '{}'::jsonb,
  working_days int[] not null default '{1,2,3,4,5,6}',
  services text[] not null default '{}',
  paper_sizes text[] not null default '{A4}',
  operational_status text not null default 'open' check (operational_status in ('open', 'paused', 'closed')),
  is_public boolean not null default true,
  commission_override_percent numeric(5, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shops_public_idx on shops (is_public, city, created_at desc);
create index shops_owner_idx on shops (owner_id);

create table shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);
create index shop_members_user_idx on shop_members (user_id);

create table shop_price_rules (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  paper_size text not null check (paper_size in ('A4', 'A3', 'A5', 'Letter')),
  colour text not null check (colour in ('bw', 'colour')),
  sides text not null check (sides in ('single', 'double')),
  price_paise bigint not null check (price_paise >= 0 and price_paise <= 100000),
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (shop_id, paper_size, colour, sides)
);
create index shop_price_rules_shop_idx on shop_price_rules (shop_id);

create table shop_services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  key text not null,
  label text not null,
  unit text not null default 'per_sheet' check (unit in ('per_sheet', 'per_copy', 'per_order')),
  price_paise bigint not null default 0 check (price_paise >= 0),
  is_active boolean not null default true,
  unique (shop_id, key)
);

-- ---------- orders ----------
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  buyer_id uuid not null references auth.users (id),
  shop_id uuid not null references shops (id),
  status order_status not null default 'pending',
  currency text not null default 'INR',
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  services_paise bigint not null default 0 check (services_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  commission_paise bigint not null default 0 check (commission_paise >= 0),
  merchant_paise bigint not null default 0 check (merchant_paise >= 0),
  payment_method payment_method not null,
  payment_status payment_status not null default 'pending',
  commission_rule jsonb not null default '{}'::jsonb,
  price_snapshot jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_buyer_idx on orders (buyer_id, created_at desc);
create index orders_shop_idx on orders (shop_id, created_at desc);
create index orders_status_idx on orders (status, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  file_name text not null,
  page_count int not null check (page_count > 0),
  selected_pages int,
  copies int not null check (copies between 1 and 5000),
  paper_size text not null,
  colour text not null,
  sides text not null,
  page_layout int not null default 1 check (page_layout in (1, 2, 4, 6, 9)),
  orientation text not null default 'portrait' check (orientation in ('portrait', 'landscape')),
  unit_price_paise bigint not null,
  sheets int not null,
  amount_paise bigint not null,
  config jsonb not null default '{}'::jsonb
);
create index order_items_order_idx on order_items (order_id);

create table order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  size_bytes bigint not null,
  mime_type text not null,
  checksum text,
  page_count int not null default 1,
  created_at timestamptz not null default now()
);
create index order_files_order_idx on order_files (order_id);

create table order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  from_status order_status,
  to_status order_status not null,
  actor_id uuid references auth.users (id),
  note text,
  created_at timestamptz not null default now()
);
create index order_history_order_idx on order_status_history (order_id, created_at);

-- ---------- payments ----------
create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  provider text not null default 'cashfree',
  provider_order_id text,
  provider_payment_id text unique,
  amount_paise bigint not null check (amount_paise >= 0),
  currency text not null default 'INR',
  status payment_status not null default 'pending',
  method text,
  receipt text,
  failure_reason text,
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on payments (order_id);
create index payments_provider_order_idx on payments (provider_order_id);

create table payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cashfree',
  event_id text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ---------- platform ----------
create table platform_settings (
  id boolean primary key default true check (id),
  maintenance_mode boolean not null default false,
  online_payment_enabled boolean not null default false,
  cash_at_store_enabled boolean not null default true,
  commission_type commission_type not null default 'percentage',
  commission_percent numeric(5, 2) not null default 5 check (commission_percent between 0 and 100),
  monthly_fee_paise bigint not null default 0 check (monthly_fee_paise >= 0),
  support_email text not null default 'support@sheetlux.in',
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
insert into platform_settings (id) values (true) on conflict do nothing;

create table commission_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type commission_type not null,
  percent numeric(5, 2) not null default 0 check (percent between 0 and 100),
  monthly_fee_paise bigint not null default 0,
  shop_id uuid references shops (id) on delete cascade,
  effective_from timestamptz not null default now(),
  is_active boolean not null default true,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);
create index commission_rules_shop_idx on commission_rules (shop_id, effective_from desc);

create table commission_ledger (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders (id) on delete cascade,
  shop_id uuid not null references shops (id),
  gross_paise bigint not null,
  commission_paise bigint not null,
  merchant_paise bigint not null,
  rule_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'settled', 'reversed')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index commission_ledger_shop_idx on commission_ledger (shop_id, created_at desc);

create table monthly_statements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  period date not null,
  gross_paise bigint not null default 0,
  commission_paise bigint not null default 0,
  fixed_fee_paise bigint not null default 0,
  adjustments_paise bigint not null default 0,
  payable_paise bigint not null default 0,
  status text not null default 'open' check (status in ('open', 'finalized', 'paid')),
  generated_at timestamptz not null default now(),
  unique (shop_id, period)
);

-- ---------- devices and print queue ----------
create table print_devices (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  name text not null,
  device_uid text not null unique,
  token_hash text not null,
  status text not null default 'offline' check (status in ('online', 'offline')),
  agent_version text,
  last_seen_at timestamptz,
  paired_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index print_devices_shop_idx on print_devices (shop_id);

create table device_pairing_codes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  code text not null unique,
  created_by uuid not null references auth.users (id),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table printers (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references print_devices (id) on delete cascade,
  name text not null,
  model text,
  driver text,
  capabilities jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (device_id, name)
);

create table print_jobs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  shop_id uuid not null references shops (id),
  device_id uuid references print_devices (id),
  status print_job_status not null default 'queued',
  attempts int not null default 0,
  claimed_at timestamptz,
  spooled_at timestamptz,
  completed_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index print_jobs_queue_idx on print_jobs (status, created_at);
create index print_jobs_shop_idx on print_jobs (shop_id, created_at desc);
create index print_jobs_order_idx on print_jobs (order_id);

-- ---------- notifications and audit ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  shop_id uuid references shops (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);
create index notifications_shop_idx on notifications (shop_id, created_at desc);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id),
  action text not null,
  entity text not null,
  entity_id uuid,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs (created_at desc);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders (id) on delete cascade,
  shop_id uuid not null references shops (id) on delete cascade,
  buyer_id uuid not null references auth.users (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create index reviews_shop_idx on reviews (shop_id, created_at desc);

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents', 'documents', false, 20971520,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;
