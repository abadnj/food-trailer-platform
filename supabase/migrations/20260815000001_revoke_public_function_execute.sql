-- ---------------------------------------------------------------------------
-- BLOCKER FIX: revoke the default PUBLIC EXECUTE grant on application functions
--
-- PostgreSQL grants EXECUTE on every new function to PUBLIC unless it is
-- explicitly revoked. Adding `grant execute ... to authenticated` does not undo
-- that default — it only adds a second grantee. Every function in this schema
-- except create_reservation_hold (which revoked PUBLIC explicitly) was therefore
-- callable by the `anon` role through PostgREST.
--
-- That matters most for SECURITY DEFINER functions, which run with the owner's
-- rights and so bypass RLS entirely. Confirmed exploitable before this fix,
-- using nothing but the public anon key:
--
--   * extend_rental       — an anonymous caller moved a real rental's end date
--                           from 2036-01-15 to 2036-02-28, mutating booking data
--                           and its availability block, holding a trailer out of
--                           inventory for six extra weeks.
--   * booking_readiness   — returned another customer's document, deposit and
--                           approval state for an arbitrary customer id.
--   * document_readiness_state — same, for document status.
--   * convert_reservation_to_rental / expire_stale_reservations — reachable.
--
-- The fix is to revoke EXECUTE from PUBLIC and re-grant only to the roles that
-- genuinely need each function, then correct the default privileges so the next
-- function created does not reintroduce the same hole.
--
-- Deliberately preserved as anonymous-callable, because the public catalogue
-- depends on them and neither exposes customer data:
--   * is_trailer_available(uuid, timestamptz, timestamptz)
--   * filter_available_trailers(uuid[], timestamptz, timestamptz)
-- Both answer only "is this trailer free", never who holds it or why.
--
-- Extension-owned functions (btree_gist's gbt_*) are left untouched: they are
-- internal operator-class support routines, not application surface.
-- ---------------------------------------------------------------------------

do $$
declare
  fn record;
  -- Every function this application defines in the public schema, by signature.
  -- Driven from pg_proc rather than a hand-written list so a function added
  -- later cannot be silently missed, minus the extension internals.
begin
  for fn in
    select
      p.oid::regprocedure as signature,
      p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    left join pg_depend d
      on d.objid = p.oid
     and d.deptype = 'e'          -- owned by an extension
    where n.nspname = 'public'
      and d.objid is null          -- exclude extension-owned functions
  loop
    execute format('revoke all on function %s from public', fn.signature);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Re-grant, narrowly.
-- ---------------------------------------------------------------------------

-- Public availability. Anonymous visitors check dates before signing up, and
-- these return a boolean / a set of ids only.
grant execute on function public.is_trailer_available(uuid, timestamptz, timestamptz)
  to anon, authenticated, service_role;
grant execute on function public.filter_available_trailers(uuid[], timestamptz, timestamptz)
  to anon, authenticated, service_role;

-- Permission resolution for the caller's own session, and the customer-ownership
-- helper.
--
-- has_permission, is_admin_user and current_customer_id are named inside RLS
-- policy expressions, and a policy is evaluated as the *querying* role. anon
-- therefore needs EXECUTE on them or every anonymous read of the public
-- catalogue fails with "permission denied for function has_permission" — the
-- public site goes down. Safe to expose: each is scoped to auth.uid(), so an
-- anonymous caller learns only that it has no permissions and no customer,
-- which it already knows.
grant execute on function public.has_permission(text)
  to anon, authenticated, service_role;
grant execute on function public.is_admin_user()
  to anon, authenticated, service_role;
grant execute on function public.current_customer_id()
  to anon, authenticated, service_role;

-- These two are only ever called by signed-in sessions, never from a policy.
grant execute on function public.get_my_permissions() to authenticated, service_role;
grant execute on function public.user_role_names() to authenticated, service_role;

-- Reference data the UI reads to offer only legal transitions.
grant execute on function public.reservation_transition_allowed(
  public.reservation_status, public.reservation_status
) to authenticated, service_role;
grant execute on function public.rental_transition_allowed(
  public.rental_status, public.rental_status
) to authenticated, service_role;

-- Booking engine. Authenticated because staff and customer server actions run
-- with the caller's token; each function performs its own validation, and the
-- server actions gate on permissions before calling them.
grant execute on function public.create_reservation_hold(
  uuid, timestamptz, timestamptz, uuid, public.fulfillment_method, uuid,
  numeric, public.reservation_source, uuid, boolean, uuid, text, integer
) to authenticated, service_role;
grant execute on function public.convert_reservation_to_rental(uuid, uuid)
  to authenticated, service_role;
grant execute on function public.extend_rental(uuid, timestamptz, numeric, uuid, text)
  to authenticated, service_role;

-- Readiness and document state read customer records, so they stay off the
-- anonymous surface entirely.
grant execute on function public.booking_readiness(
  uuid, public.approval_status, public.deposit_status, timestamptz
) to authenticated, service_role;
grant execute on function public.document_readiness_state(
  uuid, public.customer_document_type[], timestamptz
) to authenticated, service_role;
grant execute on function public.document_expiry_state(date, integer)
  to authenticated, service_role;
grant execute on function public.find_booking_conflict(
  uuid, timestamptz, timestamptz, uuid, uuid
) to authenticated, service_role;

-- Maintenance sweep: server-side only. A scheduled job runs as service_role.
grant execute on function public.expire_stale_reservations(uuid) to service_role;

-- Lead conversion (Phase 1) is a staff operation.
grant execute on function public.convert_lead_to_customer(uuid, uuid, uuid)
  to authenticated, service_role;

-- Number generators are evaluated as column defaults during inserts, so the
-- inserting role needs EXECUTE.
grant execute on function public.generate_quote_number() to authenticated, service_role;
grant execute on function public.generate_reservation_number() to authenticated, service_role;
grant execute on function public.generate_rental_number() to authenticated, service_role;

-- Normalisation functions back generated columns, evaluated on insert/update.
grant execute on function public.normalize_email(text) to anon, authenticated, service_role;
grant execute on function public.normalize_phone(text) to anon, authenticated, service_role;

-- Small predicates used inside other functions and in policies.
grant execute on function public.reservation_occupies_trailer(public.reservation_status)
  to authenticated, service_role;
grant execute on function public.rental_occupies_trailer(public.rental_status)
  to authenticated, service_role;

-- set_updated_at and handle_new_user are trigger functions. They are invoked by
-- the trigger machinery as the table owner and are never called directly, so no
-- role grant is required.

-- ---------------------------------------------------------------------------
-- Future functions: stop the default PUBLIC grant at the source, so the next
-- migration that adds a function does not reopen this.
-- ---------------------------------------------------------------------------
do $$
declare
  v_owner text;
begin
  foreach v_owner in array array['postgres', 'supabase_admin']
  loop
    begin
      execute format(
        'alter default privileges for role %I in schema public
           revoke execute on functions from public',
        v_owner
      );
    exception when insufficient_privilege then
      raise notice 'Skipped default privileges for role % (insufficient privilege)', v_owner;
    end;
  end loop;
end $$;
