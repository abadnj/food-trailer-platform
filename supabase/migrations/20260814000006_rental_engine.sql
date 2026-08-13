-- ---------------------------------------------------------------------------
-- Phase 2: rental lifecycle — conversion, extension, readiness, state machine
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- State machine
--
-- Allowed transitions live in data, not in a dropdown. Staff cannot jump a
-- booking to an arbitrary state; an exceptional move requires elevated
-- permission and a reason, recorded by the caller.
-- ---------------------------------------------------------------------------
create table public.reservation_transitions (
  from_status public.reservation_status not null,
  to_status public.reservation_status not null,
  requires_reason boolean not null default false,
  primary key (from_status, to_status)
);

insert into public.reservation_transitions (from_status, to_status, requires_reason) values
  ('draft',              'temporary_hold',     false),
  ('draft',              'cancelled',          true),
  ('temporary_hold',     'awaiting_documents', false),
  ('temporary_hold',     'awaiting_contract',  false),
  ('temporary_hold',     'awaiting_payment',   false),
  ('temporary_hold',     'awaiting_approval',  false),
  ('temporary_hold',     'confirmed',          false),
  ('temporary_hold',     'expired',            false),
  ('temporary_hold',     'cancelled',          true),
  ('awaiting_documents', 'awaiting_approval',  false),
  ('awaiting_documents', 'awaiting_contract',  false),
  ('awaiting_documents', 'awaiting_payment',   false),
  ('awaiting_documents', 'confirmed',          false),
  ('awaiting_documents', 'expired',            false),
  ('awaiting_documents', 'cancelled',          true),
  ('awaiting_contract',  'awaiting_payment',   false),
  ('awaiting_contract',  'awaiting_approval',  false),
  ('awaiting_contract',  'confirmed',          false),
  ('awaiting_contract',  'cancelled',          true),
  ('awaiting_payment',   'awaiting_approval',  false),
  ('awaiting_payment',   'confirmed',          false),
  ('awaiting_payment',   'cancelled',          true),
  ('awaiting_approval',  'confirmed',          false),
  ('awaiting_approval',  'awaiting_documents', true),
  ('awaiting_approval',  'cancelled',          true),
  ('confirmed',          'converted',          false),
  ('confirmed',          'cancelled',          true);

create table public.rental_transitions (
  from_status public.rental_status not null,
  to_status public.rental_status not null,
  requires_reason boolean not null default false,
  primary key (from_status, to_status)
);

insert into public.rental_transitions (from_status, to_status, requires_reason) values
  ('pending',             'approved',           false),
  ('pending',             'cancelled',          true),
  ('approved',            'confirmed',          false),
  ('approved',            'cancelled',          true),
  ('confirmed',           'ready_for_pickup',   false),
  ('confirmed',           'ready_for_delivery', false),
  ('confirmed',           'cancelled',          true),
  ('ready_for_pickup',    'active',             false),
  ('ready_for_pickup',    'cancelled',          true),
  ('ready_for_delivery',  'active',             false),
  ('ready_for_delivery',  'cancelled',          true),
  ('active',              'extension_requested',false),
  ('active',              'overdue',            false),
  ('active',              'return_pending',     false),
  ('active',              'completed',          false),
  ('active',              'disputed',           true),
  ('extension_requested', 'active',             false),
  ('extension_requested', 'overdue',            false),
  ('extension_requested', 'return_pending',     false),
  ('overdue',             'return_pending',     false),
  ('overdue',             'active',             false),
  ('overdue',             'completed',          false),
  ('overdue',             'disputed',           true),
  ('return_pending',      'inspection_pending', false),
  ('return_pending',      'completed',          false),
  ('return_pending',      'disputed',           true),
  ('inspection_pending',  'completed',          false),
  ('inspection_pending',  'disputed',           true),
  ('disputed',            'completed',          true);

comment on table public.reservation_transitions is
  'Allowed reservation status transitions. Anything absent is rejected unless a caller with elevated permission records an exceptional override with a reason.';
comment on table public.rental_transitions is
  'Allowed rental status transitions, same rules as reservation_transitions.';

create or replace function public.reservation_transition_allowed(
  p_from public.reservation_status,
  p_to public.reservation_status
)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.reservation_transitions
    where from_status = p_from and to_status = p_to
  );
$$;

create or replace function public.rental_transition_allowed(
  p_from public.rental_status,
  p_to public.rental_status
)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.rental_transitions
    where from_status = p_from and to_status = p_to
  );
$$;

