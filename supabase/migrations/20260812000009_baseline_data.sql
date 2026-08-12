-- Baseline reference data required in every environment (production included).
-- Development-only sample data lives in supabase/seed.sql instead.

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
insert into public.roles (name, description) values
  ('super_admin', 'Full access to everything, including roles and settings'),
  ('admin', 'Full operational access'),
  ('operations', 'Manages trailers, availability and maintenance'),
  ('sales', 'Manages leads, customers and quotes'),
  ('customer_service', 'Views customers and quotes, manages leads'),
  ('read_only', 'Read-only access to admin data'),
  ('customer', 'Customer portal access');

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------
insert into public.permissions (code, description) values
  ('admin.access', 'Can access the admin application'),
  ('customers.view', 'View customers'),
  ('customers.create', 'Create customers'),
  ('customers.edit', 'Edit customers'),
  ('trailers.view', 'View trailers (including non-public)'),
  ('trailers.create', 'Create trailers'),
  ('trailers.edit', 'Edit trailers, photos, features, equipment, availability'),
  ('quotes.view', 'View quotes'),
  ('quotes.edit', 'Create and edit quotes'),
  ('leads.view', 'View leads'),
  ('leads.edit', 'Create, edit and convert leads'),
  ('pricing.view', 'View pricing rules and fees'),
  ('pricing.edit', 'Edit pricing rules and fees'),
  ('settings.view', 'View system settings and integrations'),
  ('settings.edit', 'Edit system settings, roles and integrations');

-- ---------------------------------------------------------------------------
-- Role -> permission grants
-- ---------------------------------------------------------------------------
-- super_admin and admin: everything
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.name in ('super_admin', 'admin');

-- operations: trailers + availability + view customers/quotes
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'admin.access', 'trailers.view', 'trailers.create', 'trailers.edit',
  'customers.view', 'quotes.view', 'pricing.view'
)
where r.name = 'operations';

-- sales: customers, leads, quotes, pricing view
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'admin.access', 'customers.view', 'customers.create', 'customers.edit',
  'leads.view', 'leads.edit', 'quotes.view', 'quotes.edit',
  'trailers.view', 'pricing.view'
)
where r.name = 'sales';

-- customer_service: view customers/quotes/trailers, manage leads
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'admin.access', 'customers.view', 'leads.view', 'leads.edit',
  'quotes.view', 'trailers.view'
)
where r.name = 'customer_service';

-- read_only: view everything
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'admin.access', 'customers.view', 'leads.view', 'quotes.view',
  'trailers.view', 'pricing.view', 'settings.view'
)
where r.name = 'read_only';

-- customer role gets no admin permissions.

-- ---------------------------------------------------------------------------
-- Default location
-- ---------------------------------------------------------------------------
insert into public.locations (name, code, address_line_1, city, state, postal_code, country, phone, email, timezone)
values (
  'Main Yard',
  'MAIN',
  '100 Commerce Drive',
  'Houston',
  'TX',
  '77001',
  'US',
  '(713) 555-0100',
  'info@example.com',
  'America/Chicago'
);

-- ---------------------------------------------------------------------------
-- Trailer categories
-- ---------------------------------------------------------------------------
insert into public.trailer_categories (name, slug, description, sort_order) values
  ('Food Trailer', 'food-trailer', 'Fully equipped mobile kitchens ready for food service.', 1),
  ('Concession Trailer', 'concession-trailer', 'Concession-style trailers for events, fairs and festivals.', 2),
  ('Commercial Kitchen Trailer', 'commercial-kitchen-trailer', 'Heavy-duty commercial kitchen trailers for high-volume production.', 3),
  ('Beverage Trailer', 'beverage-trailer', 'Coffee, smoothie and beverage service trailers.', 4),
  ('Specialty Trailer', 'specialty-trailer', 'Custom and specialty-purpose trailers.', 5);

