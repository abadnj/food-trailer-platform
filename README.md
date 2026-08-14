# Food Trailer Platform

A rental, sales and custom-manufacturing platform for food trailers. This
repository contains **Phase 1** (the application and database foundation: public
website, trailer catalog, availability and pricing engines, quote intake, and an
admin operations console) and **Phase 2** (the rental engine: reservations,
rentals, customer documents, the booking calendar and the customer portal).

Built with Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui and
Supabase (PostgreSQL, Auth, Storage, Row Level Security).

---

## Requirements

| Tool         | Version                                             |
| ------------ | --------------------------------------------------- |
| Node.js      | 20 or newer (22 LTS recommended)                     |
| npm          | 10 or newer                                          |
| Docker       | Required — Supabase runs locally in containers       |
| Supabase CLI | Invoked via `npx supabase` (no global install needed)|

Docker Desktop must be running before you start Supabase.

## Installation

```bash
git clone <repository>
cd food-trailer-platform
npm install
```

## Environment

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

| Variable                        | Purpose                                                                 |
| ------------------------------- | ----------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Supabase API URL. Local: `http://127.0.0.1:54321`                        |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key. Safe in the browser — protected by RLS.                 |
| `SUPABASE_SERVICE_ROLE_KEY`     | **Server only.** Bypasses RLS. Never expose to the browser or commit it. |
| `NEXT_PUBLIC_SITE_URL`          | Canonical site URL, used for auth redirects and SEO metadata.            |

`npx supabase start` prints all local values; `npx supabase status` reprints
them any time.

## Start Supabase

```bash
npx supabase start
```

This boots PostgreSQL, Auth, Storage, the REST API and Studio, then applies
every migration in `supabase/migrations/` and loads `supabase/seed.sql`.

Useful URLs once it's running:

- Studio: <http://127.0.0.1:54323>
- API: <http://127.0.0.1:54321>
- Mailpit (catches auth emails): <http://127.0.0.1:54324>

Stop it with `npx supabase stop`.

## Reset the database

Rebuilds the schema from migrations, reloads seed data, and backs the seeded
trailer photo paths with placeholder images in Storage:

```bash
npm run db:reset
```

The entire Phase 1 database is reproducible from this command — nothing
important exists only in the Supabase dashboard.

`seed.sql` creates `trailer_photos` rows pointing at paths under `seed/`, but
SQL cannot write to Storage, so those objects would otherwise 404 and the
catalog would render placeholders. `npm run seed:images` (run automatically by
`db:reset`) uploads a neutral placeholder JPEG to each of those paths. It
creates no database records and refuses to run against a non-local Supabase
instance.

## Run the application

```bash
npm run dev
```

The app runs at <http://localhost:3000>.

## Generate Supabase TypeScript types

After changing the schema, regenerate `types/database.ts`:

```bash
npm run gen:types
```

## Testing and checks

```bash
npm test         # Vitest — 502 tests
npm run db:test  # SQL constraint and function suite
npm run typecheck
npm run lint
```

The suite has two layers:

- **Unit tests** (`tests/*.test.ts`) — email and phone normalization, date
  overlap logic, the pricing engine (base-rate selection, rule scoping,
  stacking, discounts, tax), and every Zod schema. These need nothing running.
- **Integration tests** (`tests/integration/`) — run against the local
  Supabase stack and exercise the real server-side code paths: quote
  submission with server-computed pricing, customer matching, lead dedupe,
  duplicate-submission protection, the profile-creation trigger, permission
  resolution per role, and RLS behaviour for anonymous, unprivileged and
  privileged users. Start Supabase before running them.

Database constraint tests (run against a freshly reset local database):

```bash
npm run db:test
```

The suite is a single transactional psql script that raises on the first failed
assertion and rolls back, so it is run directly rather than through
`supabase test db` — that runner expects pgTAP output and reports a parse error
on this format. The script uses a local `psql` if one is on PATH and otherwise
falls back to the Supabase container, so Docker and the CLI are enough.

These verify the availability function's overlap logic, the normalization
functions and generated columns, unique/check constraints, quote-number
formatting, and that RLS is enabled on every public table.

## Creating your first admin user

