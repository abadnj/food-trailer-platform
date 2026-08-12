-- Customers, customer addresses/contacts, leads and lead activities.

create type public.customer_type as enum ('individual', 'business');
create type public.customer_status as enum ('lead', 'active', 'inactive', 'blocked', 'archived');
create type public.sync_status as enum ('not_synced', 'pending', 'synced', 'error');
create type public.lead_type as enum ('rental', 'trailer_sale', 'custom_build', 'general');
create type public.lead_status as enum ('new', 'contacted', 'qualified', 'unqualified', 'converted', 'lost');
create type public.lead_source as enum (
  'website', 'facebook', 'instagram', 'phone', 'sms', 'referral',
  'organic', 'paid_search', 'direct', 'walk_in', 'other'
);
create type public.lead_activity_type as enum ('call', 'sms', 'email', 'note', 'follow_up', 'status_change');

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users (id) on delete set null,
  customer_type public.customer_type not null default 'individual',
  first_name text,
  last_name text,
  company_name text,
  email text,
  normalized_email text generated always as (public.normalize_email(email)) stored,
  phone text,
  normalized_phone text generated always as (public.normalize_phone(phone)) stored,
  secondary_phone text,
  preferred_contact_method text check (preferred_contact_method in ('email', 'phone', 'sms')),
  preferred_language text default 'en',
  status public.customer_status not null default 'lead',
  source text,
  lead_source public.lead_source,
  internal_notes text,

  zoho_contact_id text,
  zoho_account_id text,
  zoho_books_customer_id text,
  stripe_customer_id text,
  quo_contact_id text,
  meta_lead_id text,

  sync_status public.sync_status not null default 'not_synced',
  last_synced_at timestamptz,
  last_sync_error text,

  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  constraint customers_identity_check check (
    first_name is not null or last_name is not null or company_name is not null or email is not null
  )
);

create index idx_customers_normalized_email on public.customers (normalized_email) where normalized_email is not null;
create index idx_customers_normalized_phone on public.customers (normalized_phone) where normalized_phone is not null;
create index idx_customers_status on public.customers (status);
create index idx_customers_auth_user_id on public.customers (auth_user_id) where auth_user_id is not null;
create index idx_customers_created_at on public.customers (created_at desc);

create trigger set_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  address_type text not null default 'other' check (address_type in ('billing', 'delivery', 'business', 'home', 'event', 'other')),
  label text,
  address_line_1 text not null,
  address_line_2 text,
  city text,
  state text,
  postal_code text,
  country text default 'US',
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_customer_addresses_customer_id on public.customer_addresses (customer_id);

create trigger set_customer_addresses_updated_at
  before update on public.customer_addresses
  for each row execute function public.set_updated_at();

create table public.customer_contacts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  first_name text not null,
  last_name text,
  title text,
  email text,
  phone text,
  is_primary boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_customer_contacts_customer_id on public.customer_contacts (customer_id);

create trigger set_customer_contacts_updated_at
  before update on public.customer_contacts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  first_name text,
  last_name text,
  company_name text,
  email text,
  normalized_email text generated always as (public.normalize_email(email)) stored,
  phone text,
  normalized_phone text generated always as (public.normalize_phone(phone)) stored,
  lead_type public.lead_type not null default 'general',
  lead_source public.lead_source not null default 'website',
  campaign text,
  medium text,
  content text,
  term text,
  landing_page text,
  referral_url text,
  message text,
  status public.lead_status not null default 'new',
  assigned_to uuid references auth.users (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,

  zoho_lead_id text,
  meta_lead_id text,

  sync_status public.sync_status not null default 'not_synced',
  last_synced_at timestamptz,
  last_sync_error text,

  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_leads_status on public.leads (status);
create index idx_leads_lead_type on public.leads (lead_type);
create index idx_leads_lead_source on public.leads (lead_source);
create index idx_leads_assigned_to on public.leads (assigned_to) where assigned_to is not null;
create index idx_leads_customer_id on public.leads (customer_id) where customer_id is not null;
create index idx_leads_normalized_email on public.leads (normalized_email) where normalized_email is not null;
create index idx_leads_normalized_phone on public.leads (normalized_phone) where normalized_phone is not null;
create index idx_leads_created_at on public.leads (created_at desc);

create trigger set_leads_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  activity_type public.lead_activity_type not null,
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_lead_activities_lead_id on public.lead_activities (lead_id, created_at desc);
