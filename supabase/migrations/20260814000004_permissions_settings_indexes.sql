-- ---------------------------------------------------------------------------
-- Phase 2: permissions, role defaults, settings and indexes
--
-- Phase 1 granted "everything" to super_admin/admin with a cross join that ran
-- once at seed time. New permission rows are therefore NOT picked up
-- retroactively, so every Phase 2 permission is granted explicitly here.
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
  ('reservations.view',   'View reservations'),
  ('reservations.create', 'Create reservations on a customer''s behalf'),
  ('reservations.edit',   'Edit reservation details and extend holds'),
  ('reservations.approve','Approve or reject reservations'),
  ('reservations.cancel', 'Cancel reservations'),
  ('rentals.view',        'View rentals'),
  ('rentals.create',      'Create rentals and convert reservations'),
  ('rentals.edit',        'Edit rental details and operational status'),
  ('rentals.approve',     'Approve or reject rentals'),
  ('rentals.cancel',      'Cancel rentals'),
  ('rentals.extend',      'Extend a rental''s scheduled end date'),
  ('documents.view',      'View customer documents and metadata'),
  ('documents.verify',    'Approve customer documents'),
  ('documents.reject',    'Reject customer documents or request replacement'),
  ('deposits.view',       'View deposit status and amounts'),
  ('deposits.edit',       'Record deposit status changes'),
  ('calendar.view',       'View the operational booking calendar')
on conflict (code) do nothing;

-- super_admin and admin: all Phase 2 permissions.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'reservations.view', 'reservations.create', 'reservations.edit',
  'reservations.approve', 'reservations.cancel',
  'rentals.view', 'rentals.create', 'rentals.edit', 'rentals.approve',
  'rentals.cancel', 'rentals.extend',
  'documents.view', 'documents.verify', 'documents.reject',
  'deposits.view', 'deposits.edit', 'calendar.view'
)
where r.name in ('super_admin', 'admin')
on conflict do nothing;

-- operations: runs the yard. Full rental operations and the calendar, and can
-- verify documents, but cannot approve reservations or touch deposits.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'reservations.view', 'reservations.edit',
  'rentals.view', 'rentals.edit', 'rentals.extend',
  'documents.view', 'documents.verify', 'documents.reject',
  'deposits.view', 'calendar.view'
)
where r.name = 'operations'
on conflict do nothing;

-- sales: books business. Creates and approves reservations, converts them to
-- rentals, but does not run day-to-day rental operations or extensions.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'reservations.view', 'reservations.create', 'reservations.edit',
  'reservations.approve', 'reservations.cancel',
  'rentals.view', 'rentals.create',
  'documents.view', 'deposits.view', 'calendar.view'
)
where r.name = 'sales'
on conflict do nothing;

-- customer_service: answers questions. Read-only across the engine, with no
-- authority to approve, cancel, price, or change deposits.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'reservations.view', 'rentals.view', 'documents.view', 'calendar.view'
)
where r.name = 'customer_service'
on conflict do nothing;

-- read_only: view only.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code in (
  'reservations.view', 'rentals.view', 'documents.view',
  'deposits.view', 'calendar.view'
)
where r.name = 'read_only'
on conflict do nothing;

-- The customer role deliberately receives no Phase 2 admin permissions.
-- Customer access to their own records comes from RLS keyed on
-- customers.auth_user_id, not from the staff permission system.

-- ---------------------------------------------------------------------------
-- Phase 2 settings
-- ---------------------------------------------------------------------------
-- reservation_hold_minutes is NOT set here: Phase 1 baseline data already
-- defines it (30). Application code reads that setting and falls back to 15
-- only when the row is absent.
insert into public.system_settings (key, value, description, category, is_public) values
  (
    'document_expiry_warning_days',
    '30'::jsonb,
    'Days before a document expires that it is reported as expiring soon.',
    'rental_defaults',
    false
  ),
  (
    'reservation_requires_approval',
    'true'::jsonb,
    'Whether new customer reservations require staff approval before conversion.',
    'rental_defaults',
    false
  ),
  (
    'reservation_requires_documents',
    'true'::jsonb,
    'Whether a driver''s licence and insurance are required before release.',
    'rental_defaults',
    false
  ),
  (
    'delivery_round_trip',
    'true'::jsonb,
    'Whether delivery mileage is charged for the return leg as well as the outbound leg.',
    'pricing_defaults',
    false
  )
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Indexes
--
-- Chosen for the queries this phase actually issues: overlap scans per trailer,
-- customer portal lists, admin queues filtered by status, the expiry sweep and
-- the calendar's date-range window.
-- ---------------------------------------------------------------------------

-- Reservations
create index idx_reservations_trailer_id on public.reservations (trailer_id);
create index idx_reservations_customer_id on public.reservations (customer_id);
create index idx_reservations_location_id on public.reservations (location_id);
create index idx_reservations_status on public.reservations (reservation_status);
create index idx_reservations_start_at on public.reservations (start_at);
create index idx_reservations_end_at on public.reservations (end_at);
create index idx_reservations_quote_id on public.reservations (quote_id) where quote_id is not null;

-- The overlap check scans live reservations for one trailer by range.
create index idx_reservations_active_range
  on public.reservations (trailer_id, start_at, end_at)
  where deleted_at is null
    and reservation_status in (
      'temporary_hold', 'awaiting_documents', 'awaiting_contract',
      'awaiting_payment', 'awaiting_approval', 'confirmed'
    );

-- The expiry sweep only ever looks at holds that have an expiry in the past.
create index idx_reservations_hold_expiry
  on public.reservations (hold_expires_at)
  where reservation_status = 'temporary_hold' and hold_expires_at is not null;

create index idx_reservation_status_history_reservation
  on public.reservation_status_history (reservation_id, created_at desc);

-- Rentals
create index idx_rentals_trailer_id on public.rentals (trailer_id);
create index idx_rentals_customer_id on public.rentals (customer_id);
create index idx_rentals_location_id on public.rentals (location_id);
create index idx_rentals_status on public.rentals (status);
create index idx_rentals_start_at on public.rentals (start_at);
create index idx_rentals_scheduled_end_at on public.rentals (scheduled_end_at);

create index idx_rentals_active_range
  on public.rentals (trailer_id, start_at, scheduled_end_at)
  where deleted_at is null
    and status not in ('cancelled', 'completed');

-- Portal history pages read one customer's rentals newest-first.
create index idx_rentals_customer_recent
  on public.rentals (customer_id, start_at desc)
  where deleted_at is null;

create index idx_rental_items_rental_id on public.rental_items (rental_id, sort_order);
create index idx_rental_status_history_rental
  on public.rental_status_history (rental_id, created_at desc);

-- Documents
create index idx_customer_documents_customer on public.customer_documents (customer_id);
create index idx_customer_documents_reservation
  on public.customer_documents (reservation_id) where reservation_id is not null;
create index idx_customer_documents_rental
  on public.customer_documents (rental_id) where rental_id is not null;
create index idx_customer_documents_type on public.customer_documents (document_type);
create index idx_customer_documents_status on public.customer_documents (status);
create index idx_customer_documents_expiration
  on public.customer_documents (expiration_date) where expiration_date is not null;

-- The admin review queue is the hot path: pending documents, oldest first.
create index idx_customer_documents_review_queue
  on public.customer_documents (verification_status, created_at)
  where deleted_at is null and verification_status = 'pending';
