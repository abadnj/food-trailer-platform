-- ---------------------------------------------------------------------------
-- HIGH FIX: make the Phase 2 permission split and state machine enforceable,
-- not merely advisory.
--
-- The Phase 2 RLS update policies are written as
-- `using (has_permission('reservations.edit'))`, which is row-level but not
-- column-level: any staff member holding the edit permission could update ANY
-- column directly through PostgREST, bypassing the server actions entirely.
--
-- Confirmed during the audit, signed in as an `operations` user — a role that
-- deliberately does NOT hold reservations.approve:
--
--   * set approval_status = 'approved' on a reservation (privilege the role
--     does not have),
--   * rewrote estimated_total from 1234 to 1 (pricing tampering),
--   * jumped a rental straight from 'approved' to 'completed', skipping the
--     transition table entirely.
--
-- Splitting reservations.edit from reservations.approve is meaningless if the
-- table itself accepts the write, and a state machine enforced only in an
-- action is not enforced at all.
--
-- Every write to these tables in the application already goes through a server
-- action using the service-role client — verified across app/ and lib/: the
-- files that mutate reservations, rentals, rental_items and customer_documents
-- all use createAdminClient(). The user-scoped client is used only for reads
-- (the admin lists and portal pages rely on RLS to filter them) and for
-- auth.getUser().
--
-- So `authenticated` needs SELECT and nothing more. Withdrawing the write
-- privileges makes "all Phase 2 writes go through a server action" a property
-- the database enforces rather than a convention the code follows.
--
-- SELECT is deliberately retained: the admin list pages and portal reads query
-- with the caller's own token so that RLS scopes the rows.
-- ---------------------------------------------------------------------------

revoke insert, update, delete on public.reservations from authenticated;
revoke insert, update, delete on public.rentals from authenticated;
revoke insert, update, delete on public.rental_items from authenticated;
revoke insert, update, delete on public.customer_documents from authenticated;

comment on table public.reservations is
  'Customer intent to rent a trailer for a window. Owns an availability block while holding or confirmed. Pricing columns are server-computed and never accepted from a client. Writes are service-role only: staff and customer changes go through server actions, which enforce permissions and the transition table.';

comment on table public.rentals is
  'Committed rental agreement. Takes over the availability block from its reservation so the trailer is never briefly unblocked during conversion. Writes are service-role only, so the rental state machine cannot be bypassed by writing the column directly.';
