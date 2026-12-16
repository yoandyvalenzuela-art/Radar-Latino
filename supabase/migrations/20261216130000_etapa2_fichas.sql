-- Etapa 2: subcategorías, fotos, estadísticas y contactos.

-- Subcategorías (datos de referencia) ----------------------------------------
insert into public.categories (slug, parent_id, name_es, name_de, sort_order)
select v.slug, p.id, v.name_es, v.name_de, v.sort_order
from (values
  ('restaurantes', 'restaurante-mexicano', 'Cocina mexicana', 'Mexikanische Küche', 1),
  ('restaurantes', 'restaurante-peruano', 'Cocina peruana', 'Peruanische Küche', 2),
  ('restaurantes', 'restaurante-colombiano', 'Cocina colombiana', 'Kolumbianische Küche', 3),
  ('restaurantes', 'restaurante-venezolano', 'Cocina venezolana', 'Venezolanische Küche', 4),
  ('restaurantes', 'restaurante-argentino', 'Cocina argentina', 'Argentinische Küche', 5),
  ('restaurantes', 'restaurante-brasileno', 'Cocina brasileña', 'Brasilianische Küche', 6),
  ('restaurantes', 'restaurante-cubano', 'Cocina cubana y caribeña', 'Kubanische und karibische Küche', 7),
  ('restaurantes', 'restaurante-centroamericano', 'Cocina centroamericana', 'Mittelamerikanische Küche', 8),
  ('restaurantes', 'cafeteria-panaderia', 'Cafetería y panadería', 'Café und Bäckerei', 9),
  ('restaurantes', 'comida-para-llevar', 'Comida para llevar', 'Essen zum Mitnehmen', 10),
  ('alimentacion', 'supermercado-latino', 'Supermercado latino', 'Lateinamerikanischer Supermarkt', 1),
  ('alimentacion', 'carniceria', 'Carnicería', 'Metzgerei', 2),
  ('alimentacion', 'fruteria', 'Frutas y verduras', 'Obst und Gemüse', 3),
  ('productos-latinos', 'tienda-online-productos', 'Tienda online de productos', 'Onlineshop für Produkte', 1),
  ('productos-latinos', 'bebidas', 'Bebidas', 'Getränke', 2),
  ('productos-latinos', 'artesania', 'Artesanía', 'Kunsthandwerk', 3),
  ('peluquerias', 'barberia', 'Barbería', 'Barbershop', 1),
  ('peluquerias', 'peluqueria', 'Peluquería', 'Friseursalon', 2),
  ('belleza', 'unas', 'Uñas', 'Nageldesign', 1),
  ('belleza', 'estetica', 'Estética y cosmética', 'Kosmetik', 2),
  ('belleza', 'masajes', 'Masajes', 'Massagen', 3),
  ('reparaciones', 'reparacion-moviles', 'Móviles y ordenadores', 'Handy- und Computerreparatur', 1),
  ('reparaciones', 'costura', 'Costura y arreglos', 'Schneiderei und Änderungen', 2),
  ('reparaciones', 'manitas', 'Manitas', 'Hausmeisterservice', 3),
  ('talleres', 'mecanica', 'Mecánica general', 'Kfz-Werkstatt', 1),
  ('talleres', 'chapa-pintura', 'Chapa y pintura', 'Karosserie und Lack', 2),
  ('construccion', 'pintura', 'Pintura', 'Malerarbeiten', 1),
  ('construccion', 'albanileria', 'Albañilería', 'Maurerarbeiten', 2),
  ('construccion', 'suelos-azulejos', 'Suelos y azulejos', 'Böden und Fliesen', 3),
  ('limpieza', 'limpieza-hogar', 'Limpieza de hogares', 'Haushaltsreinigung', 1),
  ('limpieza', 'limpieza-oficinas', 'Limpieza de oficinas', 'Büroreinigung', 2),
  ('transporte', 'mudanzas', 'Mudanzas', 'Umzüge', 1),
  ('transporte', 'envios-latinoamerica', 'Envíos a Latinoamérica', 'Versand nach Lateinamerika', 2),
  ('profesionales', 'diseno-web', 'Diseño web y marketing', 'Webdesign und Marketing', 1),
  ('profesionales', 'fotografia', 'Fotografía y vídeo', 'Foto und Video', 2),
  ('profesionales', 'clases', 'Clases y formación', 'Unterricht und Kurse', 3),
  ('profesionales', 'salud', 'Salud y terapia', 'Gesundheit und Therapie', 4),
  ('abogados', 'extranjeria', 'Extranjería e inmigración', 'Ausländer- und Migrationsrecht', 1),
  ('abogados', 'laboral', 'Derecho laboral', 'Arbeitsrecht', 2),
  ('abogados', 'asesoria-fiscal', 'Asesoría fiscal y contable', 'Steuer- und Buchhaltungsberatung', 3),
  ('abogados', 'seguros', 'Seguros', 'Versicherungen', 4),
  ('traduccion', 'traduccion-jurada', 'Traducción jurada', 'Beglaubigte Übersetzung', 1),
  ('traduccion', 'interpretacion', 'Interpretación', 'Dolmetschen', 2),
  ('viajes', 'vuelos-latinoamerica', 'Vuelos a Latinoamérica', 'Flüge nach Lateinamerika', 1),
  ('musica', 'clases-baile', 'Clases de baile', 'Tanzkurse', 1),
  ('musica', 'musicos', 'Músicos y grupos', 'Musiker und Bands', 2),
  ('djs-eventos', 'dj', 'DJ', 'DJ', 1),
  ('djs-eventos', 'organizacion-eventos', 'Organización de eventos', 'Eventplanung', 2),
  ('catering', 'catering-eventos', 'Catering para eventos', 'Catering für Events', 1),
  ('catering', 'reposteria', 'Repostería y tartas', 'Konditorei und Torten', 2)
) as v(parent_slug, slug, name_es, name_de, sort_order)
join public.categories p on p.slug = v.parent_slug;