Seed data includes customers, leads, trailers and quotes, but no auth users —
those live in Supabase Auth. To get into `/admin`:

1. Sign up at <http://localhost:3000/auth/signup>. A `profiles` row is created
   automatically by a database trigger.
2. Confirm the email via Mailpit at <http://127.0.0.1:54324>.
3. Grant yourself the `super_admin` role:

```sql
insert into public.user_roles (user_id, role_id)
select u.id, r.id
from auth.users u
cross join public.roles r
where u.email = 'you@example.com' and r.name = 'super_admin';
```

Run that in Studio's SQL editor, then sign in and open `/admin`.

---

## Project structure

```text
app/
  (public)/          Public marketing site, catalog, quote and contact forms
  auth/              Login, signup, password reset, OAuth callback
  admin/             Protected operations console
  portal/            Customer portal

components/
  ui/                shadcn/ui primitives
  layout/            Site header and footer
  admin/             Admin shell, data table, filters, status badges
  trailers/          Catalog cards, gallery, spec and management components
  customers/ leads/ quotes/ forms/ shared/

lib/
  supabase/          Browser, server, proxy and service-role clients
  auth/              Session helpers, permission checks, auth actions
  db/                Catalog queries, pagination, settings, audit logging
  pricing/           Rental pricing engine (pure) + server-side loader
  availability/      Date-overlap logic + database-backed checks
  leads/ quotes/     Public intake and quote submission
  validation/        Zod schemas for every write path
  utils/             Normalization, formatting, image helpers

types/
  database.ts        Generated from the live schema — do not hand-edit
  domain.ts          Convenience aliases and composed types

supabase/
  migrations/        The complete Phase 1 schema, RLS and baseline data
  seed.sql           Development-only sample data
  tests/             SQL constraint and function tests
```

### Architecture notes

- **Business logic lives outside page components.** Pricing, availability,
  lead intake and quote submission are libraries under `lib/`; pages call them.
- **Totals are always computed server-side.** The pricing engine is the only
  source of rental amounts; client-submitted figures are never trusted.
- **Availability is a database function.** `public.is_trailer_available()`
  performs the overlap check, so it can't be bypassed by the client.
- **RLS is on for every application table.** Public visitors can read only
  website-visible catalog data and public settings. Anonymous quote and
  contact submissions run through vetted server actions using the service role
  after validation.
- **Authorization is enforced server-side.** `proxy.ts` (the Next.js 16 rename
  of middleware) gates `/admin` and `/portal` on authentication; layouts, pages
  and server actions additionally check specific permissions. Hidden UI is never
  the only defence.

## Phase 2: the rental engine

Phase 2 adds reservations, rentals and customer documents. The database engine,
its server-side logic and the customer and admin interfaces are all complete and
merged to `master` (tagged `phase-2-complete`).

### Reservation holds

A hold is created by `create_reservation_hold`, which is atomic. It takes a
per-trailer advisory lock *before* reading availability, releases that trailer's
lapsed holds inside the same transaction, rejects any conflict, then writes the
reservation, its availability block and its history together.

The function accepts **no monetary argument**. Pricing is applied immediately
afterwards by the server-side engine, so there is no parameter through which any
caller — including one reaching PostgREST directly with a valid customer token —
could propose a price.

Hold duration comes from `system_settings.reservation_hold_minutes` (30 in
baseline data), falling back to 15 minutes if the row is absent.

### Double-booking protection

Three independent mechanisms, because the explicit overlap check alone is the
classic check-then-insert race:

1. An exclusion constraint on booking-owned availability blocks — two active
   reservation or rental blocks cannot overlap on a trailer, whichever code path
   inserts them. Scoped to bookings, so operational blocks (maintenance,
   cleaning, transportation) may still overlap each other legitimately.
2. A per-trailer transaction advisory lock, which turns concurrent attempts into
   a queue and lets the loser receive a clear message.
3. An explicit check against live reservations, live rentals and every active
   block type.

### Hold expiration

```bash
# Expire lapsed holds and release their availability blocks.
# Idempotent; a second run reports 0.
psql -c "select public.expire_stale_reservations();"
```

