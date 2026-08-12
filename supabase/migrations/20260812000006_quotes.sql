-- Quotes and quote items, with human-readable quote numbers.

create type public.quote_type as enum ('rental', 'sale', 'custom_build', 'general');
create type public.quote_status as enum (
  'draft', 'requested', 'preparing', 'sent', 'viewed',
  'accepted', 'rejected', 'expired', 'converted'
);

create sequence public.quote_number_seq;

-- Generates readable quote numbers, e.g. Q-2026-000001.
create or replace function public.generate_quote_number()
returns text
language sql
volatile
set search_path = public
as $$
  select 'Q-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.quote_number_seq')::text, 6, '0');
$$;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number text not null unique default public.generate_quote_number(),
  customer_id uuid references public.customers (id) on delete set null,
  lead_id uuid references public.leads (id) on delete set null,
  location_id uuid not null references public.locations (id),
  quote_type public.quote_type not null default 'rental',
  trailer_id uuid references public.trailers (id) on delete set null,

  requested_start_date date,
  requested_end_date date,

  subtotal numeric(12, 2) not null default 0,
  discount_total numeric(12, 2) not null default 0,
  tax_total numeric(12, 2) not null default 0,
  fees_total numeric(12, 2) not null default 0,
  deposit_amount numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,

  status public.quote_status not null default 'requested',

  expires_at timestamptz,
  customer_message text,
  internal_notes text,

  zoho_deal_id text,
  zoho_estimate_id text,
  zoho_quote_id text,

  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz,
  viewed_at timestamptz,
  accepted_at timestamptz,
  rejected_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint quotes_date_range_check check (
    requested_start_date is null or requested_end_date is null
    or requested_end_date >= requested_start_date
  )
);

create index idx_quotes_customer_id on public.quotes (customer_id) where customer_id is not null;
create index idx_quotes_lead_id on public.quotes (lead_id) where lead_id is not null;
create index idx_quotes_trailer_id on public.quotes (trailer_id) where trailer_id is not null;
create index idx_quotes_status on public.quotes (status);
create index idx_quotes_quote_type on public.quotes (quote_type);
create index idx_quotes_created_at on public.quotes (created_at desc);

create trigger set_quotes_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  item_type text not null default 'rental' check (item_type in ('rental', 'sale', 'fee', 'delivery', 'equipment', 'discount', 'custom_build', 'other')),
  trailer_id uuid references public.trailers (id) on delete set null,
  description text not null,
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  unit_price numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  tax numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_quote_items_quote_id on public.quote_items (quote_id, sort_order);

create trigger set_quote_items_updated_at
  before update on public.quote_items
  for each row execute function public.set_updated_at();