-- Campos adicionales de la ficha ---------------------------------------------
alter table public.businesses
  add column service_area text,                         -- si trabaja a domicilio: zona en lugar de dirección
  add column online_shop_url text,
  add column booking_url text;

alter table public.photos add column alt_es text, add column alt_de text;
alter table public.offers add column description_es text, add column description_de text;

-- Fotos: bucket público de solo lectura ---------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-photos', 'business-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "admin sube fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'business-photos' and public.is_admin());
create policy "admin borra fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'business-photos' and public.is_admin());

-- Estadísticas sin datos personales -----------------------------------------
-- Visitas: un contador por ficha y día. No se guarda IP, cookie ni navegador.
create or replace function public.track_view(p_business_id uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from businesses where id = p_business_id and status = 'published') then return; end if;
  insert into page_views (business_id, path, day, views) values (p_business_id, left(p_path, 200), current_date, 1)
  on conflict (path, day) do update set views = page_views.views + 1;
end; $$;

-- Clics en WhatsApp, teléfono, web, etc. Solo el tipo y la fecha.
create or replace function public.track_click(p_business_id uuid, p_kind text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('whatsapp', 'phone', 'website', 'directions', 'online_shop', 'booking', 'social') then return; end if;
  if not exists (select 1 from businesses where id = p_business_id and status = 'published') then return; end if;
  insert into leads (business_id, kind) values (p_business_id, p_kind);
end; $$;

alter table public.leads drop constraint leads_kind_check;
alter table public.leads add constraint leads_kind_check
  check (kind in ('whatsapp', 'phone', 'website', 'directions', 'online_shop', 'booking', 'social', 'quote', 'reservation', 'contact_form'));

-- Mensajes del formulario de contacto: se guardan para el negocio y se borran a los 90 días.
create or replace function public.send_contact(
  p_business_id uuid, p_name text, p_email text, p_phone text, p_message text, p_kind text default 'contact_form'
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('contact_form', 'quote', 'reservation') then raise exception 'tipo no válido'; end if;
  if not exists (select 1 from businesses where id = p_business_id and status = 'published') then
    raise exception 'negocio no publicado';
  end if;
  if char_length(p_name) not between 2 and 120 or p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     or char_length(p_message) not between 5 and 2000 or char_length(coalesce(p_phone, '')) > 40 then
    raise exception 'datos no válidos';
  end if;
  insert into leads (business_id, kind, payload)
  values (p_business_id, p_kind, jsonb_build_object('name', p_name, 'email', p_email, 'phone', p_phone, 'message', p_message));
end; $$;

create or replace function public.purge_old_lead_payloads() returns int
language sql security definer set search_path = public as $$
  with u as (update leads set payload = null where payload is not null and created_at < now() - interval '90 days' returning 1)
  select count(*)::int from u;
$$;

revoke execute on function public.purge_old_lead_payloads() from public, anon, authenticated;
grant execute on function public.track_view(uuid, text) to anon, authenticated;
grant execute on function public.track_click(uuid, text) to anon, authenticated;
grant execute on function public.send_contact(uuid, text, text, text, text, text) to anon, authenticated;

-- Fuentes visibles en fichas publicadas (atribución de OpenStreetMap, etc.)
create policy "fuentes de negocios publicados" on public.sources for select
  using (exists (select 1 from public.businesses b where b.id = business_id and b.status = 'published'));
