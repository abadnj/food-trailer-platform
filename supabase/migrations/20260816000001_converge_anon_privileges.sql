-- ---------------------------------------------------------------------------
-- BLOCKER FIX: converge the `anon` privilege surface between local and hosted.
--
-- Found by dumping the hosted schema during the pre-Phase-3 audit and comparing
-- it to local. The two environments had drifted badly, and every previous
-- hardening migration had been written against what local looked like.
--
-- Root cause: a hosted Supabase project ships default privileges that grant the
-- API roles EXECUTE on every new function and full DML on every new table in
-- `public`. Local does not. Two consequences:
--
--  1. `revoke all ... from public` (migration 20260815000001) removed the PUBLIC
--     default, which was sufficient locally — but on hosted `anon` holds an
--     *explicit* grant that a PUBLIC revoke does not touch. Verified from the
--     hosted dump:
--         REVOKE ALL ON FUNCTION "public"."get_my_permissions"() FROM PUBLIC;
--         GRANT  ALL ON FUNCTION "public"."get_my_permissions"() TO "anon";
--     All nine privileged application functions were reachable by anon on
--     hosted, including the SECURITY DEFINER ones that bypass RLS by design:
--     extend_rental, convert_reservation_to_rental, create_reservation_hold,
--     booking_readiness, document_readiness_state, expire_stale_reservations.
--     Confirmed live: `expire_stale_reservations` executed for an anonymous
--     caller against hosted.
--
--  2. Phase 1's grants migration ADDED `grant select ... to anon` on the nine
--     catalogue tables but never revoked anything, so on hosted anon retained
--     SELECT, INSERT, UPDATE and DELETE on 35 tables — including audit_logs,
--     activity_logs, customers, profiles, roles, permissions, role_permissions,
--     user_roles, system_settings, pricing_rules and
--     trailer_availability_blocks. RLS was the only thing containing it.
--
-- Nothing was exposed in practice because the hosted database is still empty
-- (0 customers, 0 trailers, 0 reservations) and RLS blocked the table writes
-- that were reachable. The grants are wrong regardless: RLS must not be the sole
-- defence for a privilege the role has no reason to hold, and the SECURITY
-- DEFINER functions bypass RLS entirely the moment real data exists.
--
-- This migration states the intended surface explicitly instead of subtracting
-- from a default, so it produces the same end state on any environment
-- regardless of what that environment's defaults were.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. anon tables: revoke everything, then restore exactly Phase 1's documented
--    read-only public surface (see 20260812000010_grants.sql).
-- ---------------------------------------------------------------------------
revoke all privileges on all tables in schema public from anon;

grant select on
  public.locations,
  public.trailer_categories,
  public.trailers,
  public.trailer_features,
  public.trailer_feature_assignments,
  public.trailer_equipment,
  public.trailer_photos,
  public.delivery_zones,
  public.system_settings
to anon;

-- ---------------------------------------------------------------------------
-- 2. History tables are append-only through privilege, for authenticated too.
--    Hosted defaults had handed out write access here as well.
-- ---------------------------------------------------------------------------
revoke insert, update, delete on
  public.reservation_status_history,
  public.rental_status_history,
  public.audit_logs,
  public.activity_logs
from authenticated;

grant select on
  public.reservation_status_history,
  public.rental_status_history
to authenticated;

-- audit_logs and activity_logs keep the Phase 1 posture: staff may read and
-- append, never amend. INSERT is re-granted because the logging helpers run as
-- the caller.
grant select, insert on public.audit_logs, public.activity_logs to authenticated;

-- ---------------------------------------------------------------------------
-- 3. anon functions: revoke EXECUTE from anon on every application function,
--    then restore only what the public website genuinely calls.
--
--    Driven from pg_proc so a function added later cannot be missed, minus
--    extension-owned routines (btree_gist's gbt_* operator support), which are
--    internals rather than application surface.
-- ---------------------------------------------------------------------------
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
    where n.nspname = 'public'
      and d.objid is null
  loop
    execute format('revoke all on function %s from anon', fn.signature);
  end loop;
end $$;

-- Public availability checking: anonymous visitors compare dates before they
-- ever sign up. Both return only a boolean or a set of trailer ids.
grant execute on function public.is_trailer_available(uuid, timestamptz, timestamptz)
  to anon;
grant execute on function public.filter_available_trailers(uuid[], timestamptz, timestamptz)
  to anon;

-- Named inside RLS policy expressions, which are evaluated as the *querying*
-- role — without these, every anonymous read of the public catalogue fails with
-- "permission denied for function has_permission" and the public site goes down.
-- Safe to expose: each is scoped to auth.uid(), so an anonymous caller learns
-- only that it has no permissions and no customer record.
grant execute on function public.has_permission(text) to anon;
grant execute on function public.is_admin_user() to anon;
grant execute on function public.current_customer_id() to anon;

-- Back the generated normalized_email / normalized_phone columns, evaluated
-- during inserts. Pure string functions that touch no table.
grant execute on function public.normalize_email(text) to anon;
grant execute on function public.normalize_phone(text) to anon;

-- ---------------------------------------------------------------------------
-- 4. Stop the defaults reintroducing all of this for the next table or function.
--    Scoped to the roles that own migrations on each environment.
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
           revoke all on tables from anon',
        v_owner
      );
      execute format(
        'alter default privileges for role %I in schema public
           revoke all on functions from anon',
        v_owner
      );
      execute format(
        'alter default privileges for role %I in schema public
           revoke all on functions from public',
        v_owner
      );
    exception when insufficient_privilege then
      raise notice 'Skipped default privileges for role % (insufficient privilege)', v_owner;
    end;
  end loop;
end $$;
