-- ---------------------------------------------------------------------------
-- Phase 2: customer documents (driver's licences, insurance, identification)
--
-- These are the most sensitive records in the system. Design choices that follow
-- from that:
--
--  * Storage is a PRIVATE bucket. There are no public URLs for a driver's
--    licence; reads go through short-lived signed URLs issued server-side.
--  * Paths are built from UUIDs only. A path must never contain a name, an
--    email address or a licence number, because object paths leak through logs,
--    error messages and browser history.
--  * Ownership is derived from the authenticated identity, never from a
--    client-supplied customer_id.
--  * Documents are versioned by replacement rather than overwritten, so a
--    rejected or expired document remains auditable.
-- ---------------------------------------------------------------------------

create type public.customer_document_type as enum (
  'drivers_license_front',
  'drivers_license_back',
  'insurance',
  'business_license',
  'identification',
  'additional_driver_license',
  'other'
);

create type public.customer_document_status as enum (
  'uploaded', 'under_review', 'approved', 'rejected', 'expired', 'replaced'
);

create type public.document_verification_status as enum (
  'pending', 'approved', 'rejected'
);

create table public.customer_documents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  reservation_id uuid references public.reservations (id) on delete set null,
  rental_id uuid references public.rentals (id) on delete set null,

  document_type public.customer_document_type not null,

  storage_bucket text not null default 'customer-documents',
  storage_path text not null unique,
  original_filename text,
  mime_type text not null,
  file_size integer not null check (file_size > 0),

  issue_date date,
  expiration_date date,

  status public.customer_document_status not null default 'uploaded',
  verification_status public.document_verification_status not null default 'pending',
  verified_by uuid references auth.users (id) on delete set null,
  verified_at timestamptz,
  rejection_reason text,

  version integer not null default 1 check (version > 0),
  replaced_document_id uuid references public.customer_documents (id) on delete set null,

  metadata jsonb not null default '{}'::jsonb,

  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  -- A rejection must say why; an approval must record who and when. Without
  -- these the verification trail is not reconstructable.
  constraint customer_documents_rejection_reason_check check (
    verification_status <> 'rejected' or rejection_reason is not null
  ),
  constraint customer_documents_verified_by_check check (
    verification_status = 'pending'
      or (verified_by is not null and verified_at is not null)
  ),
  constraint customer_documents_dates_check check (
    expiration_date is null or issue_date is null or expiration_date >= issue_date
  ),
  -- Only image and PDF types are ever stored; this mirrors the bucket
  -- restriction so the row cannot claim a type the bucket would refuse.
  constraint customer_documents_mime_check check (
    mime_type in (
      'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'
    )
  ),
  constraint customer_documents_no_self_replace check (
    replaced_document_id is null or replaced_document_id <> id
  )
);

create trigger set_customer_documents_updated_at
  before update on public.customer_documents
  for each row execute function public.set_updated_at();

comment on table public.customer_documents is
  'Customer identity and insurance documents. Files live in a private bucket and are served only through short-lived signed URLs. Ownership is derived server-side from the authenticated user, never from client input.';
comment on column public.customer_documents.storage_path is
  'customers/{customer_id}/documents/{document_id}/{filename}. UUID segments only: paths surface in logs and history, so they must not carry names, emails or licence numbers.';
comment on column public.customer_documents.replaced_document_id is
  'Set on the NEW document, pointing at the one it supersedes. Superseded rows move to status = replaced rather than being deleted, keeping the trail intact.';

-- Only one live document of each type per customer. Superseded, rejected and
-- expired rows are excluded so a replacement can be uploaded without first
-- deleting history.
create unique index uq_customer_documents_active_type
  on public.customer_documents (customer_id, document_type)
  where deleted_at is null and status in ('uploaded', 'under_review', 'approved');

-- ---------------------------------------------------------------------------
-- Private storage bucket
--
-- public = false, so there is no unauthenticated object URL at all. The MIME
-- allow-list and size cap are enforced by storage itself, which means calling
-- the storage API directly cannot bypass them.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'customer-documents',
  'customer-documents',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Document expiration helper
--
-- Returns 'valid', 'expiring_soon', 'expired' or 'no_expiry'. Thresholds come
-- from system_settings so reminder windows are configuration, not code.
-- ---------------------------------------------------------------------------
create or replace function public.document_expiry_state(
  p_expiration_date date,
  p_soon_days integer default null
)
returns text
language sql
stable
set search_path = public
as $$
  select case
    when p_expiration_date is null then 'no_expiry'
    when p_expiration_date < current_date then 'expired'
    when p_expiration_date <= current_date + coalesce(
      p_soon_days,
      (
        select (value #>> '{}')::integer
        from public.system_settings
        where key = 'document_expiry_warning_days'
      ),
      30
    ) then 'expiring_soon'
    else 'valid'
  end;
$$;

comment on function public.document_expiry_state(date, integer) is
  'Classifies a document expiry date against database time. Used by booking readiness so an expired licence cannot satisfy a release check.';
