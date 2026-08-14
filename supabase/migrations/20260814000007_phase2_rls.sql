-- ---------------------------------------------------------------------------
-- Phase 2: row level security and grants
--
-- Two layers are required, as in Phase 1: RLS decides which rows an identity may
-- touch, and table GRANTs decide whether it may attempt the operation at all.
-- RLS alone is not enough — a missing GRANT is what stops a role reaching a
-- table it has no business in, and a permissive policy with no GRANT silently
-- returns nothing.
--
-- The customer boundary is drawn once, here, and reused: a customer sees a row
-- only when it belongs to the customer record their auth user is linked to.
-- Customers never write pricing, status, approval or deposit columns; those
-- changes go through server actions and RPCs.
-- ---------------------------------------------------------------------------

alter table public.reservations enable row level security;
alter table public.reservation_status_history enable row level security;
alter table public.rentals enable row level security;
alter table public.rental_items enable row level security;
alter table public.rental_status_history enable row level security;
alter table public.customer_documents enable row level security;
alter table public.reservation_transitions enable row level security;
alter table public.rental_transitions enable row level security;

-- Resolves the calling auth user to their customer record. security definer so
-- it can read customers regardless of the caller's own visibility.
create or replace function public.current_customer_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.customers c
  where c.auth_user_id = auth.uid()
    and c.deleted_at is null
  order by c.created_at
  limit 1;
$$;

comment on function public.current_customer_id() is
  'The customer record linked to the calling auth user, or null. Single definition of the customer ownership boundary used by every Phase 2 policy.';

grant execute on function public.current_customer_id() to authenticated;

-- ---------------------------------------------------------------------------
-- Reservations
-- ---------------------------------------------------------------------------
create policy "Staff and owning customer can view reservations"
  on public.reservations for select
  using (
    public.has_permission('reservations.view')
    or (
      customer_id is not null
      and customer_id = public.current_customer_id()
    )
  );

create policy "Staff can create reservations"
  on public.reservations for insert
  with check (public.has_permission('reservations.create'));

-- Customers get no direct UPDATE policy at all. Every change they can legitimately
-- make (choosing delivery, attaching an address, advancing a step) happens through
-- a server action, so there is no policy here through which a customer could edit
-- their own price, status, approval or deposit.
create policy "Staff can update reservations"
  on public.reservations for update
  using (public.has_permission('reservations.edit'))
  with check (public.has_permission('reservations.edit'));

create policy "Staff can soft delete reservations"
  on public.reservations for delete
  using (public.has_permission('reservations.cancel'));

-- ---------------------------------------------------------------------------
-- Rentals
-- ---------------------------------------------------------------------------
create policy "Staff and owning customer can view rentals"
  on public.rentals for select
  using (
    public.has_permission('rentals.view')
    or customer_id = public.current_customer_id()
  );

create policy "Staff can create rentals"
  on public.rentals for insert
  with check (public.has_permission('rentals.create'));

create policy "Staff can update rentals"
  on public.rentals for update
  using (public.has_permission('rentals.edit'))
  with check (public.has_permission('rentals.edit'));

create policy "Staff can delete rentals"
  on public.rentals for delete
  using (public.has_permission('rentals.cancel'));

-- ---------------------------------------------------------------------------
-- Rental items: visible with the rental they belong to, writable only by staff.
-- ---------------------------------------------------------------------------
create policy "Staff and owning customer can view rental items"
  on public.rental_items for select
  using (
    public.has_permission('rentals.view')
    or exists (
      select 1 from public.rentals r
      where r.id = rental_id
        and r.customer_id = public.current_customer_id()
    )
  );

create policy "Staff can manage rental items"
  on public.rental_items for all
  using (public.has_permission('rentals.edit'))
  with check (public.has_permission('rentals.edit'));

-- ---------------------------------------------------------------------------
-- History tables: readable, never writable through the API.
--
-- Rows are written by security definer RPCs, which bypass RLS. Withholding
-- INSERT/UPDATE/DELETE grants entirely (below) is what makes the history
-- append-only, rather than trusting the admin UI not to offer an edit button.
-- ---------------------------------------------------------------------------
create policy "Staff and owning customer can view reservation history"
  on public.reservation_status_history for select
  using (
    public.has_permission('reservations.view')
    or exists (
      select 1 from public.reservations r
      where r.id = reservation_id
        and r.customer_id = public.current_customer_id()
    )
  );

