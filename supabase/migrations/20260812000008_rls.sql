-- Row Level Security for all application tables.
--
-- Principles:
--  * Anonymous users can read only website-visible catalog data and public settings.
--  * Staff access is permission-based via public.has_permission().
--  * Customers can read only rows linked to their own auth account.
--  * Public quote/contact submissions are performed server-side with the
--    service role (which bypasses RLS) after validation.

alter table public.locations enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
alter table public.customers enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.customer_contacts enable row level security;
alter table public.leads enable row level security;
alter table public.lead_activities enable row level security;
alter table public.trailer_categories enable row level security;
alter table public.trailers enable row level security;
alter table public.trailer_features enable row level security;
alter table public.trailer_feature_assignments enable row level security;
alter table public.trailer_equipment enable row level security;
alter table public.trailer_photos enable row level security;
alter table public.trailer_availability_blocks enable row level security;
alter table public.pricing_rules enable row level security;
alter table public.fee_types enable row level security;
alter table public.mileage_rates enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
alter table public.system_settings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.activity_logs enable row level security;
alter table public.integration_connections enable row level security;
alter table public.integration_events enable row level security;
alter table public.webhook_events enable row level security;

-- ---------------------------------------------------------------------------
-- Locations
-- ---------------------------------------------------------------------------
create policy "Public can view active locations"
  on public.locations for select
  using (is_active = true or public.is_admin_user());

create policy "Settings editors can manage locations"
  on public.locations for all
  using (public.has_permission('settings.edit'))
  with check (public.has_permission('settings.edit'));

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create policy "Users can view own profile"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin_user());

create policy "Users can update own profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Roles / permissions (read for admins; managed by settings editors)
-- ---------------------------------------------------------------------------
create policy "Admins can view roles"
  on public.roles for select
  using (public.is_admin_user());

create policy "Settings editors can manage roles"
  on public.roles for all
  using (public.has_permission('settings.edit'))
  with check (public.has_permission('settings.edit'));

create policy "Admins can view permissions"
  on public.permissions for select
  using (public.is_admin_user());

create policy "Settings editors can manage permissions"
  on public.permissions for all
  using (public.has_permission('settings.edit'))
  with check (public.has_permission('settings.edit'));

create policy "Admins can view role permissions"
  on public.role_permissions for select
  using (public.is_admin_user());

create policy "Settings editors can manage role permissions"
  on public.role_permissions for all
  using (public.has_permission('settings.edit'))
  with check (public.has_permission('settings.edit'));

create policy "Users can view own role assignments"
  on public.user_roles for select
  using (user_id = auth.uid() or public.is_admin_user());

create policy "Settings editors can manage user roles"
  on public.user_roles for all
  using (public.has_permission('settings.edit'))
  with check (public.has_permission('settings.edit'));

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create policy "Staff can view customers"
  on public.customers for select
  using (
    public.has_permission('customers.view')
    or (auth_user_id is not null and auth_user_id = auth.uid())
  );

create policy "Staff can create customers"
  on public.customers for insert
  with check (public.has_permission('customers.create'));

create policy "Staff can edit customers"
  on public.customers for update
  using (public.has_permission('customers.edit'))
  with check (public.has_permission('customers.edit'));

create policy "Staff can view customer addresses"
  on public.customer_addresses for select
  using (
    public.has_permission('customers.view')
    or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.auth_user_id = auth.uid()
    )
  );

create policy "Staff can manage customer addresses"
  on public.customer_addresses for all
  using (public.has_permission('customers.edit'))
  with check (public.has_permission('customers.edit'));

create policy "Staff can view customer contacts"
  on public.customer_contacts for select
  using (public.has_permission('customers.view'));

create policy "Staff can manage customer contacts"
  on public.customer_contacts for all
  using (public.has_permission('customers.edit'))
  with check (public.has_permission('customers.edit'));

-- ---------------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------------
create policy "Staff can view leads"
  on public.leads for select
  using (public.has_permission('leads.view'));

create policy "Staff can manage leads"
  on public.leads for insert
  with check (public.has_permission('leads.edit'));

