-- Trailer categories, trailers, features, equipment, photos.

create type public.trailer_status as enum (
  'available', 'hold', 'reserved', 'rented', 'maintenance', 'inspection',
  'cleaning', 'transport', 'for_sale', 'sold', 'inactive', 'retired'
);

-- ---------------------------------------------------------------------------
-- Trailer categories
-- ---------------------------------------------------------------------------
create table public.trailer_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_trailer_categories_updated_at
  before update on public.trailer_categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Trailers
-- ---------------------------------------------------------------------------
create table public.trailers (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id),
  trailer_category_id uuid references public.trailer_categories (id) on delete set null,

  unit_number text not null,
  slug text not null,
  name text not null,
  short_description text,
  description text,

  vin text,
  serial_number text,
  manufacturer text,
  model text,
  model_year integer check (model_year is null or (model_year >= 1950 and model_year <= 2100)),

  -- dimensions in feet, weights in pounds
  length numeric(6, 2) check (length is null or length > 0),
  width numeric(6, 2) check (width is null or width > 0),
  height numeric(6, 2) check (height is null or height > 0),
  empty_weight numeric(8, 0) check (empty_weight is null or empty_weight > 0),
  gvwr numeric(8, 0) check (gvwr is null or gvwr > 0),
  axle_count integer check (axle_count is null or axle_count between 1 and 6),

  electrical_service text,
  electrical_requirements text,
  generator_required boolean not null default false,

  water_capacity numeric(6, 1),
  wastewater_capacity numeric(6, 1),
  propane_configuration text,
  hitch_type text,

  status public.trailer_status not null default 'available',

  rental_enabled boolean not null default false,
  sale_enabled boolean not null default false,
  featured boolean not null default false,
  website_visible boolean not null default false,

  daily_rate numeric(10, 2) check (daily_rate is null or daily_rate >= 0),
  weekly_rate numeric(10, 2) check (weekly_rate is null or weekly_rate >= 0),
  monthly_rate numeric(10, 2) check (monthly_rate is null or monthly_rate >= 0),
  security_deposit numeric(10, 2) check (security_deposit is null or security_deposit >= 0),
  cleaning_fee numeric(10, 2) check (cleaning_fee is null or cleaning_fee >= 0),
  mileage_rate numeric(8, 2) check (mileage_rate is null or mileage_rate >= 0),
  minimum_rental_days integer not null default 1 check (minimum_rental_days >= 1),

  sale_price numeric(12, 2) check (sale_price is null or sale_price >= 0),
  replacement_value numeric(12, 2),
  cost_basis numeric(12, 2),

  current_location_id uuid references public.locations (id) on delete set null,
  next_service_date date,
  next_inspection_date date,

  zoho_product_id text,
  zoho_creator_id text,

  sync_status public.sync_status not null default 'not_synced',
  last_synced_at timestamptz,
  last_sync_error text,

  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index uq_trailers_unit_number on public.trailers (unit_number) where deleted_at is null;
create unique index uq_trailers_slug on public.trailers (slug) where deleted_at is null;
create unique index uq_trailers_vin on public.trailers (vin) where vin is not null and deleted_at is null;
create index idx_trailers_location_id on public.trailers (location_id);
create index idx_trailers_category_id on public.trailers (trailer_category_id);
create index idx_trailers_status on public.trailers (status);
create index idx_trailers_rental_enabled on public.trailers (rental_enabled) where rental_enabled = true;
create index idx_trailers_sale_enabled on public.trailers (sale_enabled) where sale_enabled = true;
create index idx_trailers_website_visible on public.trailers (website_visible) where website_visible = true;
create index idx_trailers_featured on public.trailers (featured) where featured = true;

create trigger set_trailers_updated_at
  before update on public.trailers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Trailer features
-- ---------------------------------------------------------------------------
create table public.trailer_features (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  category text not null default 'general' check (category in ('cooking', 'refrigeration', 'plumbing', 'electrical', 'safety', 'service', 'comfort', 'general')),
  icon_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_trailer_features_updated_at
  before update on public.trailer_features
  for each row execute function public.set_updated_at();

create table public.trailer_feature_assignments (
  trailer_id uuid not null references public.trailers (id) on delete cascade,
  feature_id uuid not null references public.trailer_features (id) on delete cascade,
  value text,
  notes text,
  created_at timestamptz not null default now(),
  primary key (trailer_id, feature_id)
);

create index idx_feature_assignments_feature_id on public.trailer_feature_assignments (feature_id);

-- ---------------------------------------------------------------------------
-- Trailer equipment
-- ---------------------------------------------------------------------------
create table public.trailer_equipment (
  id uuid primary key default gen_random_uuid(),
  trailer_id uuid not null references public.trailers (id) on delete cascade,
  name text not null,
  manufacturer text,
  model text,
  serial_number text,
  quantity integer not null default 1 check (quantity >= 1),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_trailer_equipment_trailer_id on public.trailer_equipment (trailer_id);

create trigger set_trailer_equipment_updated_at
  before update on public.trailer_equipment
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Trailer photos
-- ---------------------------------------------------------------------------
create table public.trailer_photos (
  id uuid primary key default gen_random_uuid(),
  trailer_id uuid not null references public.trailers (id) on delete cascade,
  storage_path text not null,
  caption text,
  alt_text text,
  photo_type text not null default 'exterior' check (photo_type in ('exterior', 'interior', 'equipment', 'detail', 'floor_plan', 'other')),
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  website_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_trailer_photos_trailer_id on public.trailer_photos (trailer_id, sort_order);

create trigger set_trailer_photos_updated_at
  before update on public.trailer_photos
  for each row execute function public.set_updated_at();

-- Storage bucket for trailer images (public read).
insert into storage.buckets (id, name, public)
values ('trailer-images', 'trailer-images', true)
on conflict (id) do nothing;