Driven entirely by database time, so no browser needs to stay open. Reservation
creation also sweeps the trailer it is about to book, which means an abandoned
checkout cannot keep a trailer locked while waiting for a scheduled sweep. No
production scheduler is configured yet; a Supabase scheduled function or cron
entry calling `expire_stale_reservations()` is all that is required.

### Rental duration pricing

Deterministic, and documented here because "8 days" must not be ambiguous.
`calculateBaseRate` fills the duration with the cheapest combination of monthly
(30-day), weekly (7-day) and daily blocks, then applies a floor: the result can
never exceed the straight daily total.

- 3 days → 3 × daily
- 8 days → 1 week + 1 day, unless 8 × daily is cheaper
- 30 days → 1 month, unless the weekly/daily fill is cheaper

Day count is **inclusive of both dates** (a Monday-to-Wednesday hire is 3 days).
Internally, availability uses the half-open interval `[start_at, end_at)`, so a
window ending exactly when another begins does not overlap. One overlap model is
used everywhere: `a_start < b_end AND a_end > b_start`.

### Delivery and mileage

Pickup is free unless configured otherwise. Delivery charges a zone flat fee plus
a per-mile amount, floored at the zone (or mileage-table) minimum. The zone's own
per-mile rate wins over the general mileage table; mileage rates resolve by
specificity — trailer category, then location, then global default — within their
effective date window. `system_settings.delivery_round_trip` controls whether the
return leg is billed.

**Distance is an input, never invented.** Phase 2 has no geocoding integration,
so miles come from a zone's configured band or an explicit staff entry. No road
distance is fabricated.

### Deposits

Tracked separately from rental revenue via `deposit_status`
(`not_required` → `required` → `pending` → `authorized`/`paid` →
`refunded`/`partially_refunded`/`forfeited`). Stripe capture is deliberately not
implemented; Phase 2 supports manual/offline handling, and every deposit status
change is audited.

### Customer documents

Private bucket `customer-documents` (10 MB cap, images and PDF only, enforced by
the bucket itself so calling the storage API directly cannot bypass it). There
are **no public URLs** — reads go through 60-second signed URLs minted
server-side after re-checking access.

Paths are `customers/{customer_id}/documents/{document_id}/file.{ext}` — UUID
segments only, because object paths surface in logs and browser history and must
not carry a name, email address or licence number.

Ownership is derived from the authenticated session, never from a form field, so
a crafted request cannot write into another customer's folder. Uploads are
validated on declared MIME type, actual file extension and size. Replacing a
document supersedes the old row rather than overwriting it, keeping rejected and
expired versions auditable.

Expiry affects booking readiness: an approved-but-expired licence does not
satisfy release, judged against the rental start date rather than today.

### Phase 2 tests

```bash
npx vitest run tests/integration/reservation-engine.test.ts   # 52 tests
npx vitest run tests/integration/phase2-permissions.test.ts   # 25 tests
npx vitest run tests/integration/phase2-portal.test.ts        # 15 tests
npx vitest run tests/delivery-pricing.test.ts                 # 20 tests
npx vitest run tests/integration/phase2-audit.test.ts         # 58 tests
```

The concurrency cases are release-critical and run as genuinely parallel HTTP
requests, not statements serialised on one connection.

`phase2-audit.test.ts` is the adversarial suite from the release audits. It pins
the *intended* privilege surface — which tables and functions `anon` may touch,
and that the history tables are append-only — rather than checking that specific
known holes are closed, so a new table or function that arrives with permissive
defaults fails the suite instead of passing unnoticed.

### Phase 2 routes

**Customer reservation flow.** `/reserve/[slug]` resumes wherever the customer
left off, then `/reserve/[slug]/delivery`, `/customer`, `/documents`, `/review`
and `/confirmation`. Progress lives on the reservation row (`current_step`,
`completed_steps`), so returning later — or on another device — continues from
the right step. An anonymous visitor's in-progress reservation is identified by an
httpOnly cookie and re-checked server-side on every read; nothing is kept in
localStorage.

**Customer portal.** `/portal`, plus `/portal/reservations`,
`/portal/reservations/[id]`, `/portal/rentals`, `/portal/rentals/[id]`,
`/portal/documents`, `/portal/profile`, `/portal/addresses`. Ownership is applied
as a query filter, so another customer's record is simply not found.