create policy "Staff can edit leads"
  on public.leads for update
  using (public.has_permission('leads.edit'))
  with check (public.has_permission('leads.edit'));

create policy "Staff can view lead activities"
  on public.lead_activities for select
  using (public.has_permission('leads.view'));

create policy "Staff can add lead activities"
  on public.lead_activities for insert
  with check (public.has_permission('leads.edit'));

-- ---------------------------------------------------------------------------
-- Trailer catalog
-- ---------------------------------------------------------------------------
create policy "Public can view active trailer categories"
  on public.trailer_categories for select
  using (is_active = true or public.has_permission('trailers.view'));

create policy "Staff can manage trailer categories"
  on public.trailer_categories for all
  using (public.has_permission('trailers.edit'))
  with check (public.has_permission('trailers.edit'));

create policy "Public can view website-visible trailers"
  on public.trailers for select
  using (
    (website_visible = true and deleted_at is null)
    or public.has_permission('trailers.view')
  );

create policy "Staff can create trailers"
  on public.trailers for insert
  with check (public.has_permission('trailers.create'));

create policy "Staff can edit trailers"
  on public.trailers for update
  using (public.has_permission('trailers.edit'))
  with check (public.has_permission('trailers.edit'));

create policy "Public can view trailer features"
  on public.trailer_features for select
  using (true);

create policy "Staff can manage trailer features"
  on public.trailer_features for all
  using (public.has_permission('trailers.edit'))
  with check (public.has_permission('trailers.edit'));

create policy "Public can view feature assignments of visible trailers"
  on public.trailer_feature_assignments for select
  using (
    public.has_permission('trailers.view')
    or exists (
      select 1 from public.trailers t
      where t.id = trailer_id and t.website_visible = true and t.deleted_at is null
    )
  );

create policy "Staff can manage feature assignments"
  on public.trailer_feature_assignments for all
  using (public.has_permission('trailers.edit'))
  with check (public.has_permission('trailers.edit'));

create policy "Public can view equipment of visible trailers"
  on public.trailer_equipment for select
  using (
    public.has_permission('trailers.view')
    or (
      is_active = true
      and exists (
        select 1 from public.trailers t
        where t.id = trailer_id and t.website_visible = true and t.deleted_at is null
      )
    )
  );

create policy "Staff can manage trailer equipment"
  on public.trailer_equipment for all
  using (public.has_permission('trailers.edit'))
  with check (public.has_permission('trailers.edit'));

create policy "Public can view photos of visible trailers"
  on public.trailer_photos for select
  using (
    public.has_permission('trailers.view')
    or (
      website_visible = true
      and exists (
        select 1 from public.trailers t
        where t.id = trailer_id and t.website_visible = true and t.deleted_at is null
      )
    )
  );

create policy "Staff can manage trailer photos"
  on public.trailer_photos for all
  using (public.has_permission('trailers.edit'))
  with check (public.has_permission('trailers.edit'));

-- ---------------------------------------------------------------------------
-- Availability blocks (never public; availability is exposed via function)
-- ---------------------------------------------------------------------------
create policy "Staff can view availability blocks"
  on public.trailer_availability_blocks for select
  using (public.has_permission('trailers.view'));

create policy "Staff can manage availability blocks"
  on public.trailer_availability_blocks for all
  using (public.has_permission('trailers.edit'))
  with check (public.has_permission('trailers.edit'));

-- ---------------------------------------------------------------------------
-- Pricing
-- ---------------------------------------------------------------------------
create policy "Staff can view pricing rules"
  on public.pricing_rules for select
  using (public.has_permission('pricing.view'));

create policy "Staff can manage pricing rules"
  on public.pricing_rules for all
  using (public.has_permission('pricing.edit'))
  with check (public.has_permission('pricing.edit'));

create policy "Staff can view fee types"
  on public.fee_types for select
  using (public.has_permission('pricing.view'));

create policy "Staff can manage fee types"
  on public.fee_types for all
  using (public.has_permission('pricing.edit'))
  with check (public.has_permission('pricing.edit'));