create policy "Staff and owning customer can view rental history"
  on public.rental_status_history for select
  using (
    public.has_permission('rentals.view')
    or exists (
      select 1 from public.rentals r
      where r.id = rental_id
        and r.customer_id = public.current_customer_id()
    )
  );

-- Transition rules are reference data: readable by any signed-in user so the UI
-- can offer only legal moves, writable by nobody through the API.
create policy "Authenticated users can read reservation transitions"
  on public.reservation_transitions for select
  using (auth.uid() is not null);

create policy "Authenticated users can read rental transitions"
  on public.rental_transitions for select
  using (auth.uid() is not null);

-- ---------------------------------------------------------------------------
-- Customer documents
--
-- The strictest boundary in the system. A customer may read their own metadata
-- and insert a row for themselves; they may never verify a document, and never
-- see or write another customer's row.
-- ---------------------------------------------------------------------------
create policy "Staff and owning customer can view documents"
  on public.customer_documents for select
  using (
    public.has_permission('documents.view')
    or customer_id = public.current_customer_id()
  );

-- customer_id must equal the caller's own customer record. A client-supplied
-- customer_id for anyone else fails this check, so it cannot upload into another
-- customer's record even by crafting the request directly.
create policy "Customers can add their own documents"
  on public.customer_documents for insert
  with check (
    customer_id = public.current_customer_id()
    and verification_status = 'pending'
    and status in ('uploaded', 'under_review')
    and verified_by is null
    and verified_at is null
  );

create policy "Staff can add documents for a customer"
  on public.customer_documents for insert
  with check (public.has_permission('documents.verify'));

-- Only staff with verification rights may change a document's state. Customers
-- replace a document by uploading a new one, which keeps the rejected or expired
-- original intact for audit.
create policy "Staff can update documents"
  on public.customer_documents for update
  using (
    public.has_permission('documents.verify')
    or public.has_permission('documents.reject')
  )
  with check (
    public.has_permission('documents.verify')
    or public.has_permission('documents.reject')
  );

create policy "Staff can delete documents"
  on public.customer_documents for delete
  using (public.has_permission('documents.verify'));

-- ---------------------------------------------------------------------------
-- Storage policies for the private customer-documents bucket
--
-- Object paths are customers/{customer_id}/documents/{document_id}/{file}, so
-- path segment 2 is the owning customer id. Comparing it to the caller's own
-- customer record is what prevents writing into someone else's folder.
--
-- There is no public read policy: the bucket is private and every read goes
-- through a signed URL minted server-side.
-- ---------------------------------------------------------------------------
create policy "Customers can upload their own documents"
  on storage.objects for insert
  with check (
    bucket_id = 'customer-documents'
    and (storage.foldername(name))[1] = 'customers'
    and (storage.foldername(name))[2] = public.current_customer_id()::text
  );

create policy "Customers can read their own documents"
  on storage.objects for select
  using (
    bucket_id = 'customer-documents'
    and (
      public.has_permission('documents.view')
      or (storage.foldername(name))[2] = public.current_customer_id()::text
    )
  );

create policy "Staff can manage customer documents in storage"
  on storage.objects for update
  using (
    bucket_id = 'customer-documents'
    and public.has_permission('documents.verify')
  );

create policy "Staff can delete customer documents in storage"
  on storage.objects for delete
  using (
    bucket_id = 'customer-documents'
    and public.has_permission('documents.verify')
  );

-- ---------------------------------------------------------------------------
-- Grants
--
-- anon receives nothing on any Phase 2 table: an anonymous visitor has no
-- reservation, rental or document to read, and the public reservation flow runs
-- through server actions rather than direct table access.
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on
  public.reservations,
  public.rentals,
  public.rental_items,
  public.customer_documents
to authenticated;

-- History and transition tables: SELECT only. No INSERT grant means even a
-- permission-holding admin cannot forge or rewrite a history row through the
-- API; the RPCs write them with definer rights.
grant select on
  public.reservation_status_history,
  public.rental_status_history,
  public.reservation_transitions,
  public.rental_transitions
to authenticated;

grant all on
  public.reservations,
  public.reservation_status_history,
  public.rentals,
  public.rental_items,
  public.rental_status_history,
  public.customer_documents,
  public.reservation_transitions,
  public.rental_transitions
to service_role;

grant usage, select on sequence public.reservation_number_seq to authenticated, service_role;
grant usage, select on sequence public.rental_number_seq to authenticated, service_role;
