-- Al repetir el descubrimiento no se pierden las señales sacadas de la web del negocio,
-- y la web solo se vuelve a revisar si ha cambiado.
create or replace function public.upsert_candidate(p jsonb)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v_new boolean; v_dup uuid;
begin
  if auth.role() <> 'service_role' and not public.is_admin() then raise exception 'no autorizado' using errcode = '42501'; end if;
  select d.id into v_dup from find_duplicates(p ->> 'name', p ->> 'phone', p ->> 'website',
    (p ->> 'lng')::float8, (p ->> 'lat')::float8) d limit 1;
  insert into discovery_candidates as c (source_kind, external_id, raw, latino_signals, name, city_id, category_hint, location,
    phone, website, address, possible_duplicate_of)
  values (p ->> 'source_kind', p ->> 'external_id', coalesce(p -> 'raw', '{}'), coalesce(p -> 'latino_signals', '[]'),
    p ->> 'name', (p ->> 'city_id')::int, p ->> 'category_hint',
    case when p ? 'lng' then st_setsrid(st_makepoint((p ->> 'lng')::float8, (p ->> 'lat')::float8), 4326)::geography end,
    p ->> 'phone', p ->> 'website', p ->> 'address', v_dup)
  on conflict (source_kind, external_id) do update set
    raw = excluded.raw, name = excluded.name, phone = excluded.phone, address = excluded.address,
    website = excluded.website, location = excluded.location, category_hint = excluded.category_hint,
    possible_duplicate_of = coalesce(c.possible_duplicate_of, excluded.possible_duplicate_of),
    latino_signals = case when c.website is not distinct from excluded.website
      then excluded.latino_signals || coalesce((select jsonb_agg(s) from jsonb_array_elements(c.latino_signals) s
             where s ->> 'kind' in ('website_language', 'website_text')), '[]'::jsonb)
      else excluded.latino_signals end,
    visibility_checks = case when c.website is not distinct from excluded.website then c.visibility_checks end,
    visibility_score = case when c.website is not distinct from excluded.website then c.visibility_score end,
    visibility_level = case when c.website is not distinct from excluded.website then c.visibility_level end,
    updated_at = now()
  returning (xmax = 0) into v_new;
  return v_new;
end; $$;
