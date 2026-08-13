# Food Trailer Platform

A rental, sales and custom-manufacturing platform for food trailers. This
repository contains **Phase 1**: the application and database foundation —
public website, trailer catalog, availability and pricing engines, quote
intake, and an admin operations console.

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
npm test         # Vitest — 332 tests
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

## Phase 2 readiness

The schema is designed so booking, payments and documents can be added without
destructive changes:

- Customers, trailers and quotes all use stable UUID primary keys.
- `trailer_availability_blocks` already carries `related_entity_type` /
  `related_entity_id`, so future reservations and rentals can own blocks.
- Quotes and quote items carry the totals structure a reservation needs.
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