create policy "Staff can view mileage rates"
  on public.mileage_rates for select
  using (public.has_permission('pricing.view'));

create policy "Staff can manage mileage rates"
  on public.mileage_rates for all
  using (public.has_permission('pricing.edit'))
  with check (public.has_permission('pricing.edit'));

create policy "Public can view active delivery zones"
  on public.delivery_zones for select
  using (is_active = true or public.has_permission('pricing.view'));

create policy "Staff can manage delivery zones"
  on public.delivery_zones for all
  using (public.has_permission('pricing.edit'))
  with check (public.has_permission('pricing.edit'));

-- ---------------------------------------------------------------------------
-- Quotes
-- ---------------------------------------------------------------------------
create policy "Staff and owners can view quotes"
  on public.quotes for select
  using (
    public.has_permission('quotes.view')
    or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.auth_user_id = auth.uid()
    )
  );

create policy "Staff can create quotes"
  on public.quotes for insert
  with check (public.has_permission('quotes.edit'));

create policy "Staff can edit quotes"
  on public.quotes for update
  using (public.has_permission('quotes.edit'))
  with check (public.has_permission('quotes.edit'));

create policy "Staff and owners can view quote items"
  on public.quote_items for select
  using (
    public.has_permission('quotes.view')
    or exists (
      select 1
      from public.quotes q
      join public.customers c on c.id = q.customer_id
      where q.id = quote_id and c.auth_user_id = auth.uid()
    )
  );

create policy "Staff can manage quote items"
  on public.quote_items for all
  using (public.has_permission('quotes.edit'))
  with check (public.has_permission('quotes.edit'));

-- ---------------------------------------------------------------------------
-- System settings
-- ---------------------------------------------------------------------------
create policy "Public can view public settings"
  on public.system_settings for select
  using (is_public = true or public.has_permission('settings.view'));

create policy "Settings editors can manage settings"
  on public.system_settings for update
  using (public.has_permission('settings.edit'))
  with check (public.has_permission('settings.edit'));

create policy "Settings editors can add settings"
  on public.system_settings for insert
  with check (public.has_permission('settings.edit'));

-- ---------------------------------------------------------------------------
-- Audit / activity logs (append-only; no update/delete policies exist)
-- ---------------------------------------------------------------------------
create policy "Admins can view audit logs"
  on public.audit_logs for select
  using (public.is_admin_user());

create policy "Admins can insert audit logs"
  on public.audit_logs for insert
  with check (public.is_admin_user() and (user_id is null or user_id = auth.uid()));

create policy "Admins can view activity logs"
  on public.activity_logs for select
  using (public.is_admin_user());

create policy "Admins can insert activity logs"
  on public.activity_logs for insert
  with check (public.is_admin_user() and (user_id is null or user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Integrations (settings editors only; payloads never public)
-- ---------------------------------------------------------------------------
create policy "Settings viewers can view integration connections"
  on public.integration_connections for select
  using (public.has_permission('settings.view'));

create policy "Settings editors can manage integration connections"
  on public.integration_connections for all
  using (public.has_permission('settings.edit'))
  with check (public.has_permission('settings.edit'));

create policy "Settings viewers can view integration events"
  on public.integration_events for select
  using (public.has_permission('settings.view'));

create policy "Settings viewers can view webhook events"
  on public.webhook_events for select
  using (public.has_permission('settings.view'));

-- ---------------------------------------------------------------------------
-- Storage policies for trailer images
-- ---------------------------------------------------------------------------
create policy "Public can view trailer images"
  on storage.objects for select
  using (bucket_id = 'trailer-images');

create policy "Staff can upload trailer images"
  on storage.objects for insert
  with check (bucket_id = 'trailer-images' and public.has_permission('trailers.edit'));

create policy "Staff can update trailer images"
  on storage.objects for update
  using (bucket_id = 'trailer-images' and public.has_permission('trailers.edit'));

create policy "Staff can delete trailer images"
  on storage.objects for delete
  using (bucket_id = 'trailer-images' and public.has_permission('trailers.edit'));
