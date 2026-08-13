-- ---------------------------------------------------------------------------
-- Phase 2: the reservation engine
--
-- Double-booking is prevented by three independent mechanisms, in order of
-- strength:
--
--  1. An EXCLUSION CONSTRAINT on booking-owned availability blocks. Two active
--     reservation/rental blocks for one trailer cannot overlap — the database
--     refuses the row. This holds even against a caller that bypasses these
--     functions entirely.
--  2. A per-trailer TRANSACTION ADVISORY LOCK taken before any availability is
--     read. This serialises concurrent attempts on the same trailer, which is
--     what turns "check then insert" from a race into a queue, and lets the
--     loser receive a clear message instead of a constraint violation.
--  3. An explicit overlap check against every live reservation, live rental and
--     active block of any type (maintenance, cleaning, transportation, holds).
--
-- Mechanism 3 alone is the classic race: two sessions both read "free", both
-- insert. Mechanisms 1 and 2 are what make this safe under concurrency.
--
-- Interval model throughout: [start_at, end_at). Overlap is
-- a_start < b_end AND a_end > b_start, matching Phase 1's is_trailer_available.
-- ---------------------------------------------------------------------------

create extension if not exists btree_gist;

-- Hard guarantee: no two live bookings may hold one trailer at the same time.
-- Scoped to booking-owned blocks so operational blocks (maintenance, cleaning,
-- transportation) may still legitimately overlap each other.
alter table public.trailer_availability_blocks
  add constraint no_overlapping_booking_blocks
  exclude using gist (
    trailer_id with =,
    tstzrange(start_at, end_at) with &&
  )
  where (status = 'active' and block_type in ('reservation', 'confirmed_rental'));

comment on constraint no_overlapping_booking_blocks on public.trailer_availability_blocks is
  'Structural double-booking guard. Prevents two active reservation or rental blocks overlapping on the same trailer, regardless of which code path inserted them.';

