-- Table-level privileges for the API roles.
--
-- RLS policies decide WHICH ROWS a role may touch, but Postgres checks
-- table-level GRANTs first — without these, every request fails with
-- "permission denied for table" before any policy is evaluated.
--
-- The two layers are complementary:
--   GRANT  -> which operations are possible at all
--   RLS    -> which rows those operations may see or change

-- ---------------------------------------------------------------------------
-- anon: read-only, and only the tables backing the public website.
-- RLS narrows these to website-visible / active / public rows.
-- ---------------------------------------------------------------------------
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
-- authenticated: full DML surface, with RLS as the authorization gate.
-- Staff permissions are enforced by policies calling public.has_permission().
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on
  public.locations,
  public.profiles,
  public.roles,
  public.permissions,
  public.role_permissions,
  public.user_roles,
  public.customers,
  public.customer_addresses,
  public.customer_contacts,
  public.leads,
  public.lead_activities,
  public.trailer_categories,
  public.trailers,
  public.trailer_features,
  public.trailer_feature_assignments,
  public.trailer_equipment,
  public.trailer_photos,
  public.trailer_availability_blocks,
  public.pricing_rules,
  public.fee_types,
  public.mileage_rates,
  public.delivery_zones,
  public.quotes,
  public.quote_items,
  public.system_settings,
  public.integration_connections,
  public.integration_events,
  public.webhook_events
to authenticated;

-- Audit and activity logs are append-only: no update or delete privilege,
-- so history cannot be rewritten even by a full administrator.
grant select, insert on public.audit_logs, public.activity_logs to authenticated;

-- Quote numbers are produced by a sequence-backed column default.
grant usage on sequence public.quote_number_seq to authenticated;

-- ---------------------------------------------------------------------------
-- service_role: trusted server-side context. Bypasses RLS, so it is used only
-- by vetted server actions — public quote/contact intake, which must write on
-- behalf of anonymous visitors after validation, and system jobs.
-- ---------------------------------------------------------------------------
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Function execution
-- ---------------------------------------------------------------------------
grant execute on function public.get_my_permissions() to authenticated;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.is_admin_user() to authenticated;
grant execute on function public.user_role_names() to authenticated;

-- ---------------------------------------------------------------------------
-- Future tables: keep these grants in force for anything added later by the
-- migration owner, so a new table is never silently unreachable.
-- ---------------------------------------------------------------------------
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
alter default privileges in schema public
  grant all on functions to service_role;
