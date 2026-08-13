-- ---------------------------------------------------------------------------
-- Phase 2: rentals, rental line items, rental status history
--
-- A rental is the committed agreement created from a reservation (or directly by
-- staff). It takes ownership of the availability block from the reservation it
-- came from, so the trailer stays blocked across the handover with no window in
-- which it looks free.
--
-- Line items are kept rather than a bare total: a stored total with no
-- breakdown cannot be explained to a customer or audited later.
-- ---------------------------------------------------------------------------

create type public.rental_status as enum (
  'pending',
  'approved',
  'confirmed',
  'ready_for_pickup',
  'ready_for_delivery',
  'active',
  'extension_requested',
  'overdue',
  'return_pending',
  'inspection_pending',
  'completed',
  'cancelled',
  'disputed'
);

create type public.rental_type as enum (
  'standard', 'long_term', 'event', 'recurring', 'internal'
);

create type public.contract_status as enum (
  'not_required', 'pending', 'sent', 'signed', 'declined', 'expired'
);

-- Aggregate state derived from customer_documents, stored for cheap filtering
-- and list rendering. Booking readiness always re-derives from the documents
-- themselves, so a stale value here can never authorise a release.
create type public.document_bundle_status as enum (
  'not_required', 'missing', 'pending_review', 'approved', 'rejected', 'expired'
);

create type public.payment_status as enum (
  'not_required', 'unpaid', 'partially_paid', 'paid', 'refunded', 'failed'
);

create type public.inspection_status as enum (
  'not_required', 'pending', 'passed', 'failed', 'skipped'
);

-- ---------------------------------------------------------------------------
-- Readable rental numbers, e.g. RNT-2026-000001. Sequence-backed for the same
-- concurrency reason as reservation numbers.
-- ---------------------------------------------------------------------------
create sequence public.rental_number_seq;

create or replace function public.generate_rental_number()
returns text
language sql
volatile
set search_path = public
as $$
  select 'RNT-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('public.rental_number_seq')::text, 6, '0');
$$;

create table public.rentals (
  id uuid primary key default gen_random_uuid(),
  rental_number text not null unique default public.generate_rental_number(),

  reservation_id uuid unique references public.reservations (id) on delete set null,
  quote_id uuid references public.quotes (id) on delete set null,

  customer_id uuid not null references public.customers (id) on delete restrict,
  trailer_id uuid not null references public.trailers (id) on delete restrict,
  location_id uuid not null references public.locations (id),

  start_at timestamptz not null,
  scheduled_end_at timestamptz not null,
  actual_end_at timestamptz,

  rental_type public.rental_type not null default 'standard',
  pickup_or_delivery public.fulfillment_method not null default 'pickup',
  pickup_location_id uuid references public.locations (id) on delete set null,
  delivery_address_id uuid references public.customer_addresses (id) on delete set null,
  delivery_miles numeric(8, 1) check (delivery_miles is null or delivery_miles >= 0),

  status public.rental_status not null default 'pending',
  approval_status public.approval_status not null default 'pending',

  subtotal numeric(12, 2) not null default 0,
  discounts_total numeric(12, 2) not null default 0,
  fees_total numeric(12, 2) not null default 0,
  taxes_total numeric(12, 2) not null default 0,
  deposit_amount numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  balance_due numeric(12, 2) not null default 0,
  currency text not null default 'USD',

  contract_status public.contract_status not null default 'not_required',
  document_status public.document_bundle_status not null default 'missing',
  insurance_status public.document_bundle_status not null default 'missing',
  deposit_status public.deposit_status not null default 'not_required',
  payment_status public.payment_status not null default 'unpaid',

  outbound_inspection_status public.inspection_status not null default 'not_required',
  return_inspection_status public.inspection_status not null default 'not_required',

  odometer_out integer check (odometer_out is null or odometer_out >= 0),
  odometer_in integer check (odometer_in is null or odometer_in >= 0),

  customer_notes text,
  internal_notes text,

  zoho_deal_id text,
  zoho_creator_rental_id text,

  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  constraint rentals_range_check check (scheduled_end_at > start_at),
  constraint rentals_actual_end_check check (
    actual_end_at is null or actual_end_at >= start_at
  ),
  constraint rentals_odometer_check check (
    odometer_in is null or odometer_out is null or odometer_in >= odometer_out
  ),
  constraint rentals_money_nonnegative check (
    subtotal >= 0 and discounts_total >= 0 and fees_total >= 0
    and taxes_total >= 0 and deposit_amount >= 0 and total_amount >= 0
  )
);

create trigger set_rentals_updated_at
  before update on public.rentals
  for each row execute function public.set_updated_at();

comment on table public.rentals is
  'Committed rental agreement. Takes over the availability block from its reservation so the trailer is never briefly unblocked during conversion.';
comment on column public.rentals.reservation_id is
  'Unique: a reservation converts to at most one rental. This constraint is what makes repeated conversion attempts safe rather than duplicating rentals.';

-- ---------------------------------------------------------------------------
-- Rental line items
-- ---------------------------------------------------------------------------
create type public.rental_item_type as enum (
  'trailer_rental', 'cleaning', 'delivery', 'mileage', 'equipment',
  'generator', 'setup', 'pickup', 'discount', 'tax', 'extension', 'other'
);

create table public.rental_items (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals (id) on delete cascade,
  item_type public.rental_item_type not null,
  fee_type_id uuid references public.fee_types (id) on delete set null,
  trailer_equipment_id uuid references public.trailer_equipment (id) on delete set null,
  description text not null,
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  unit_price numeric(12, 2) not null default 0,
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(12, 2) not null default 0 check (tax_amount >= 0),
  total numeric(12, 2) not null default 0,
  sort_order integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_rental_items_updated_at
  before update on public.rental_items
  for each row execute function public.set_updated_at();

comment on table public.rental_items is
  'Line-item breakdown behind a rental total, so any charge can be explained and audited. Discount and tax lines carry negative or tax-only totals respectively.';

-- ---------------------------------------------------------------------------
-- Rental status history (append-only)
-- ---------------------------------------------------------------------------
create table public.rental_status_history (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals (id) on delete cascade,
  previous_status public.rental_status,
  new_status public.rental_status not null,
  changed_by uuid references auth.users (id) on delete set null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.rental_status_history is
  'Append-only record of every rental status transition.';
