-- Etapas 3 y 4: duplicados, cola de descubrimiento, auditorías de visibilidad y ejecuciones.

-- Candidatos: datos de trabajo para la revisión (nunca públicos).
alter table public.discovery_candidates
  add column name text,
  add column city_id int references public.cities (id),
  add column category_hint text,
  add column location extensions.geography(point, 4326),
  add column phone text,
  add column website text,
  add column address text,
  add column visibility_score smallint,
  add column visibility_level smallint check (visibility_level between 1 and 4),
  add column visibility_checks jsonb,
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users (id),
  add column updated_at timestamptz not null default now();
create index discovery_candidates_decision_idx on public.discovery_candidates (decision, visibility_level);

-- Registro de cada ejecución del robot (para el panel y para controlar costes).
create table public.discovery_runs (
  id uuid primary key default gen_random_uuid(),
  source_kind text not null,
  city_id int references public.cities (id),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  found int not null default 0,
  new_candidates int not null default 0,
  api_calls int not null default 0,
  error text
);
alter table public.discovery_runs enable row level security;
create policy "admin discovery_runs" on public.discovery_runs for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Ajustes editables desde el panel (pesos de visibilidad, límites de APIs…).
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;
create policy "admin settings" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
insert into public.settings (key, value) values
  ('visibility_weights', '{"has_website":2,"mobile_friendly":1,"https":1,"hours_and_address":1,"phone_or_whatsapp":1,"complete_map_profile":1,"social_linked":1,"recently_updated":1,"online_shop_or_booking":1}'),
  ('google_places', '{"enabled":false,"max_calls_per_month":1000}');

-- Posibles duplicados de un negocio o candidato ------------------------------
create or replace function public.find_duplicates(
  p_name text, p_phone text default null, p_website text default null,
  p_lng float8 default null, p_lat float8 default null, p_exclude uuid default null
) returns table (id uuid, name text, slug text, status business_status, reason text)
language sql stable security invoker set search_path = public, extensions as $$
  with host as (
    select nullif(regexp_replace(lower(coalesce(p_website, '')), '^https?://(www\.)?([^/]+).*$', '\2'), '') as h
  ), pt as (
    select case when p_lng is not null and p_lat is not null
      then st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography end as g
  )
  select b.id, b.name, b.slug, b.status,
    case
      when p_phone is not null and b.phone = p_phone then 'mismo teléfono'
      when p_phone is not null and b.whatsapp = p_phone then 'mismo WhatsApp'
      when host.h is not null and regexp_replace(lower(coalesce(b.website, '')), '^https?://(www\.)?([^/]+).*$', '\2') = host.h then 'misma web'
      when pt.g is not null and b.location is not null and st_dwithin(b.location, pt.g, 150) and similarity(b.name, p_name) > 0.3 then 'nombre parecido muy cerca'
      else 'nombre muy parecido'
    end
  from businesses b, host, pt
  where b.id is distinct from p_exclude
    and (
      (p_phone is not null and (b.phone = p_phone or b.whatsapp = p_phone))
      or (host.h is not null and regexp_replace(lower(coalesce(b.website, '')), '^https?://(www\.)?([^/]+).*$', '\2') = host.h)
      or (pt.g is not null and b.location is not null and st_dwithin(b.location, pt.g, 150) and similarity(b.name, p_name) > 0.3)
      or similarity(b.name, p_name) > 0.6
    )
  limit 5;
$$;
grant execute on function public.find_duplicates(text, text, text, float8, float8, uuid) to authenticated;

-- Guardar candidatos sin duplicar (por fuente + id externo).
create or replace function public.upsert_candidate(p jsonb)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v_new boolean; v_dup uuid;
begin
  if auth.role() <> 'service_role' and not public.is_admin() then raise exception 'no autorizado' using errcode = '42501'; end if;
  select d.id into v_dup from find_duplicates(p ->> 'name', p ->> 'phone', p ->> 'website',
    (p ->> 'lng')::float8, (p ->> 'lat')::float8) d limit 1;
  insert into discovery_candidates (source_kind, external_id, raw, latino_signals, name, city_id, category_hint, location,
    phone, website, address, possible_duplicate_of)
  values (p ->> 'source_kind', p ->> 'external_id', coalesce(p -> 'raw', '{}'), coalesce(p -> 'latino_signals', '[]'),
    p ->> 'name', (p ->> 'city_id')::int, p ->> 'category_hint',
    case when p ? 'lng' then st_setsrid(st_makepoint((p ->> 'lng')::float8, (p ->> 'lat')::float8), 4326)::geography end,
    p ->> 'phone', p ->> 'website', p ->> 'address', v_dup)
  on conflict (source_kind, external_id) do update set
    raw = excluded.raw, latino_signals = excluded.latino_signals, name = excluded.name, phone = excluded.phone,
    website = excluded.website, address = excluded.address, location = excluded.location,
    possible_duplicate_of = excluded.possible_duplicate_of, updated_at = now()
  returning (xmax = 0) into v_new;
  return v_new;
end; $$;
revoke execute on function public.upsert_candidate(jsonb) from public, anon;
grant execute on function public.upsert_candidate(jsonb) to authenticated, service_role;

-- Estadísticas para el panel ---------------------------------------------------
create or replace function public.admin_stats(p_days int default 30)
returns table (business_id uuid, name text, slug text, views bigint, clicks bigint, messages bigint)
language sql stable security invoker set search_path = public as $$
  select b.id, b.name, b.slug,
    coalesce((select sum(v.views) from page_views v where v.business_id = b.id and v.day > current_date - p_days), 0),
    coalesce((select count(*) from leads l where l.business_id = b.id and l.created_at > now() - make_interval(days => p_days)
      and l.kind not in ('contact_form', 'quote', 'reservation')), 0),
    coalesce((select count(*) from leads l where l.business_id = b.id and l.created_at > now() - make_interval(days => p_days)
      and l.kind in ('contact_form', 'quote', 'reservation')), 0)
  from businesses b where b.status = 'published' and public.is_admin()
  order by 4 desc, 5 desc;
$$;
grant execute on function public.admin_stats(int) to authenticated;

-- Los precios de los planes se cambian desde el panel (ya hay política admin).
