-- System settings, audit logs, activity logs, integration foundation.

-- ---------------------------------------------------------------------------
-- System settings
-- ---------------------------------------------------------------------------
create table public.system_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value jsonb not null default 'null'::jsonb,
  description text,
  category text not null default 'general' check (category in ('company', 'rental_defaults', 'pricing_defaults', 'quote_defaults', 'seo', 'general')),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_system_settings_updated_at
  before update on public.system_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Audit logs (append-only; never editable through the admin UI)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  previous_values jsonb,
  new_values jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);
create index idx_audit_logs_user_id on public.audit_logs (user_id) where user_id is not null;
create index idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Activity logs (human-readable timelines)
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  activity_type text not null,
  description text not null,
  user_id uuid references auth.users (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_activity_logs_entity on public.activity_logs (entity_type, entity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Integration foundation (no live connections in Phase 1)
-- ---------------------------------------------------------------------------
create type public.integration_provider as enum (
  'zoho_crm', 'zoho_books', 'zoho_creator', 'zoho_flow', 'zoho_sign',
  'stripe', 'meta', 'quo'
);
create type public.integration_status as enum ('not_connected', 'connected', 'degraded', 'error');
create type public.integration_event_status as enum (
  'pending', 'processing', 'successful', 'failed', 'retrying', 'dead_letter'
);

create table public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  provider public.integration_provider not null unique,
  status public.integration_status not null default 'not_connected',
  account_reference text,
  -- Non-secret configuration only. API secrets belong in server-side env vars
  -- or a dedicated secrets manager, never in this table.
  configuration jsonb not null default '{}'::jsonb,
  connected_at timestamptz,
  disconnected_at timestamptz,
  last_health_check_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_integration_connections_updated_at
  before update on public.integration_connections
  for each row execute function public.set_updated_at();

create table public.integration_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  entity_type text not null,
  entity_id uuid not null,
  destination public.integration_provider not null,
  payload jsonb not null default '{}'::jsonb,
  status public.integration_event_status not null default 'pending',
  attempt_count integer not null default 0,
  next_attempt_at timestamptz,
  last_attempt_at timestamptz,
  external_id text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_integration_events_status on public.integration_events (status, next_attempt_at);
create index idx_integration_events_entity on public.integration_events (entity_type, entity_id);

create trigger set_integration_events_updated_at
  before update on public.integration_events
  for each row execute function public.set_updated_at();

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider public.integration_provider not null,
  external_event_id text,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  signature_valid boolean,
  processing_status public.integration_event_status not null default 'pending',
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error_message text,
  retry_count integer not null default 0
);

create unique index uq_webhook_events_provider_external_id
  on public.webhook_events (provider, external_event_id)
  where external_event_id is not null;

create index idx_webhook_events_status on public.webhook_events (processing_status);
