-- ---------------------------------------------------------------------------
-- Phase 2: reservations
--
-- A reservation is the customer-facing intent to rent: it holds a trailer for a
-- window, gathers what is required (documents, approval, deposit), and is
-- eventually converted into a rental. It owns an availability block from the
-- moment a hold is taken, so a held trailer is unavailable to everyone else.
--
-- Time is modelled as the half-open interval [start_at, end_at), matching
-- is_trailer_available() from Phase 1. One overlap model is used everywhere.
-- ---------------------------------------------------------------------------

create type public.reservation_status as enum (
  'draft',
  'temporary_hold',
  'awaiting_documents',
  'awaiting_contract',
  'awaiting_payment',
  'awaiting_approval',
  'confirmed',
  'expired',
  'cancelled',
  'converted'
);

create type public.fulfillment_method as enum ('pickup', 'delivery');

create type public.reservation_source as enum (
  'website', 'admin', 'phone', 'email', 'walk_in', 'repeat_customer', 'other'
);

-- Deposit lifecycle is shared by reservations and rentals. Stripe capture is
-- deliberately not implemented in Phase 2; these states cover manual handling
-- and leave room for an authorize/capture flow later.
create type public.deposit_status as enum (
  'not_required',
  'required',
  'pending',
  'authorized',
  'paid',
  'partially_refunded',
  'refunded',
  'forfeited'
);

create type public.approval_status as enum (
  'not_required', 'pending', 'approved', 'rejected'
);

-- ---------------------------------------------------------------------------
-- Readable reservation numbers, e.g. RSV-2026-000001.
--
-- Backed by a sequence: nextval is concurrency-safe and never reuses a value,
-- whereas count(*) + 1 races and repeats under load.
-- ---------------------------------------------------------------------------
create sequence public.reservation_number_seq;

create or replace function public.generate_reservation_number()
returns text
language sql
volatile
set search_path = public
as $$
  select 'RSV-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('public.reservation_number_seq')::text, 6, '0');
$$;

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_number text not null unique default public.generate_reservation_number(),

  customer_id uuid references public.customers (id) on delete set null,
  trailer_id uuid not null references public.trailers (id) on delete restrict,
  location_id uuid not null references public.locations (id),
  quote_id uuid references public.quotes (id) on delete set null,

  start_at timestamptz not null,
  end_at timestamptz not null,

  pickup_or_delivery public.fulfillment_method not null default 'pickup',
  delivery_address_id uuid references public.customer_addresses (id) on delete set null,
  delivery_miles numeric(8, 1) check (delivery_miles is null or delivery_miles >= 0),

  reservation_status public.reservation_status not null default 'draft',
  hold_expires_at timestamptz,

  -- Server-computed. The client never supplies these; see
  -- create_reservation_hold, which recalculates from trusted rows.
  estimated_subtotal numeric(12, 2) not null default 0,
  discounts_total numeric(12, 2) not null default 0,
  fees_total numeric(12, 2) not null default 0,
  taxes_total numeric(12, 2) not null default 0,
  deposit_required numeric(12, 2) not null default 0,
  estimated_total numeric(12, 2) not null default 0,
  currency text not null default 'USD',

  -- The explainable version of the numbers above: rate basis, day count,
  -- applied rules, each fee and the deposit. Written only by the server.
  pricing_breakdown jsonb not null default '{}'::jsonb,

  deposit_status public.deposit_status not null default 'not_required',
  approval_status public.approval_status not null default 'not_required',

  source public.reservation_source not null default 'website',

  -- Progress of the multi-step public flow, so a customer can leave and return
  -- without the browser holding the only copy of their progress.
  current_step text,
  completed_steps text[] not null default array[]::text[],

  customer_notes text,
  internal_notes text,

  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  constraint reservations_range_check check (end_at > start_at),
  constraint reservations_money_nonnegative check (
    estimated_subtotal >= 0 and discounts_total >= 0 and fees_total >= 0
    and taxes_total >= 0 and deposit_required >= 0 and estimated_total >= 0
  ),
  -- A temporary hold is meaningless without an expiry, and an expiry is
  -- meaningless on a reservation that is no longer holding.
  constraint reservations_hold_expiry_check check (
    (reservation_status = 'temporary_hold' and hold_expires_at is not null)
    or reservation_status <> 'temporary_hold'
  ),
  constraint reservations_delivery_address_check check (
    pickup_or_delivery = 'delivery' or delivery_address_id is null
  )
);

create trigger set_reservations_updated_at
  before update on public.reservations
  for each row execute function public.set_updated_at();

comment on table public.reservations is
  'Customer intent to rent a trailer for a window. Owns an availability block while holding or confirmed. Pricing columns are server-computed and never accepted from a client.';
comment on column public.reservations.hold_expires_at is
  'When a temporary hold lapses. Evaluated against database time by expire_stale_reservations(), never against a browser clock.';

-- ---------------------------------------------------------------------------
-- Reservation status history (append-only audit of the state machine)
-- ---------------------------------------------------------------------------
create table public.reservation_status_history (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  previous_status public.reservation_status,
  new_status public.reservation_status not null,
  changed_by uuid references auth.users (id) on delete set null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.reservation_status_history is
  'Append-only record of every reservation status transition. Not editable through the admin UI; privilege is withheld rather than relying on UI restraint.';