**Admin.** `/admin/reservations` and `/admin/rentals` with detail pages,
`/admin/documents` (review queue), `/admin/calendar` (month, week, day), and
Phase 2 metrics plus quick actions on `/admin`.

### Rent Again

From a completed rental, the customer picks new dates and nothing else. The
trailer, customer, delivery preference and any approved, unexpired documents are
reused; the old dates, totals, status and reservation link are deliberately not
copied, because they describe a rental that has finished. Availability and
pricing are recomputed from scratch, and a taken window is reported as
unavailability with alternatives rather than as an error.

### Phase 2 status

Complete: schema, numbering, atomic holds, expiry, conversion, extension,
readiness, state machine, RLS, storage policies, pricing, the customer
reservation flow, the customer portal, Rent Again, and the admin
reservation/rental/document/calendar screens.

### Local vs hosted Supabase

Phase 2 was developed against local Supabase. All 24 migrations have since been
pushed to the linked hosted project, so local and hosted are at the same schema
version — confirm with:

```bash
npx supabase migration list --linked
```

Never run `supabase db reset --linked`: it would drop the hosted database. Review
a pending deploy before applying it:

```bash
npx supabase db push --dry-run
```

Hosted Supabase ships default privileges that local does not — the API roles are
granted EXECUTE on every new function and full DML on every new table in
`public`. `20260816000001_converge_anon_privileges.sql` states the intended
privilege surface explicitly rather than subtracting from those defaults, so the
same migration produces the same end state on either environment. Any future
migration that adds a table or function should follow that pattern and be
verified against hosted, not only local.

## Phase 3 readiness (schema forward-compatibility)

Booking and documents landed in Phase 2. The schema is designed so the remaining
work — maintenance, inspections, inventory, recurring rentals, operational
reporting and payments — can be added without destructive changes:

- Customers, trailers, quotes, reservations and rentals all use stable UUID
  primary keys.
- `trailer_availability_blocks` carries `related_entity_type` /
  `related_entity_id` and a `block_type` enum that already includes
  `maintenance`, `inspection`, `cleaning` and `transportation`, so Phase 3 work
  orders can own blocks without a schema change or a new overlap mechanism.
- The GiST exclusion constraint that prevents double-booking is scoped to
  `reservation` and `confirmed_rental` block types, so maintenance windows can
  coexist with that guarantee rather than fighting it.
- Quotes, quote items and rental items carry the totals structure a payment or
  invoice record needs.
- External integration ID columns (Zoho, Stripe, Meta, Quo) and the
  `integration_connections` / `integration_events` / `webhook_events` tables
  exist and are unused, ready for the sync layer.
- Pricing is server-side and reusable from any future checkout flow.

Live integrations are intentionally not implemented in Phase 1. API
credentials belong in server environment variables or a secrets manager —
never in `system_settings` or any browser-readable table.

## Deployment

The project is GitHub- and Vercel-ready.

**GitHub** — `.env.local` is gitignored; only `.env.example` is committed.
Never commit a real service-role key.

**Supabase (hosted)** — create a project, then link and push migrations:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Do not run `seed.sql` against production. Create the `trailer-images` storage
bucket by migration (it already is) and verify RLS policies after the push.

**Vercel** — import the repository and set the four environment variables from
`.env.example` using your hosted Supabase values.

**Auth redirect allow-list (required).** Set `NEXT_PUBLIC_SITE_URL` to the
production domain, then in Supabase Auth → URL Configuration set **Site URL** to
that same domain and add `https://<your-domain>/**` to **Redirect URLs**.

This is not optional polish. Auth treats the allow-list as exact-match and
silently falls back to the Site URL when a requested redirect is not permitted —
no error is raised and the email still sends. A mismatch therefore delivers
password-reset links that land on the home page instead of
`/auth/callback?next=/auth/update-password`, leaving the recipient signed in but
unable to set a new password. The local equivalent lives in
`supabase/config.toml` under `[auth]`.

After deploying, verify by requesting a password reset and confirming the link
in the email points at `/auth/callback`.
