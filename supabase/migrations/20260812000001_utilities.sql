-- Utilities: extensions and shared trigger functions.

create extension if not exists "pgcrypto";

-- Keeps updated_at current on any table that attaches this trigger.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Normalizes an email for duplicate detection.
create or replace function public.normalize_email(email text)
returns text
language sql
immutable
as $$
  select nullif(lower(btrim(email)), '');
$$;

-- Normalizes a phone number to digits only (keeps leading + country codes as digits).
create or replace function public.normalize_phone(phone text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), '');
$$;
