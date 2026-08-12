-- Database constraint and function tests.
--
-- Run against a freshly reset local database:
--   npx supabase db reset
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f supabase/tests/database.test.sql
--
-- Any failed assertion raises an exception and aborts the script.

begin;

do $$
declare
  v_trailer_id uuid := 'a0000000-0000-0000-0000-000000000001';
  v_rented_id uuid := 'a0000000-0000-0000-0000-000000000002';
  v_cancelled_id uuid := 'a0000000-0000-0000-0000-000000000003';
  v_location_id uuid;
  v_ok boolean;
  v_count integer;
  v_updated_before timestamptz;
  v_updated_after timestamptz;
begin
  select id into v_location_id from public.locations where code = 'MAIN';

  -- -------------------------------------------------------------------------
  -- is_trailer_available
  -- -------------------------------------------------------------------------
  -- The rented trailer has an active block spanning now; overlapping requests
  -- must be unavailable.
  select public.is_trailer_available(v_rented_id, now(), now() + interval '1 day')
    into v_ok;
  if v_ok then
    raise exception 'FAIL: rented trailer reported available during its rental';
  end if;

  -- A request entirely after the block ends is available.
  select public.is_trailer_available(
    v_rented_id, now() + interval '60 days', now() + interval '62 days'
  ) into v_ok;
  if not v_ok then
    raise exception 'FAIL: rented trailer unavailable well after its rental ends';
  end if;

  -- A cancelled block must not affect availability.
  select public.is_trailer_available(
    v_cancelled_id, now() + interval '7 days', now() + interval '9 days'
  ) into v_ok;
  if not v_ok then
    raise exception 'FAIL: cancelled block still blocks availability';
  end if;

  -- Touching ranges do not conflict: request starts exactly when a block ends.
  select public.is_trailer_available(
    v_trailer_id, now() + interval '32 days', now() + interval '34 days'
  ) into v_ok;
  if not v_ok then
    raise exception 'FAIL: request starting when a block ends was rejected';
  end if;

  -- An inverted range is never available.
  select public.is_trailer_available(
    v_trailer_id, now() + interval '10 days', now() + interval '5 days'
  ) into v_ok;
  if v_ok then
    raise exception 'FAIL: inverted date range reported available';
  end if;

  -- -------------------------------------------------------------------------
  -- Normalization functions and generated columns
  -- -------------------------------------------------------------------------
  if public.normalize_email('  Maria.Gonzalez@Example.COM ')
     is distinct from 'maria.gonzalez@example.com' then
    raise exception 'FAIL: normalize_email did not lowercase and trim';
  end if;

  if public.normalize_phone('(713) 555-0111') is distinct from '7135550111' then
    raise exception 'FAIL: normalize_phone did not strip formatting';
  end if;

  select count(*) into v_count
  from public.customers
  where normalized_email = 'maria.gonzalez@example.com';
  if v_count <> 1 then
    raise exception 'FAIL: generated normalized_email column not populated';
  end if;

  -- -------------------------------------------------------------------------
  -- Constraints
  -- -------------------------------------------------------------------------
  -- Availability blocks must end after they start.
  begin
    insert into public.trailer_availability_blocks
      (trailer_id, start_at, end_at, block_type)
    values (v_trailer_id, now() + interval '5 days', now() + interval '1 day', 'maintenance');
    raise exception 'FAIL: inverted availability block was accepted';
  exception
    when check_violation then null;
  end;

  -- Unit numbers are unique among live trailers.
  begin
    insert into public.trailers (location_id, unit_number, slug, name)
    values (v_location_id, 'FT-101', 'duplicate-unit-test', 'Duplicate Unit Test');
    raise exception 'FAIL: duplicate unit_number was accepted';
  exception
    when unique_violation then null;
  end;

  -- Slugs are unique among live trailers.
  begin
    insert into public.trailers (location_id, unit_number, slug, name)
    values (v_location_id, 'FT-DUP-SLUG', 'the-workhorse-16ft-food-trailer', 'Duplicate Slug Test');
    raise exception 'FAIL: duplicate slug was accepted';
  exception
    when unique_violation then null;
  end;

  -- Negative rates are rejected.
  begin
    insert into public.trailers (location_id, unit_number, slug, name, daily_rate)
    values (v_location_id, 'FT-NEG', 'negative-rate-test', 'Negative Rate Test', -10);
    raise exception 'FAIL: negative daily_rate was accepted';
  exception
    when check_violation then null;
  end;

  -- Quote date ranges must be ordered.
  begin
    insert into public.quotes
      (location_id, quote_type, requested_start_date, requested_end_date)
    values (v_location_id, 'rental', current_date + 10, current_date + 5);
    raise exception 'FAIL: inverted quote date range was accepted';
  exception
    when check_violation then null;
  end;

  -- A customer must carry at least one identifying detail.
  begin
    insert into public.customers (phone) values ('7135550000');
    raise exception 'FAIL: customer with no identifying details was accepted';
  exception
    when check_violation then null;
  end;

  -- Delivery zones must have an outer radius greater than the inner one.
  begin
    insert into public.delivery_zones (location_id, name, radius_from, radius_to)
    values (v_location_id, 'Bad Zone', 50, 25);
    raise exception 'FAIL: inverted delivery zone radius was accepted';
  exception
    when check_violation then null;
  end;

  -- -------------------------------------------------------------------------
  -- Quote numbers
  -- -------------------------------------------------------------------------
  select count(*) into v_count
  from public.quotes
  where quote_number !~ '^Q-[0-9]{4}-[0-9]{6}$';
  if v_count > 0 then
    raise exception 'FAIL: % quote(s) have a malformed quote number', v_count;
  end if;

  select count(*) into v_count
  from (select quote_number from public.quotes group by quote_number having count(*) > 1) dupes;
  if v_count > 0 then
    raise exception 'FAIL: duplicate quote numbers exist';
  end if;

  -- -------------------------------------------------------------------------
  -- updated_at maintenance
  -- -------------------------------------------------------------------------
  -- Every table carrying updated_at must have a trigger keeping it current,
  -- otherwise the column silently goes stale.
  select count(*) into v_count
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.column_name = 'updated_at'
    and not exists (
      select 1
      from pg_trigger tg
      where tg.tgrelid = (quote_ident(c.table_schema) || '.' || quote_ident(c.table_name))::regclass
        and not tg.tgisinternal
        and tg.tgfoid = 'public.set_updated_at'::regproc
    );
  if v_count > 0 then
    raise exception 'FAIL: % table(s) with updated_at lack the set_updated_at trigger', v_count;
  end if;

  -- The trigger must actually advance the timestamp on update.
  select updated_at into v_updated_before from public.trailers where id = v_trailer_id;
  update public.trailers set short_description = short_description where id = v_trailer_id;
  select updated_at into v_updated_after from public.trailers where id = v_trailer_id;
  if v_updated_after <= v_updated_before then
    raise exception 'FAIL: updated_at did not advance on update (% -> %)',
      v_updated_before, v_updated_after;
  end if;

  -- -------------------------------------------------------------------------
  -- Storage
  -- -------------------------------------------------------------------------
  if not exists (select 1 from storage.buckets where id = 'trailer-images') then
    raise exception 'FAIL: the trailer-images storage bucket is missing';
  end if;

  select count(*) into v_count
  from pg_policies
  where schemaname = 'storage' and tablename = 'objects';
  if v_count < 4 then
    raise exception 'FAIL: expected read + write storage policies, found %', v_count;
  end if;

  -- -------------------------------------------------------------------------
  -- RLS is enabled on every application table
  -- -------------------------------------------------------------------------
  select count(*) into v_count
  from pg_tables t
  join pg_class c on c.relname = t.tablename and c.relnamespace = 'public'::regnamespace
  where t.schemaname = 'public' and not c.relrowsecurity;
  if v_count > 0 then
    raise exception 'FAIL: % public table(s) do not have RLS enabled', v_count;
  end if;

  -- Every table with RLS on also needs at least one policy, or it is simply
  -- unreachable rather than protected.
  select count(*) into v_count
  from pg_tables t
  join pg_class c on c.relname = t.tablename and c.relnamespace = 'public'::regnamespace
  where t.schemaname = 'public'
    and c.relrowsecurity
    and not exists (
      select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = t.tablename
    );
  if v_count > 0 then
    raise exception 'FAIL: % table(s) have RLS enabled but no policies', v_count;
  end if;

  raise notice 'All database tests passed.';
end $$;

rollback;