-- ---------------------------------------------------------------------------
-- Statuses that occupy a trailer
-- ---------------------------------------------------------------------------
create or replace function public.reservation_occupies_trailer(
  p_status public.reservation_status
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_status in (
    'temporary_hold', 'awaiting_documents', 'awaiting_contract',
    'awaiting_payment', 'awaiting_approval', 'confirmed'
  );
$$;

create or replace function public.rental_occupies_trailer(
  p_status public.rental_status
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_status not in ('cancelled', 'completed');
$$;

-- ---------------------------------------------------------------------------
-- Conflict detection
--
-- p_ignore_reservation_id / p_ignore_rental_id let an extension or an update
-- exclude the booking's own existing footprint, so a rental can be extended
-- without colliding with itself.
-- ---------------------------------------------------------------------------
create or replace function public.find_booking_conflict(
  p_trailer_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_ignore_reservation_id uuid default null,
  p_ignore_rental_id uuid default null
)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_conflict text;
begin
  if p_end_at <= p_start_at then
    return 'INVALID_RANGE';
  end if;

  -- An expired hold must not block anything, so hold_expires_at is checked
  -- against database time rather than trusting the stored status alone: a hold
  -- whose sweep has not run yet is already logically free.
  select 'RESERVATION' into v_conflict
  from public.reservations r
  where r.trailer_id = p_trailer_id
    and r.deleted_at is null
    and public.reservation_occupies_trailer(r.reservation_status)
    and not (
      r.reservation_status = 'temporary_hold'
      and r.hold_expires_at is not null
      and r.hold_expires_at <= now()
    )
    and (p_ignore_reservation_id is null or r.id <> p_ignore_reservation_id)
    and r.start_at < p_end_at
    and r.end_at > p_start_at
  limit 1;

  if v_conflict is not null then
    return v_conflict;
  end if;

  select 'RENTAL' into v_conflict
  from public.rentals rt
  where rt.trailer_id = p_trailer_id
    and rt.deleted_at is null
    and public.rental_occupies_trailer(rt.status)
    and (p_ignore_rental_id is null or rt.id <> p_ignore_rental_id)
    and rt.start_at < p_end_at
    and coalesce(rt.actual_end_at, rt.scheduled_end_at) > p_start_at
  limit 1;

  if v_conflict is not null then
    return v_conflict;
  end if;

  -- Every other kind of block: maintenance, inspection, cleaning,
  -- transportation, internal and owner holds, unavailable. Booking-owned blocks
  -- are skipped here because their reservation/rental rows were just checked,
  -- and an ignored booking's own block must not count against it.
  select 'BLOCK' into v_conflict
  from public.trailer_availability_blocks b
  where b.trailer_id = p_trailer_id
    and b.status = 'active'
    and b.block_type not in ('reservation', 'confirmed_rental')
    and b.start_at < p_end_at
    and b.end_at > p_start_at
  limit 1;

  return v_conflict;
end;
$$;

comment on function public.find_booking_conflict(uuid, timestamptz, timestamptz, uuid, uuid) is
  'Returns RESERVATION, RENTAL, BLOCK, INVALID_RANGE, or null when the window is free. Expired holds are treated as free based on database time.';

-- ---------------------------------------------------------------------------
-- Atomic reservation hold
--
-- Deliberately accepts no monetary arguments. Pricing is computed by the single
-- server-side pricing engine immediately afterwards and written by trusted
-- server code, so there is no parameter through which a caller could propose a
-- price — not even a caller reaching PostgREST directly with a valid customer
-- token.
-- ---------------------------------------------------------------------------
create or replace function public.create_reservation_hold(
  p_trailer_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_customer_id uuid default null,
  p_fulfillment public.fulfillment_method default 'pickup',
  p_delivery_address_id uuid default null,
  p_delivery_miles numeric default null,
  p_source public.reservation_source default 'website',
  p_actor uuid default null,
  p_customer_facing boolean default true,
  p_quote_id uuid default null,
  p_customer_notes text default null,
  p_hold_minutes integer default null
)
returns table (
  reservation_id uuid,
  reservation_number text,
  hold_expires_at timestamptz,
  block_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trailer public.trailers;
  v_conflict text;
  v_hold_minutes integer;
  v_expires timestamptz;
  v_days integer;
  v_reservation public.reservations;
  v_block_id uuid;
begin
  if p_end_at <= p_start_at then
    raise exception 'INVALID_RANGE' using errcode = 'P0001';
  end if;

  -- Serialise every attempt on this trailer for the rest of the transaction.
  -- Taken BEFORE reading availability: acquiring it afterwards would leave the
  -- read-then-write gap the lock exists to close. Released automatically at
  -- commit or rollback.
  perform pg_advisory_xact_lock(hashtextextended(p_trailer_id::text, 0));

  -- Release this trailer's lapsed holds first, inside the same transaction.
  --
  -- Availability treats a hold as free the instant hold_expires_at passes, but
  -- the block it owns stays 'active' until a sweep runs. Without this call the
  -- two disagree: the conflict check says free, then the exclusion constraint
  -- rejects the new block — so an abandoned checkout would keep the trailer
  -- locked until a sweep happened to run, and the customer would see an opaque
  -- constraint error instead of getting the dates. Scoped to this trailer to
  -- keep it cheap, and idempotent so concurrent attempts are harmless.
  perform public.expire_stale_reservations(p_trailer_id);

  select * into v_trailer
  from public.trailers
  where id = p_trailer_id and deleted_at is null;

  if not found then
    raise exception 'TRAILER_NOT_FOUND' using errcode = 'P0002';
  end if;

  if not v_trailer.rental_enabled then
    raise exception 'TRAILER_NOT_RENTABLE' using errcode = 'P0001';
  end if;

  -- Customer-facing requests may only reserve inventory the public can see and
  -- that is in a rentable state. Staff may reserve otherwise-hidden units.
  if p_customer_facing then
    if not v_trailer.website_visible then
      raise exception 'TRAILER_NOT_AVAILABLE' using errcode = 'P0001';
    end if;
    if v_trailer.status <> 'available' then
      raise exception 'TRAILER_NOT_AVAILABLE' using errcode = 'P0001';
    end if;
  end if;

  -- Minimum rental duration, measured in whole days over the half-open window.
  v_days := ceil(extract(epoch from (p_end_at - p_start_at)) / 86400.0)::integer;
  if v_days < coalesce(v_trailer.minimum_rental_days, 1) then
    raise exception 'BELOW_MINIMUM_DAYS' using errcode = 'P0001';
  end if;

  v_conflict := public.find_booking_conflict(p_trailer_id, p_start_at, p_end_at);
  if v_conflict is not null then
    raise exception 'UNAVAILABLE:%', v_conflict using errcode = 'P0001';
  end if;

  v_hold_minutes := coalesce(
    p_hold_minutes,
    (
      select (value #>> '{}')::integer
      from public.system_settings
      where key = 'reservation_hold_minutes'
    ),
    15
  );
  v_expires := now() + make_interval(mins => v_hold_minutes);

  insert into public.reservations (
    customer_id, trailer_id, location_id, quote_id,
    start_at, end_at,
    pickup_or_delivery, delivery_address_id, delivery_miles,
    reservation_status, hold_expires_at,
    source, customer_notes,
    current_step, completed_steps,
    approval_status,
    created_by, updated_by
  )
  values (
    p_customer_id, p_trailer_id, v_trailer.location_id, p_quote_id,
    p_start_at, p_end_at,
    p_fulfillment, p_delivery_address_id, p_delivery_miles,
    'temporary_hold', v_expires,
    p_source, p_customer_notes,
    'dates', array['dates']::text[],
    case
      when coalesce(
        (select (value #>> '{}')::boolean from public.system_settings
          where key = 'reservation_requires_approval'), true)
      then 'pending'::public.approval_status
      else 'not_required'::public.approval_status
    end,
    p_actor, p_actor
  )
  returning * into v_reservation;

  -- The block is what makes the hold real to everyone else. Inserted in the
  -- same transaction, so a rollback cannot leave a trailer blocked by a
  -- reservation that does not exist.
  insert into public.trailer_availability_blocks (
    trailer_id, start_at, end_at, block_type,
    related_entity_type, related_entity_id, status, reason, created_by
  )
  values (
    p_trailer_id, p_start_at, p_end_at, 'reservation',
    'reservation', v_reservation.id, 'active',
    'Reservation ' || v_reservation.reservation_number, p_actor
  )
  returning id into v_block_id;

  insert into public.reservation_status_history (
    reservation_id, previous_status, new_status, changed_by, reason
  )
  values (
    v_reservation.id, null, 'temporary_hold', p_actor,
    'Hold created for ' || v_hold_minutes || ' minutes'
  );

  insert into public.activity_logs (
    entity_type, entity_id, activity_type, description, user_id, metadata
  )
  values (
    'reservation', v_reservation.id, 'created',
    'Reservation ' || v_reservation.reservation_number || ' held for ' ||
      v_trailer.name || '.',
    p_actor,
    jsonb_build_object(
      'trailer_id', p_trailer_id,
      'hold_minutes', v_hold_minutes,
      'source', p_source
    )
  );

  return query
  select v_reservation.id, v_reservation.reservation_number,
         v_reservation.hold_expires_at, v_block_id;
end;
$$;

comment on function public.create_reservation_hold is
  'Atomically validates a trailer and window, takes a per-trailer advisory lock, rejects any conflict, then creates the reservation, its availability block and history in one transaction. Accepts no price: pricing is applied afterwards by the server-side engine.';

revoke all on function public.create_reservation_hold(
  uuid, timestamptz, timestamptz, uuid, public.fulfillment_method, uuid,
  numeric, public.reservation_source, uuid, boolean, uuid, text, integer
) from public;
grant execute on function public.create_reservation_hold(
  uuid, timestamptz, timestamptz, uuid, public.fulfillment_method, uuid,
  numeric, public.reservation_source, uuid, boolean, uuid, text, integer
) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Hold expiration
--
-- Driven entirely by database time and safe to run repeatedly: the status
-- predicate means a second run finds nothing left to do. No browser needs to be
-- open, and a stale client cannot keep a trailer locked.
-- ---------------------------------------------------------------------------
create or replace function public.expire_stale_reservations(
  p_trailer_id uuid default null
)
returns integer
language sql
security definer
set search_path = public
as $$
  -- One statement, so the reservations, their blocks, their history and their
  -- activity entries all move together or not at all. The expired CTE is the
  -- single source of "which rows did we just expire" — deriving that set a
  -- second time by timestamp would be fragile and could catch unrelated rows.
  with expired as (
    update public.reservations
    set reservation_status = 'expired',
        hold_expires_at = null
    where reservation_status = 'temporary_hold'
      and hold_expires_at is not null
      and hold_expires_at <= now()
      and deleted_at is null
      and (p_trailer_id is null or trailer_id = p_trailer_id)
    returning id, reservation_number
  ),
  released as (
    -- Without this the trailer stays blocked forever after an abandoned
    -- checkout, which is the whole failure this function exists to prevent.
    update public.trailer_availability_blocks b
    set status = 'expired'
    where b.related_entity_type = 'reservation'
      and b.status = 'active'
      and b.related_entity_id in (select id from expired)
    returning b.id
  ),
  logged_history as (
    insert into public.reservation_status_history (
      reservation_id, previous_status, new_status, reason
    )
    select id, 'temporary_hold', 'expired', 'Hold expired'
    from expired
    returning id
  ),
  logged_activity as (
    insert into public.activity_logs (
      entity_type, entity_id, activity_type, description
    )
    select 'reservation', id, 'expired',
           'Reservation ' || reservation_number || ' hold expired.'
    from expired
    returning id
  )
  select count(*)::integer from expired;
$$;

comment on function public.expire_stale_reservations(uuid) is
  'Expires temporary holds past hold_expires_at and releases their availability blocks. Pass a trailer id to scope the sweep. Idempotent, and driven by database time so no client involvement is required.';

grant execute on function public.expire_stale_reservations(uuid) to authenticated, service_role;
