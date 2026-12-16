-- Guardar una ficha completa en una sola transacción (solo administradores).
create or replace function public.admin_save_business(p jsonb)
returns uuid language plpgsql security invoker set search_path = public, extensions as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_status business_status := (p ->> 'status')::business_status;
  v_was_published boolean := false;
  v_loc geography;
  v_loc_name text;
begin
  if not public.is_admin() then raise exception 'solo administradores' using errcode = '42501'; end if;

  if (p ->> 'lng') is not null and (p ->> 'lat') is not null then
    v_loc := st_setsrid(st_makepoint((p ->> 'lng')::float8, (p ->> 'lat')::float8), 4326)::geography;
  end if;

  if v_status = 'published' then
    if jsonb_array_length(coalesce(p -> 'category_ids', '[]')) = 0 then raise exception 'publicar exige al menos una categoría'; end if;
    if (p ->> 'city_id') is null then raise exception 'publicar exige ciudad'; end if;
    if v_id is null and (p -> 'source' ->> 'kind') is null then raise exception 'publicar exige registrar la fuente'; end if;
  end if;

  if v_id is null then
    insert into businesses (slug, name, status, discovered_at)
    values (p ->> 'slug', p ->> 'name', v_status, now()) returning id into v_id;
  else
    select status = 'published' into v_was_published from businesses where id = v_id for update;
    if not found then raise exception 'negocio no encontrado'; end if;
  end if;

  update businesses set
    slug = p ->> 'slug', name = p ->> 'name', status = v_status,
    city_id = (p ->> 'city_id')::int, postal_code = p ->> 'postal_code', street_address = p ->> 'street_address',
    show_address = coalesce((p ->> 'show_address')::boolean, true), service_area = p ->> 'service_area',
    location = v_loc, phone = p ->> 'phone', whatsapp = p ->> 'whatsapp', website = p ->> 'website',
    email = p ->> 'email', online_shop_url = p ->> 'online_shop_url', booking_url = p ->> 'booking_url',
    social_links = coalesce(p -> 'social_links', '{}'), languages = array(select jsonb_array_elements_text(coalesce(p -> 'languages', '["es"]'))),
    visibility_level = (p ->> 'visibility_level')::smallint,
    published_at = case when v_status = 'published' and not v_was_published then now() else published_at end
  where id = v_id;

  delete from business_categories where business_id = v_id;
  insert into business_categories (business_id, category_id)
  select v_id, x::int from jsonb_array_elements_text(coalesce(p -> 'category_ids', '[]')) x;

  delete from business_translations where business_id = v_id;
  insert into business_translations (business_id, locale, description, story, products_services)
  select v_id, t.key, t.value ->> 'description', t.value ->> 'story', t.value ->> 'products_services'
  from jsonb_each(coalesce(p -> 'translations', '{}')) t
  where coalesce(t.value ->> 'description', t.value ->> 'story', t.value ->> 'products_services') is not null;

  delete from opening_hours where business_id = v_id;
  insert into opening_hours (business_id, weekday, opens, closes)
  select v_id, (h ->> 'weekday')::smallint, (h ->> 'opens')::time, (h ->> 'closes')::time
  from jsonb_array_elements(coalesce(p -> 'hours', '[]')) h;

  if (p -> 'source' ->> 'kind') is not null then
    insert into sources (business_id, kind, url, license)
    values (v_id, p -> 'source' ->> 'kind', p -> 'source' ->> 'url', p -> 'source' ->> 'license');
  end if;

  if (p ->> 'submission_id') is not null then
    update business_submissions set status = 'accepted' where id = (p ->> 'submission_id')::uuid;
  end if;

  insert into audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), 'save', 'business', v_id::text, p);

  return v_id;
end; $$;
grant execute on function public.admin_save_business(jsonb) to authenticated;
