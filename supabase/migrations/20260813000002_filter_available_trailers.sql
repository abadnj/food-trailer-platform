-- ---------------------------------------------------------------------------
-- Batch availability filter
--
-- The public catalogue evaluates availability for every trailer that matches
-- the other filters, before pagination. Doing that one round trip per trailer
-- scales linearly with fleet size on an anonymous, cacheless endpoint, so the
-- set is narrowed in a single call instead.
--
-- The predicate is is_trailer_available itself rather than a copy of its
-- overlap logic, so the list view and the detail view cannot ever disagree
-- about the same dates.
-- ---------------------------------------------------------------------------

create or replace function public.filter_available_trailers(
  p_trailer_ids uuid[],
  p_requested_start timestamptz,
  p_requested_end timestamptz
)
returns setof uuid
language sql
stable
security invoker
set search_path = public
as $$
  select candidate_id
  from unnest(coalesce(p_trailer_ids, array[]::uuid[])) as candidate_id
  where public.is_trailer_available(
    candidate_id,
    p_requested_start,
    p_requested_end
  );
$$;

comment on function public.filter_available_trailers(uuid[], timestamptz, timestamptz) is
  'Returns the subset of the supplied trailer ids that are available for the requested window. Wraps is_trailer_available so batch and single checks share one definition.';

grant execute on function public.filter_available_trailers(uuid[], timestamptz, timestamptz)
  to anon, authenticated;
