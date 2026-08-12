-- Availability blocks + availability function, pricing rules, fees, mileage, delivery zones.

create type public.availability_block_type as enum (
  'reservation', 'confirmed_rental', 'maintenance', 'inspection', 'cleaning',
  'transportation', 'internal_hold', 'owner_hold', 'unavailable'
);
create type public.availability_block_status as enum ('active', 'cancelled', 'expired');

-- ---------------------------------------------------------------------------
-- Availability blocks
-- ---------------------------------------------------------------------------
create table public.trailer_availability_blocks (
  id uuid primary key default gen_random_uuid(),
  trailer_id uuid not null references public.trailers (id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  block_type public.availability_block_type not null,
  related_entity_type text,
  related_entity_id uuid,
  status public.availability_block_status not null default 'active',
  reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint availability_block_range_check check (end_at > start_at)
);

create index idx_availability_blocks_trailer_id on public.trailer_availability_blocks (trailer_id);
create index idx_availability_blocks_start_at on public.trailer_availability_blocks (start_at);
create index idx_availability_blocks_end_at on public.trailer_availability_blocks (end_at);
create index idx_availability_blocks_status on public.trailer_availability_blocks (status);
create index idx_availability_blocks_range on public.trailer_availability_blocks (trailer_id, start_at, end_at) where status = 'active';

create trigger set_availability_blocks_updated_at
  before update on public.trailer_availability_blocks
  for each row execute function public.set_updated_at();

-- Returns true when the trailer has no active block overlapping the requested range.
-- Two ranges [a_start, a_end) and [b_start, b_end) overlap when
-- a_start < b_end AND a_end > b_start.
create or replace function public.is_trailer_available(
  p_trailer_id uuid,
  p_requested_start timestamptz,
  p_requested_end timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_requested_end > p_requested_start
    and not exists (
      select 1
      from public.trailer_availability_blocks b
      where b.trailer_id = p_trailer_id
        and b.status = 'active'
        and b.start_at < p_requested_end
        and b.end_at > p_requested_start
    );
$$;

-- Allow anonymous/public availability checks through the function only.
grant execute on function public.is_trailer_available(uuid, timestamptz, timestamptz) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pricing rules
-- ---------------------------------------------------------------------------
create type public.pricing_rule_type as enum (
  'seasonal', 'weekend', 'holiday', 'promotion', 'long_term_discount', 'custom'
);
create type public.pricing_adjustment_type as enum ('fixed_amount', 'percentage', 'rate_override');

create table public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  rule_type public.pricing_rule_type not null,
  trailer_id uuid references public.trailers (id) on delete cascade,
  trailer_category_id uuid references public.trailer_categories (id) on delete cascade,
  location_id uuid references public.locations (id) on delete cascade,
  start_date date,
  end_date date,
  day_of_week integer[] check (day_of_week is null or (day_of_week <@ array[0,1,2,3,4,5,6])),
  minimum_days integer check (minimum_days is null or minimum_days >= 1),
  maximum_days integer check (maximum_days is null or maximum_days >= 1),
  adjustment_type public.pricing_adjustment_type not null,
  adjustment_value numeric(10, 2) not null,
  priority integer not null default 100,
  stackable boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint pricing_rules_date_range_check check (
    start_date is null or end_date is null or end_date >= start_date
  ),
  constraint pricing_rules_day_range_check check (
    minimum_days is null or maximum_days is null or maximum_days >= minimum_days
  )
);

create index idx_pricing_rules_trailer_id on public.pricing_rules (trailer_id) where trailer_id is not null;
create index idx_pricing_rules_category_id on public.pricing_rules (trailer_category_id) where trailer_category_id is not null;
create index idx_pricing_rules_active on public.pricing_rules (is_active, priority);

create trigger set_pricing_rules_updated_at
  before update on public.pricing_rules
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Fee types
-- ---------------------------------------------------------------------------
create table public.fee_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  calculation_type text not null default 'flat' check (calculation_type in ('flat', 'per_day', 'per_mile', 'percentage')),
  default_amount numeric(10, 2) not null default 0,
  is_taxable boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_fee_types_updated_at
  before update on public.fee_types
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Mileage rates
-- ---------------------------------------------------------------------------
create table public.mileage_rates (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references public.locations (id) on delete cascade,
  trailer_category_id uuid references public.trailer_categories (id) on delete cascade,
  rate_per_mile numeric(8, 2) not null check (rate_per_mile >= 0),
  minimum_charge numeric(10, 2) not null default 0 check (minimum_charge >= 0),
  effective_from date not null,
  effective_to date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint mileage_rates_effective_range_check check (
    effective_to is null or effective_to >= effective_from
  )
);

create index idx_mileage_rates_location_id on public.mileage_rates (location_id);

create trigger set_mileage_rates_updated_at
  before update on public.mileage_rates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Delivery zones
-- ---------------------------------------------------------------------------
create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  radius_from numeric(6, 1) not null default 0 check (radius_from >= 0),
  radius_to numeric(6, 1) not null check (radius_to > 0),
  flat_fee numeric(10, 2) not null default 0 check (flat_fee >= 0),
  per_mile_fee numeric(8, 2) not null default 0 check (per_mile_fee >= 0),
  minimum_fee numeric(10, 2) not null default 0 check (minimum_fee >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint delivery_zones_radius_check check (radius_to > radius_from)
);

create index idx_delivery_zones_location_id on public.delivery_zones (location_id);

create trigger set_delivery_zones_updated_at
  before update on public.delivery_zones
  for each row execute function public.set_updated_at();
