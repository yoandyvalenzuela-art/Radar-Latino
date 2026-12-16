-- Coordenadas legibles (lat/lng) de un negocio, para el editor y el mapa.
create or replace function public.business_coordinates(p_id uuid)
returns table (lat float8, lng float8) language sql stable security invoker set search_path = public, extensions as $$
  select st_y(location::geometry), st_x(location::geometry) from businesses where id = p_id and location is not null;
$$;
grant execute on function public.business_coordinates(uuid) to anon, authenticated;
