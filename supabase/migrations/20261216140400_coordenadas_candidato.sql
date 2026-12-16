create or replace function public.candidate_coordinates(p_id uuid)
returns table (lat float8, lng float8) language sql stable security invoker set search_path = public, extensions as $$
  select st_y(location::geometry), st_x(location::geometry) from discovery_candidates where id = p_id and location is not null;
$$;
grant execute on function public.candidate_coordinates(uuid) to authenticated;