-- ---------------------------------------------------------------------------
-- Trailer features
-- ---------------------------------------------------------------------------
insert into public.trailer_features (name, slug, category, icon_name) values
  ('Refrigerator', 'refrigerator', 'refrigeration', 'refrigerator'),
  ('Freezer', 'freezer', 'refrigeration', 'snowflake'),
  ('Fryer', 'fryer', 'cooking', 'flame'),
  ('Grill', 'grill', 'cooking', 'flame'),
  ('Flat Top', 'flat-top', 'cooking', 'square'),
  ('Hood', 'hood', 'safety', 'wind'),
  ('Fire Suppression', 'fire-suppression', 'safety', 'shield'),
  ('Generator', 'generator', 'electrical', 'zap'),
  ('Air Conditioning', 'air-conditioning', 'comfort', 'thermometer'),
  ('Three Compartment Sink', 'three-compartment-sink', 'plumbing', 'droplets'),
  ('Hand Wash Sink', 'hand-wash-sink', 'plumbing', 'droplets'),
  ('Water Heater', 'water-heater', 'plumbing', 'flame'),
  ('Serving Window', 'serving-window', 'service', 'panel-top'),
  ('Prep Table', 'prep-table', 'service', 'table');

-- ---------------------------------------------------------------------------
-- Fee types
-- ---------------------------------------------------------------------------
insert into public.fee_types (code, name, description, calculation_type, default_amount, is_taxable) values
  ('security_deposit', 'Security Deposit', 'Refundable security deposit', 'flat', 500.00, false),
  ('cleaning', 'Cleaning Fee', 'Standard cleaning fee', 'flat', 150.00, true),
  ('delivery', 'Delivery Fee', 'Delivery to customer location', 'flat', 100.00, true),
  ('mileage', 'Mileage Fee', 'Per-mile delivery charge', 'per_mile', 2.50, true),
  ('setup', 'Setup Fee', 'On-site setup service', 'flat', 75.00, true),
  ('pickup', 'Pickup Fee', 'Pickup from customer location', 'flat', 100.00, true),
  ('generator', 'Generator Rental', 'Generator rental per day', 'per_day', 45.00, true),
  ('equipment', 'Equipment Rental', 'Additional equipment rental', 'flat', 0.00, true),
  ('late_fee', 'Late Return Fee', 'Fee for late returns, per day', 'per_day', 100.00, false),
  ('damage', 'Damage Fee', 'Assessed damage charge', 'flat', 0.00, false),
  ('extension', 'Extension Fee', 'Rental extension processing', 'flat', 25.00, false),
  ('processing', 'Processing Fee', 'Administrative processing fee', 'flat', 15.00, true);

-- ---------------------------------------------------------------------------
-- System settings
-- ---------------------------------------------------------------------------
insert into public.system_settings (key, value, description, category, is_public) values
  ('company_name', '"Lone Star Food Trailers"', 'Company display name', 'company', true),
  ('company_phone', '"(713) 555-0100"', 'Primary phone number', 'company', true),
  ('company_email', '"info@example.com"', 'Primary contact email', 'company', true),
  ('default_currency', '"USD"', 'Default currency code', 'pricing_defaults', true),
  ('default_timezone', '"America/Chicago"', 'Default timezone', 'company', false),
  ('reservation_hold_minutes', '30', 'Minutes a reservation hold lasts before expiring', 'rental_defaults', false),
  ('default_minimum_rental_days', '2', 'Default minimum rental duration in days', 'rental_defaults', true),
  ('default_cleaning_fee', '150', 'Default cleaning fee (USD)', 'pricing_defaults', false),
  ('default_security_deposit', '500', 'Default security deposit (USD)', 'pricing_defaults', false),
  ('default_mileage_rate', '2.5', 'Default mileage rate per mile (USD)', 'pricing_defaults', false),
  ('quote_expiration_days', '14', 'Days until a sent quote expires', 'quote_defaults', false),
  ('seo_site_title', '"Lone Star Food Trailers — Rent. Buy. Build."', 'Default site title', 'seo', true),
  ('seo_site_description', '"Food trailer rentals, sales and custom manufacturing. Rent a fully equipped mobile kitchen, buy a trailer, or build your dream rig."', 'Default meta description', 'seo', true);

-- ---------------------------------------------------------------------------
-- Integration connection placeholders (all disconnected)
-- ---------------------------------------------------------------------------
insert into public.integration_connections (provider, status) values
  ('zoho_crm', 'not_connected'),
  ('zoho_books', 'not_connected'),
  ('zoho_creator', 'not_connected'),
  ('zoho_flow', 'not_connected'),
  ('zoho_sign', 'not_connected'),
  ('stripe', 'not_connected'),
  ('meta', 'not_connected'),
  ('quo', 'not_connected');
