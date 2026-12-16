-- Ciudad para la siguiente ejecución: la indicada, o la ciudad activa que lleva más tiempo sin revisarse.
create or replace function public.discovery_city(p_slug text default null)
returns table (id int, slug text, name text, lat float8, lng float8)
language sql stable security invoker set search_path = public, extensions as $$
  select c.id, c.slug, c.name, st_y(c.location::geometry), st_x(c.location::geometry)
  from cities c
  where c.location is not null and (case when p_slug is null then c.active else c.slug = p_slug end)
  order by (select max(r.started_at) from discovery_runs r where r.city_id = c.id and r.source_kind = 'osm') nulls first, c.name
  limit 1;
$$;
grant execute on function public.discovery_city(text) to authenticated, service_role;
