-- ---------------------------------------------------------------------------
-- Privilege hygiene: remove TRUNCATE and schema-shaping rights from the
-- client-facing roles.
--
-- Found while verifying Phase 2 grants. The default privileges that ship with
-- the local Supabase setup grant anon and authenticated the full table
-- privilege set on every table created in public — including TRUNCATE,
-- REFERENCES, TRIGGER and MAINTAIN. Phase 1's grants migration narrowed the DML
-- (anon has no SELECT on private tables, which is correct), but left these.
--
-- Why it matters: TRUNCATE is not a row-level operation, so ROW LEVEL SECURITY
-- cannot constrain it. A policy that correctly hides every row of audit_logs
-- does nothing to stop a TRUNCATE of the whole table. The same applies to the
-- reservation and rental history tables, whose append-only guarantee otherwise
-- rests on withholding INSERT/UPDATE/DELETE.
--
-- Scope of the real risk: PostgREST exposes no TRUNCATE verb, so this was not
-- reachable through the normal REST surface. It is a privilege-hygiene defect
-- rather than a live remote hole — but it removes RLS as the last line of
-- defence for any future code path, connection or tool that runs SQL as these
-- roles, so it is worth closing rather than reasoning around.
--
-- Verified before writing this: `set role anon; truncate
-- public.rental_status_history;` succeeded with no permission error.
--
-- This is additive and does not modify any Phase 1 migration. SELECT, INSERT,
-- UPDATE and DELETE are deliberately left exactly as Phase 1 and Phase 2 set
-- them; only the destructive and schema-shaping privileges are withdrawn.
-- ---------------------------------------------------------------------------

revoke truncate, references, trigger on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- MAINTAIN (VACUUM/ANALYZE/REINDEX/CLUSTER rights) exists from PostgreSQL 17.
-- Guarded so the migration stays portable to an older server.
do $$
begin
  if current_setting('server_version_num')::integer >= 170000 then
    execute 'revoke maintain on all tables in schema public from anon';
    execute 'revoke maintain on all tables in schema public from authenticated';
  end if;
end $$;

-- Future tables: without this, the next migration that creates a table
-- reintroduces exactly the same exposure. Scoped to the roles that own
-- migrations, which is what determines the defaults applied to new objects.
do $$
declare
  v_owner text;
begin
  foreach v_owner in array array['postgres', 'supabase_admin']
  loop
    begin
      execute format(
        'alter default privileges for role %I in schema public
           revoke truncate, references, trigger on tables from anon',
        v_owner
      );
      execute format(
        'alter default privileges for role %I in schema public
           revoke truncate, references, trigger on tables from authenticated',
        v_owner
      );
      if current_setting('server_version_num')::integer >= 170000 then
        execute format(
          'alter default privileges for role %I in schema public
             revoke maintain on tables from anon',
          v_owner
        );
        execute format(
          'alter default privileges for role %I in schema public
             revoke maintain on tables from authenticated',
          v_owner
        );
      end if;
    exception when insufficient_privilege then
      -- A hosted project may not let the migration role alter another owner's
      -- defaults. Skipping is correct: the explicit revokes above still apply
      -- to every table that exists.
      raise notice 'Skipped default privileges for role % (insufficient privilege)', v_owner;
    end;
  end loop;
end $$;
