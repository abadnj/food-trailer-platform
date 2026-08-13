-- Atomic lead conversion.
--
-- The application previously created the customer and then claimed the lead in
-- two separate statements. If the claim failed after the insert succeeded, the
-- customer existed while the lead stayed unconverted — precisely the partial
-- state that must not be reachable.
--
-- A plpgsql function runs inside a single transaction, so create-or-link and
-- claim either both happen or neither does. The row-level lock also serialises
-- concurrent conversions of the same lead without needing a compare-and-set
-- dance in application code.

create or replace function public.convert_lead_to_customer(
  p_lead_id uuid,
  -- The acting user, recorded as created_by/updated_by. Nullable so system-run
  -- conversions are possible; every optional argument carries a default so
  -- callers may omit it entirely.
  p_actor uuid default null,
  -- When supplied, link to this existing customer instead of creating one.
  p_target_customer_id uuid default null
)
returns table (customer_id uuid, reused_existing boolean)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_lead public.leads;
  v_customer_id uuid;
  v_reused boolean := false;
begin
  -- Lock the lead for the duration of the transaction. A second concurrent
  -- conversion blocks here, then sees customer_id already set and aborts.
  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'LEAD_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_lead.customer_id is not null or v_lead.status = 'converted' then
    raise exception 'LEAD_ALREADY_CONVERTED' using errcode = 'P0001';
  end if;

  if p_target_customer_id is not null then
    select id into v_customer_id
    from public.customers
    where id = p_target_customer_id and deleted_at is null;

    if v_customer_id is null then
      raise exception 'TARGET_CUSTOMER_NOT_FOUND' using errcode = 'P0002';
    end if;

    v_reused := true;
  else
    insert into public.customers (
      customer_type, first_name, last_name, company_name,
      email, phone, status, source, lead_source, created_by, updated_by
    )
    values (
      (case when v_lead.company_name is not null then 'business' else 'individual' end)::public.customer_type,
      v_lead.first_name, v_lead.last_name, v_lead.company_name,
      v_lead.email, v_lead.phone, 'active',
      v_lead.lead_source::text, v_lead.lead_source, p_actor, p_actor
    )
    returning id into v_customer_id;
  end if;

  update public.leads
  set customer_id = v_customer_id,
      status = 'converted'
  where id = p_lead_id;

  insert into public.lead_activities (lead_id, activity_type, notes, created_by)
  values (
    p_lead_id,
    'status_change',
    case when v_reused
      then 'Converted — linked to an existing customer.'
      else 'Converted — new customer created.' end,
    p_actor
  );

  return query select v_customer_id, v_reused;
end;
$$;

comment on function public.convert_lead_to_customer(uuid, uuid, uuid) is
  'Atomically converts a lead into a customer (creating or linking), claims the lead and records a lead activity. Runs as the caller so RLS and permissions still apply.';

-- security invoker means the caller's RLS applies: converting still requires
-- leads.edit and customers.create through the existing policies.
grant execute on function public.convert_lead_to_customer(uuid, uuid, uuid) to authenticated;