-- ---------------------------------------------------------------------------
-- Booking readiness
--
-- Always derived from the underlying records — documents, approval, deposit —
-- never from a stored "ready" flag. A cached boolean can go stale the moment a
-- licence expires, and releasing a trailer on a stale flag is exactly the
-- failure this prevents.
-- ---------------------------------------------------------------------------
create or replace function public.booking_readiness(
  p_customer_id uuid,
  p_approval_status public.approval_status,
  p_deposit_status public.deposit_status,
  p_start_at timestamptz default now()
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_requires_documents boolean;
  v_customer public.customers;
  v_license_state text;
  v_insurance_state text;
  v_customer_details text;
  v_deposit text;
  v_approval text;
  v_ready boolean;
begin
  v_requires_documents := coalesce(
    (select (value #>> '{}')::boolean from public.system_settings
      where key = 'reservation_requires_documents'),
    true
  );

  select * into v_customer from public.customers where id = p_customer_id;

  if v_customer.id is null then
    return jsonb_build_object(
      'customer_details', 'missing',
      'drivers_license', 'missing',
      'insurance', 'missing',
      'deposit', 'pending',
      'approval', 'pending',
      'ready_for_release', false
    );
  end if;

  v_customer_details := case
    when coalesce(v_customer.first_name, '') <> ''
     and coalesce(v_customer.last_name, '') <> ''
     and coalesce(v_customer.email, '') <> ''
     and coalesce(v_customer.phone, '') <> ''
    then 'complete'
    else 'incomplete'
  end;

  -- A document only counts when it is approved AND still valid on the day the
  -- rental starts. An approved-but-expired licence must not satisfy release.
  v_license_state := public.document_readiness_state(
    p_customer_id,
    array['drivers_license_front', 'drivers_license_back']::public.customer_document_type[],
    p_start_at
  );

  v_insurance_state := public.document_readiness_state(
    p_customer_id,
    array['insurance']::public.customer_document_type[],
    p_start_at
  );

  v_deposit := case
    when p_deposit_status in ('not_required', 'paid', 'authorized') then 'satisfied'
    when p_deposit_status = 'forfeited' then 'forfeited'
    else 'pending'
  end;

  v_approval := case
    when p_approval_status in ('not_required', 'approved') then 'satisfied'
    when p_approval_status = 'rejected' then 'rejected'
    else 'pending'
  end;

  v_ready :=
    v_customer_details = 'complete'
    and v_deposit = 'satisfied'
    and v_approval = 'satisfied'
    and (
      not v_requires_documents
      or (v_license_state = 'approved' and v_insurance_state = 'approved')
    );

  return jsonb_build_object(
    'customer_details', v_customer_details,
    'drivers_license', v_license_state,
    'insurance', v_insurance_state,
    'deposit', v_deposit,
    'approval', v_approval,
    'documents_required', v_requires_documents,
    'ready_for_release', v_ready
  );
end;
$$;

-- Resolves a document group to one word: approved, pending_review, rejected,
-- expired or missing. Expiry is judged against the rental start date, because a
-- licence valid today but expired by pickup is not usable.
create or replace function public.document_readiness_state(
  p_customer_id uuid,
  p_types public.customer_document_type[],
  p_as_of timestamptz default now()
)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_required integer := array_length(p_types, 1);
  v_approved integer;
  v_expired integer;
  v_rejected integer;
  v_pending integer;
begin
  select
    count(*) filter (
      where d.verification_status = 'approved'
        and d.status = 'approved'
        and (d.expiration_date is null or d.expiration_date >= p_as_of::date)
    ),
    count(*) filter (
      where d.verification_status = 'approved'
        and d.expiration_date is not null
        and d.expiration_date < p_as_of::date
    ),
    count(*) filter (where d.verification_status = 'rejected'),
    count(*) filter (where d.verification_status = 'pending')
  into v_approved, v_expired, v_rejected, v_pending
  from public.customer_documents d
  where d.customer_id = p_customer_id
    and d.deleted_at is null
    and d.status <> 'replaced'
    and d.document_type = any(p_types);

  if v_approved >= v_required then
    return 'approved';
  elsif v_expired > 0 then
    return 'expired';
  elsif v_pending > 0 then
    return 'pending_review';
  elsif v_rejected > 0 then
    return 'rejected';
  else
    return 'missing';
  end if;
end;
$$;

comment on function public.booking_readiness(uuid, public.approval_status, public.deposit_status, timestamptz) is
  'Derives release readiness from live records: customer details, approved and unexpired documents, deposit and approval. Never reads a stored ready flag.';

-- ---------------------------------------------------------------------------
-- Reservation -> rental conversion
--
-- Idempotent by construction: rentals.reservation_id is unique, and the
-- reservation row is locked and re-checked, so a duplicated request returns the
-- existing rental instead of creating a second one.
-- ---------------------------------------------------------------------------
create or replace function public.convert_reservation_to_rental(
  p_reservation_id uuid,
  p_actor uuid default null
)
returns table (rental_id uuid, rental_number text, already_converted boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res public.reservations;
  v_existing public.rentals;
  v_rental public.rentals;
  v_conflict text;
begin
  select * into v_res
  from public.reservations
  where id = p_reservation_id and deleted_at is null
  for update;

  if not found then
    raise exception 'RESERVATION_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Repeated request: hand back what already exists rather than duplicating.
  select * into v_existing
  from public.rentals
  where reservation_id = p_reservation_id and deleted_at is null;

  if found then
    return query select v_existing.id, v_existing.rental_number, true;
    return;
  end if;

  if v_res.reservation_status <> 'confirmed' then
    raise exception 'RESERVATION_NOT_CONFIRMED' using errcode = 'P0001';
  end if;

  if v_res.customer_id is null then
    raise exception 'RESERVATION_HAS_NO_CUSTOMER' using errcode = 'P0001';
  end if;

  -- Serialise against other work on this trailer, then confirm the window is
  -- still free ignoring this reservation's own footprint.
  perform pg_advisory_xact_lock(hashtextextended(v_res.trailer_id::text, 0));

  v_conflict := public.find_booking_conflict(
    v_res.trailer_id, v_res.start_at, v_res.end_at, v_res.id, null
  );
  if v_conflict is not null then
    raise exception 'UNAVAILABLE:%', v_conflict using errcode = 'P0001';
  end if;

  insert into public.rentals (
    reservation_id, quote_id, customer_id, trailer_id, location_id,
    start_at, scheduled_end_at,
    pickup_or_delivery, delivery_address_id, delivery_miles,
    status, approval_status,
    subtotal, discounts_total, fees_total, taxes_total,
    deposit_amount, total_amount, balance_due, currency,
    deposit_status,
    customer_notes,
    created_by, updated_by
  )
  values (
    v_res.id, v_res.quote_id, v_res.customer_id, v_res.trailer_id, v_res.location_id,
    v_res.start_at, v_res.end_at,
    v_res.pickup_or_delivery, v_res.delivery_address_id, v_res.delivery_miles,
    'approved',
    case when v_res.approval_status = 'approved'
      then 'approved'::public.approval_status
      else v_res.approval_status end,
    -- Pricing is copied from the reservation, which only the server could have
    -- written. Nothing is recalculated here, so the customer is charged exactly
    -- the figures they reviewed and approved.
    v_res.estimated_subtotal, v_res.discounts_total, v_res.fees_total,
    v_res.taxes_total, v_res.deposit_required, v_res.estimated_total,
    v_res.estimated_total, v_res.currency,
    v_res.deposit_status,
    v_res.customer_notes,
    p_actor, p_actor
  )
  returning * into v_rental;

  -- Rebuild the line items from the stored breakdown so the rental can explain
  -- its own total without re-running the pricing engine.
  insert into public.rental_items (
    rental_id, item_type, description, quantity, unit_price, total, sort_order, metadata
  )
  select
    v_rental.id,
    (item ->> 'item_type')::public.rental_item_type,
    item ->> 'description',
    coalesce((item ->> 'quantity')::numeric, 1),
    coalesce((item ->> 'unit_price')::numeric, 0),
    coalesce((item ->> 'total')::numeric, 0),
    coalesce((item ->> 'sort_order')::integer, ordinality::integer),
    coalesce(item -> 'metadata', '{}'::jsonb)
  from jsonb_array_elements(
    coalesce(v_res.pricing_breakdown -> 'items', '[]'::jsonb)
  ) with ordinality as t(item, ordinality);

  update public.reservations
  set reservation_status = 'converted',
      hold_expires_at = null,
      updated_by = p_actor
  where id = p_reservation_id;

  -- Hand the block over rather than dropping and recreating it: deleting first
  -- would leave a window in which the trailer looked free, and recreating it
  -- could then fail against the exclusion constraint.
  update public.trailer_availability_blocks
  set block_type = 'confirmed_rental',
      related_entity_type = 'rental',
      related_entity_id = v_rental.id,
      reason = 'Rental ' || v_rental.rental_number
  where related_entity_type = 'reservation'
    and related_entity_id = p_reservation_id
    and status = 'active';

  insert into public.reservation_status_history (
    reservation_id, previous_status, new_status, changed_by, reason, metadata
  )
  values (
    p_reservation_id, v_res.reservation_status, 'converted', p_actor,
    'Converted to rental ' || v_rental.rental_number,
    jsonb_build_object('rental_id', v_rental.id)
  );

  insert into public.rental_status_history (
    rental_id, previous_status, new_status, changed_by, reason
  )
  values (
    v_rental.id, null, 'approved', p_actor,
    'Created from reservation ' || v_res.reservation_number
  );

  insert into public.activity_logs (
    entity_type, entity_id, activity_type, description, user_id, metadata
  )
  values (
    'rental', v_rental.id, 'created',
    'Rental ' || v_rental.rental_number || ' created from reservation ' ||
      v_res.reservation_number || '.',
    p_actor,
    jsonb_build_object('reservation_id', p_reservation_id)
  );

  return query select v_rental.id, v_rental.rental_number, false;
end;
$$;

comment on function public.convert_reservation_to_rental(uuid, uuid) is
  'Atomically converts a confirmed reservation into a rental, transferring the availability block rather than recreating it. Repeated calls return the existing rental instead of duplicating.';

grant execute on function public.convert_reservation_to_rental(uuid, uuid)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Rental extension
-- ---------------------------------------------------------------------------
create or replace function public.extend_rental(
  p_rental_id uuid,
  p_new_end_at timestamptz,
  p_extension_amount numeric default 0,
  p_actor uuid default null,
  p_reason text default null
)
returns table (rental_id uuid, previous_end_at timestamptz, new_end_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rental public.rentals;
  v_conflict text;
  v_previous timestamptz;
begin
  select * into v_rental
  from public.rentals
  where id = p_rental_id and deleted_at is null
  for update;

  if not found then
    raise exception 'RENTAL_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_rental.status in ('cancelled', 'completed') then
    raise exception 'RENTAL_NOT_EXTENDABLE' using errcode = 'P0001';
  end if;

  v_previous := v_rental.scheduled_end_at;

  if p_new_end_at <= v_previous then
    raise exception 'EXTENSION_NOT_LATER' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_rental.trailer_id::text, 0));

  -- Check only the newly requested span, and ignore this rental's own footprint
  -- so it cannot collide with itself.
  v_conflict := public.find_booking_conflict(
    v_rental.trailer_id, v_previous, p_new_end_at, null, p_rental_id
  );
  if v_conflict is not null then
    raise exception 'UNAVAILABLE:%', v_conflict using errcode = 'P0001';
  end if;

  update public.rentals
  set scheduled_end_at = p_new_end_at,
      fees_total = fees_total + coalesce(p_extension_amount, 0),
      total_amount = total_amount + coalesce(p_extension_amount, 0),
      balance_due = balance_due + coalesce(p_extension_amount, 0),
      updated_by = p_actor
  where id = p_rental_id;

  update public.trailer_availability_blocks
  set end_at = p_new_end_at
  where related_entity_type = 'rental'
    and related_entity_id = p_rental_id
    and status = 'active';

  if coalesce(p_extension_amount, 0) <> 0 then
    insert into public.rental_items (
      rental_id, item_type, description, quantity, unit_price, total, sort_order
    )
    values (
      p_rental_id, 'extension',
      'Extension to ' || to_char(p_new_end_at, 'YYYY-MM-DD'),
      1, p_extension_amount, p_extension_amount,
      -- Aliased: this function's RETURNS TABLE declares a rental_id column, so
      -- an unqualified rental_id here resolves ambiguously against it.
      (select coalesce(max(ri.sort_order), 0) + 1
       from public.rental_items ri
       where ri.rental_id = p_rental_id)
    );
  end if;

  insert into public.rental_status_history (
    rental_id, previous_status, new_status, changed_by, reason, metadata
  )
  values (
    p_rental_id, v_rental.status, v_rental.status, p_actor,
    coalesce(p_reason, 'Rental extended'),
    jsonb_build_object(
      'previous_end_at', v_previous,
      'new_end_at', p_new_end_at,
      'extension_amount', p_extension_amount
    )
  );

  insert into public.activity_logs (
    entity_type, entity_id, activity_type, description, user_id, metadata
  )
  values (
    'rental', p_rental_id, 'extended',
    'Rental ' || v_rental.rental_number || ' extended to ' ||
      to_char(p_new_end_at, 'Mon DD, YYYY') || '.',
    p_actor,
    jsonb_build_object('previous_end_at', v_previous, 'new_end_at', p_new_end_at)
  );

  return query select p_rental_id, v_previous, p_new_end_at;
end;
$$;

comment on function public.extend_rental(uuid, timestamptz, numeric, uuid, text) is
  'Atomically extends a rental after verifying the new span is free, ignoring the rental''s own block so it cannot conflict with itself.';

grant execute on function public.extend_rental(uuid, timestamptz, numeric, uuid, text)
  to authenticated, service_role;
