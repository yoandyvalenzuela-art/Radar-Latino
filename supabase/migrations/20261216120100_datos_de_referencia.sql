-- Datos de referencia (no son negocios): categorías, ciudades y planes.

insert into public.categories (slug, name_es, name_de, icon, sort_order) values
  ('restaurantes', 'Restaurantes y gastronomía', 'Restaurants und Gastronomie', 'utensils', 10),
  ('alimentacion', 'Tiendas de alimentación', 'Lebensmittelgeschäfte', 'shopping-basket', 20),
  ('productos-latinos', 'Productos latinoamericanos', 'Lateinamerikanische Produkte', 'package', 30),
  ('peluquerias', 'Peluquerías y barberías', 'Friseure und Barbershops', 'scissors', 40),
  ('belleza', 'Belleza y estética', 'Schönheit und Kosmetik', 'sparkles', 50),
  ('reparaciones', 'Reparaciones y mantenimiento', 'Reparaturen und Wartung', 'wrench', 60),
  ('electricistas-fontaneros', 'Electricistas y fontaneros', 'Elektriker und Installateure', 'plug', 70),
  ('talleres', 'Talleres mecánicos', 'Autowerkstätten', 'car', 80),
  ('construccion', 'Construcción y reformas', 'Bau und Renovierung', 'hammer', 90),
  ('limpieza', 'Limpieza', 'Reinigung', 'spray-can', 100),
  ('transporte', 'Transporte y mudanzas', 'Transport und Umzüge', 'truck', 110),
  ('profesionales', 'Profesionales independientes', 'Selbstständige', 'briefcase', 120),
  ('abogados', 'Abogados y asesorías', 'Anwälte und Beratung', 'scale', 130),
  ('traduccion', 'Traducción', 'Übersetzung', 'languages', 140),
  ('viajes', 'Agencias de viajes', 'Reisebüros', 'plane', 150),
  ('musica', 'Música y entretenimiento', 'Musik und Unterhaltung', 'music', 160),
  ('djs-eventos', 'DJs y eventos', 'DJs und Events', 'disc', 170),
  ('catering', 'Catering', 'Catering', 'chef-hat', 180),
  ('comercio-electronico', 'Comercio electrónico', 'Onlinehandel', 'globe', 190),
  ('otros', 'Otros negocios', 'Sonstige Unternehmen', 'store', 200);

-- Coordenadas aproximadas del centro de cada ciudad (lon, lat), para búsquedas por distancia.
insert into public.cities (slug, name, state, active, location) values
  ('stuttgart', 'Stuttgart', 'Baden-Württemberg', true, 'SRID=4326;POINT(9.1829 48.7758)'),
  ('reutlingen', 'Reutlingen', 'Baden-Württemberg', true, 'SRID=4326;POINT(9.2046 48.4914)'),
  ('metzingen', 'Metzingen', 'Baden-Württemberg', true, 'SRID=4326;POINT(9.2850 48.5367)'),
  ('tuebingen', 'Tübingen', 'Baden-Württemberg', true, 'SRID=4326;POINT(9.0576 48.5216)'),
  ('esslingen', 'Esslingen am Neckar', 'Baden-Württemberg', true, 'SRID=4326;POINT(9.3047 48.7406)'),
  ('ludwigsburg', 'Ludwigsburg', 'Baden-Württemberg', true, 'SRID=4326;POINT(9.1914 48.8975)'),
  ('heilbronn', 'Heilbronn', 'Baden-Württemberg', true, 'SRID=4326;POINT(9.2185 49.1427)'),
  ('muenchen', 'München', 'Bayern', false, 'SRID=4326;POINT(11.5820 48.1351)'),
  ('frankfurt', 'Frankfurt am Main', 'Hessen', false, 'SRID=4326;POINT(8.6821 50.1109)'),
  ('berlin', 'Berlin', 'Berlin', false, 'SRID=4326;POINT(13.4050 52.5200)'),
  ('hamburg', 'Hamburg', 'Hamburg', false, 'SRID=4326;POINT(9.9937 53.5511)'),
  ('koeln', 'Köln', 'Nordrhein-Westfalen', false, 'SRID=4326;POINT(6.9603 50.9375)'),
  ('duesseldorf', 'Düsseldorf', 'Nordrhein-Westfalen', false, 'SRID=4326;POINT(6.7735 51.2277)'),
  ('nuernberg', 'Nürnberg', 'Bayern', false, 'SRID=4326;POINT(11.0767 49.4521)');

-- Precios orientativos; se cambian desde el panel de administración (etapa 3).
insert into public.plans (code, name, monthly_price_cents) values
  ('free', 'Básico', 0),
  ('pro', 'VECINO PRO', 1990),
  ('plus', 'VECINO PLUS', 4990);

-- Búsqueda pública: negocios publicados por texto, categoría y ciudad o distancia.
create or replace function public.search_businesses(
  q text default null,
  category_slug text default null,
  city_slug text default null,
  near_lon double precision default null,
  near_lat double precision default null,
  radius_km double precision default 25,
  postal_prefix text default null,
  max_results int default 50
) returns table (
  id uuid, slug text, name text, city text, postal_code text, plan public.plan_code,
  categories text[], distance_km double precision
)
language sql stable security invoker set search_path = public, extensions as $$
  with origin as (
    select case
      when near_lon is not null and near_lat is not null
        then st_setsrid(st_makepoint(near_lon, near_lat), 4326)::geography
      when city_slug is not null
        then (select c.location from cities c where c.slug = city_slug)
    end as g
  )
  select b.id, b.slug, b.name, c.name as city, b.postal_code, b.plan,
    array(select cat.slug from business_categories bc join categories cat on cat.id = bc.category_id
          where bc.business_id = b.id order by cat.sort_order) as categories,
    case when o.g is not null and b.location is not null then st_distance(b.location, o.g) / 1000 end as distance_km
  from businesses b
  left join cities c on c.id = b.city_id
  cross join origin o
  where b.status = 'published'
    and (q is null or q = '' or b.name ilike '%' || q || '%'
         or exists (select 1 from business_translations t where t.business_id = b.id
                    and (t.description ilike '%' || q || '%' or t.products_services ilike '%' || q || '%')))
    and (category_slug is null or exists (
          select 1 from business_categories bc join categories cat on cat.id = bc.category_id
          where bc.business_id = b.id and (cat.slug = category_slug
            or cat.parent_id = (select id from categories where slug = category_slug))))
    and (postal_prefix is null or b.postal_code like postal_prefix || '%')
    and (o.g is null or b.location is null and c.slug = city_slug
         or b.location is not null and st_dwithin(b.location, o.g, radius_km * 1000))
  order by (b.plan <> 'free') desc, distance_km nulls last, b.published_at desc nulls last
  limit least(max_results, 100);
$$;
grant execute on function public.search_businesses to anon, authenticated;
