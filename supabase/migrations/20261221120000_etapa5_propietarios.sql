-- Etapa 5: panel del propietario.
-- El dueño crea una cuenta, reclama su ficha, el administrador la aprueba y a partir de ahí
-- el dueño edita su ficha, sube fotos, publica promociones y ve sus estadísticas según su plan.
-- Toda escritura del propietario pasa por funciones que comprueban propiedad y límites del plan.

-- Límites de cada plan (editables en /admin/planes) ----------------------------
alter table public.plans add column limits jsonb not null default '{}'::jsonb;
update public.plans set limits = case code
  when 'free' then '{"max_photos":1,"max_offers":0,"extended_profile":false,"social_links":false,"stats":false,"contact_stats":false}'::jsonb
  when 'pro'  then '{"max_photos":10,"max_offers":3,"extended_profile":true,"social_links":true,"stats":true,"contact_stats":false}'::jsonb
  else             '{"max_photos":30,"max_offers":10,"extended_profile":true,"social_links":true,"stats":true,"contact_stats":true}'::jsonb
end;

-- Reclamaciones: verificación y revisión ----------------------------------------
alter table public.claims
  add column code_hash text,
  add column code_expires_at timestamptz,
  add column code_attempts smallint not null default 0,
  add column code_sent_count smallint not null default 0,
  add column code_sent_at timestamptz,
  add column email_verified_at timestamptz,
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users (id) on delete set null,
  add column review_note text check (review_note is null or char_length(review_note) <= 500);
alter table public.claims add constraint claims_verification_method_check
  check (verification_method is null or verification_method in ('business_email', 'phone_call', 'other'));
create index claims_user_idx on public.claims (user_id);

-- Borrar una cuenta no debe fallar por referencias antiguas (RGPD, art. 17).
alter table public.claims drop constraint claims_user_id_fkey,
  add constraint claims_user_id_fkey foreign key (user_id) references auth.users (id) on delete set null;
alter table public.photos drop constraint photos_uploaded_by_fkey,
  add constraint photos_uploaded_by_fkey foreign key (uploaded_by) references auth.users (id) on delete set null;
alter table public.audit_log drop constraint audit_log_actor_fkey,
  add constraint audit_log_actor_fkey foreign key (actor) references auth.users (id) on delete set null;
alter table public.discovery_candidates drop constraint discovery_candidates_reviewed_by_fkey,
  add constraint discovery_candidates_reviewed_by_fkey foreign key (reviewed_by) references auth.users (id) on delete set null;

-- El formulario público (sin cuenta) no puede rellenar campos de verificación ni de usuario.
drop policy "reclamar ficha" on public.claims;
create policy "reclamar ficha" on public.claims for insert to anon, authenticated
  with check (status = 'new' and user_id is null and email_verified_at is null and code_hash is null
    and reviewed_at is null and code_attempts = 0 and code_sent_count = 0);
create policy "mis reclamaciones" on public.claims for select to authenticated using (user_id = auth.uid());

-- Peticiones de cambio de plan (hasta que lleguen los pagos con Stripe en la etapa 6) --
create table public.plan_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  plan public.plan_code not null,
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);
alter table public.plan_requests enable row level security;
create policy "admin plan_requests" on public.plan_requests for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "mis peticiones de plan" on public.plan_requests for select to authenticated using (user_id = auth.uid());

-- Ayudas -------------------------------------------------------------------------
create or replace function public.is_business_owner(p_business uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from business_owners where business_id = p_business and user_id = auth.uid() and verified);
$$;
grant execute on function public.is_business_owner(uuid) to authenticated;

create or replace function public.business_limits(p_business uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(p.limits, '{}'::jsonb) from businesses b join plans p on p.code = b.plan where b.id = p_business;
$$;
grant execute on function public.business_limits(uuid) to authenticated;

-- La ruta de una foto empieza por el id del negocio: "<uuid>/<archivo>".
create or replace function public.owns_photo_path(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_folder text := split_part(p_name, '/', 1);
begin
  if v_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return public.is_business_owner(v_folder::uuid);
end; $$;
grant execute on function public.owns_photo_path(text) to authenticated;

-- Lectura: el propietario ve su ficha completa aunque no esté publicada ----------------
create policy "propietario lee su negocio" on public.businesses for select to authenticated using (public.is_business_owner(id));
create policy "propietario lee textos" on public.business_translations for select to authenticated using (public.is_business_owner(business_id));
create policy "propietario lee categorías" on public.business_categories for select to authenticated using (public.is_business_owner(business_id));
create policy "propietario lee horarios" on public.opening_hours for select to authenticated using (public.is_business_owner(business_id));
create policy "propietario lee fotos" on public.photos for select to authenticated using (public.is_business_owner(business_id));
create policy "propietario lee promociones" on public.offers for select to authenticated using (public.is_business_owner(business_id));

-- Fotos en Storage: solo en la carpeta de su negocio y sin pasar del límite del plan.
create policy "propietario sube fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'business-photos' and public.owns_photo_path(name)
    and (select count(*) from public.photos ph where ph.business_id = split_part(name, '/', 1)::uuid)
        < coalesce((public.business_limits(split_part(name, '/', 1)::uuid) ->> 'max_photos')::int, 0));
create policy "propietario borra fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'business-photos' and public.owns_photo_path(name));

-- Reclamar una ficha con cuenta ----------------------------------------------------------
create or replace function public.owner_claim(
  p_business uuid, p_method text, p_role text default null, p_phone text default null,
  p_message text default null, p_locale text default 'es', p_name text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_b record;
  v_email text;
  v_name text;
  v_id uuid;
begin
  if v_uid is null then raise exception 'inicia sesión' using errcode = '42501'; end if;
  if p_method not in ('business_email', 'phone_call', 'other') then raise exception 'método no válido'; end if;
  select b.id, b.name, b.email, b.phone, c.name as city into v_b
    from businesses b left join cities c on c.id = b.city_id where b.id = p_business and b.status = 'published';
  if not found then raise exception 'negocio no disponible'; end if;
  if p_method = 'business_email' and v_b.email is null then raise exception 'la ficha no tiene email'; end if;
  if exists (select 1 from business_owners where business_id = p_business and user_id = v_uid and verified) then
    raise exception 'ya gestionas esta ficha';
  end if;
  select id into v_id from claims where business_id = p_business and user_id = v_uid and status in ('new', 'in_review');
  if found then return v_id; end if;
  if (select count(*) from claims where user_id = v_uid and status in ('new', 'in_review')) >= 5 then
    raise exception 'demasiadas reclamaciones abiertas';
  end if;
  select email into v_email from auth.users where id = v_uid;
  v_name := coalesce(nullif(trim(p_name), ''), (select full_name from profiles where id = v_uid), split_part(v_email, '@', 1));
  insert into claims (business_id, business_name, city, claimant_name, claimant_email, claimant_phone, role_in_business,
    message, user_id, verification_method, locale)
  values (p_business, v_b.name, coalesce(v_b.city, 'Sin ciudad'), left(v_name, 120), v_email, nullif(left(p_phone, 40), ''),
    nullif(left(p_role, 80), ''), nullif(left(p_message, 2000), ''), v_uid, p_method, case when p_locale = 'de' then 'de' else 'es' end)
  returning id into v_id;
  return v_id;
end; $$;
revoke execute on function public.owner_claim(uuid, text, text, text, text, text, text) from public, anon;
grant execute on function public.owner_claim(uuid, text, text, text, text, text, text) to authenticated;

-- Código por email al correo del negocio: solo el servidor (clave secreta) puede generarlo,
-- así el código nunca llega al navegador de quien reclama.
create or replace function public.claim_issue_code(p_claim uuid, p_user uuid)
returns table (code text, business_email text, business_name text, locale text)
language plpgsql security definer set search_path = public as $$
declare v_c record; v_code text;
begin
  if auth.role() <> 'service_role' then raise exception 'no autorizado' using errcode = '42501'; end if;
  select c.*, b.email as b_email, b.name as b_name into v_c
    from claims c join businesses b on b.id = c.business_id
    where c.id = p_claim and c.user_id = p_user and c.status in ('new', 'in_review') for update of c;
  if not found then raise exception 'reclamación no encontrada'; end if;
  if v_c.b_email is null then raise exception 'la ficha no tiene email'; end if;
  if v_c.email_verified_at is not null then raise exception 'ya verificado'; end if;
  if v_c.code_sent_count >= 5 then raise exception 'demasiados envíos'; end if;
  if v_c.code_sent_at is not null and v_c.code_sent_at > now() - interval '60 seconds' then raise exception 'espera un minuto'; end if;
  v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
  update claims set code_hash = encode(sha256(convert_to(p_claim::text || ':' || v_code, 'UTF8')), 'hex'),
    code_expires_at = now() + interval '30 minutes', code_attempts = 0,
    code_sent_count = code_sent_count + 1, code_sent_at = now()
  where id = p_claim;
  return query select v_code, v_c.b_email, v_c.b_name, v_c.locale;
end; $$;
revoke execute on function public.claim_issue_code(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_issue_code(uuid, uuid) to service_role;

create or replace function public.owner_verify_claim_code(p_claim uuid, p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_c record;
begin
  select * into v_c from claims where id = p_claim and user_id = auth.uid() for update;
  if not found then raise exception 'reclamación no encontrada'; end if;
  if v_c.email_verified_at is not null then return true; end if;
  if v_c.code_hash is null or v_c.code_expires_at < now() or v_c.code_attempts >= 5 then return false; end if;
  if v_c.code_hash = encode(sha256(convert_to(p_claim::text || ':' || trim(coalesce(p_code, '')), 'UTF8')), 'hex') then
    update claims set email_verified_at = now(), code_hash = null, status = 'in_review' where id = p_claim;
    return true;
  end if;
  update claims set code_attempts = code_attempts + 1 where id = p_claim;
  return false;
end; $$;
revoke execute on function public.owner_verify_claim_code(uuid, text) from public, anon;
grant execute on function public.owner_verify_claim_code(uuid, text) to authenticated;

-- El administrador aprueba o rechaza ---------------------------------------------------
create or replace function public.admin_review_claim(p_claim uuid, p_approve boolean, p_note text default null)
returns table (claimant_email text, locale text, business_name text, approved boolean)
language plpgsql security definer set search_path = public as $$
declare v_c record;
begin
  if not public.is_admin() then raise exception 'solo administradores' using errcode = '42501'; end if;
  select * into v_c from claims where id = p_claim for update;
  if not found then raise exception 'reclamación no encontrada'; end if;
  if p_approve then
    if v_c.user_id is null or v_c.business_id is null then
      raise exception 'para dar acceso la reclamación debe venir de una cuenta y de una ficha existente';
    end if;
    insert into business_owners (business_id, user_id, verified) values (v_c.business_id, v_c.user_id, true)
    on conflict (business_id, user_id) do update set verified = true;
  end if;
  update claims set status = case when p_approve then 'accepted'::request_status else 'rejected'::request_status end,
    reviewed_at = now(), reviewed_by = auth.uid(), review_note = nullif(left(p_note, 500), '')
  where id = p_claim;
  insert into audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), case when p_approve then 'approve_claim' else 'reject_claim' end, 'claim', p_claim::text,
    jsonb_build_object('business_id', v_c.business_id, 'user_id', v_c.user_id));
  return query select v_c.claimant_email, v_c.locale, v_c.business_name, p_approve;
end; $$;
revoke execute on function public.admin_review_claim(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_claim(uuid, boolean, text) to authenticated;

-- Propietarios de una ficha, con su email (solo administradores).
create or replace function public.admin_business_owners(p_business uuid)
returns table (user_id uuid, email text, full_name text, verified boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.user_id, u.email::text, p.full_name, o.verified, o.created_at
  from business_owners o join auth.users u on u.id = o.user_id left join profiles p on p.id = o.user_id
  where o.business_id = p_business and public.is_admin()
  order by o.created_at;
$$;
revoke execute on function public.admin_business_owners(uuid) from public, anon;
grant execute on function public.admin_business_owners(uuid) to authenticated;

-- El propietario guarda su ficha ---------------------------------------------------------
-- Puede cambiar contacto, horario, idiomas y textos. Nombre, dirección, ciudad y categorías
-- los cambia el administrador (se piden con una solicitud de rectificación).
create or replace function public.owner_save_business(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := (p ->> 'id')::uuid;
  v_limits jsonb;
  v_ext boolean;
  v_before jsonb;
  l text;
begin
  if not public.is_business_owner(v_id) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  v_limits := public.business_limits(v_id);
  v_ext := coalesce((v_limits ->> 'extended_profile')::boolean, false);
  select to_jsonb(b) - 'location' into v_before from businesses b where id = v_id;

  update businesses set
    phone = p ->> 'phone', whatsapp = p ->> 'whatsapp', website = p ->> 'website', email = p ->> 'email',
    online_shop_url = p ->> 'online_shop_url', booking_url = p ->> 'booking_url',
    service_area = p ->> 'service_area', show_address = coalesce((p ->> 'show_address')::boolean, show_address),
    languages = array(select jsonb_array_elements_text(coalesce(p -> 'languages', '["es"]'))),
    social_links = case when coalesce((v_limits ->> 'social_links')::boolean, false) then coalesce(p -> 'social_links', '{}') else social_links end
  where id = v_id;

  foreach l in array array['es', 'de'] loop
    insert into business_translations (business_id, locale, description, story, products_services)
    values (v_id, l, p -> 'translations' -> l ->> 'description',
      case when v_ext then p -> 'translations' -> l ->> 'story' end,
      case when v_ext then p -> 'translations' -> l ->> 'products_services' end)
    on conflict (business_id, locale) do update set
      description = excluded.description,
      story = case when v_ext then excluded.story else business_translations.story end,
      products_services = case when v_ext then excluded.products_services else business_translations.products_services end;
  end loop;
  delete from business_translations where business_id = v_id and description is null and story is null and products_services is null;

  delete from opening_hours where business_id = v_id;
  insert into opening_hours (business_id, weekday, opens, closes)
  select v_id, (h ->> 'weekday')::smallint, (h ->> 'opens')::time, (h ->> 'closes')::time
  from jsonb_array_elements(coalesce(p -> 'hours', '[]')) h;

  update sources set retrieved_at = now() where business_id = v_id and kind = 'owner';
  if not found then insert into sources (business_id, kind) values (v_id, 'owner'); end if;

  insert into audit_log (actor, action, entity, entity_id, before, after)
  values (auth.uid(), 'owner_save', 'business', v_id::text, v_before, p);
end; $$;
revoke execute on function public.owner_save_business(jsonb) from public, anon;
grant execute on function public.owner_save_business(jsonb) to authenticated;

-- Fotos ------------------------------------------------------------------------------------
create or replace function public.owner_add_photo(p_business uuid, p_path text, p_alt_es text default null, p_alt_de text default null)
returns uuid language plpgsql security definer set search_path = public, storage as $$
declare v_count int; v_max int; v_id uuid;
begin
  if not public.is_business_owner(p_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  if split_part(p_path, '/', 1) <> p_business::text then raise exception 'ruta no válida'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'business-photos' and name = p_path) then
    raise exception 'la foto no se ha subido';
  end if;
  perform 1 from businesses where id = p_business for update;
  select count(*) into v_count from photos where business_id = p_business;
  v_max := coalesce((public.business_limits(p_business) ->> 'max_photos')::int, 0);
  if v_count >= v_max then raise exception 'límite de fotos del plan'; end if;
  insert into photos (business_id, storage_path, sort_order, uploaded_by, rights_confirmed, alt_es, alt_de)
  values (p_business, p_path, v_count, auth.uid(), true, nullif(left(p_alt_es, 200), ''), nullif(left(p_alt_de, 200), ''))
  returning id into v_id;
  return v_id;
end; $$;
revoke execute on function public.owner_add_photo(uuid, text, text, text) from public, anon;
grant execute on function public.owner_add_photo(uuid, text, text, text) to authenticated;

-- Borra la fila y devuelve la ruta para borrar el archivo.
create or replace function public.owner_delete_photo(p_photo uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_path text; v_business uuid;
begin
  select storage_path, business_id into v_path, v_business from photos where id = p_photo;
  if not found or not public.is_business_owner(v_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  delete from photos where id = p_photo;
  return v_path;
end; $$;
revoke execute on function public.owner_delete_photo(uuid) from public, anon;
grant execute on function public.owner_delete_photo(uuid) to authenticated;

-- Pone una foto la primera (portada de la ficha).
create or replace function public.owner_cover_photo(p_photo uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_business uuid;
begin
  select business_id into v_business from photos where id = p_photo;
  if not found or not public.is_business_owner(v_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  with ordered as (
    select id, row_number() over (order by (id = p_photo) desc, sort_order, created_at) - 1 as rn
    from photos where business_id = v_business
  )
  update photos ph set sort_order = o.rn from ordered o where ph.id = o.id;
end; $$;
revoke execute on function public.owner_cover_photo(uuid) from public, anon;
grant execute on function public.owner_cover_photo(uuid) to authenticated;

-- Promociones ------------------------------------------------------------------------------
create or replace function public.owner_add_offer(p_business uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_count int; v_max int; v_id uuid;
begin
  if not public.is_business_owner(p_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  if coalesce(nullif(trim(p ->> 'title_es'), ''), nullif(trim(p ->> 'title_de'), '')) is null then raise exception 'falta el título'; end if;
  if (p ->> 'valid_from') is not null and (p ->> 'valid_until') is not null and (p ->> 'valid_until')::date < (p ->> 'valid_from')::date then
    raise exception 'fechas no válidas';
  end if;
  perform 1 from businesses where id = p_business for update;
  select count(*) into v_count from offers where business_id = p_business and (valid_until is null or valid_until >= current_date);
  v_max := coalesce((public.business_limits(p_business) ->> 'max_offers')::int, 0);
  if v_count >= v_max then raise exception 'límite de promociones del plan'; end if;
  insert into offers (business_id, title_es, title_de, description_es, description_de, valid_from, valid_until)
  values (p_business, nullif(left(trim(p ->> 'title_es'), 120), ''), nullif(left(trim(p ->> 'title_de'), 120), ''),
    nullif(left(trim(p ->> 'description_es'), 300), ''), nullif(left(trim(p ->> 'description_de'), 300), ''),
    (p ->> 'valid_from')::date, (p ->> 'valid_until')::date)
  returning id into v_id;
  insert into audit_log (actor, action, entity, entity_id, after) values (auth.uid(), 'owner_add_offer', 'business', p_business::text, p);
  return v_id;
end; $$;
revoke execute on function public.owner_add_offer(uuid, jsonb) from public, anon;
grant execute on function public.owner_add_offer(uuid, jsonb) to authenticated;

create or replace function public.owner_delete_offer(p_offer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_business uuid;
begin
  select business_id into v_business from offers where id = p_offer;
  if not found or not public.is_business_owner(v_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  delete from offers where id = p_offer;
end; $$;
revoke execute on function public.owner_delete_offer(uuid) from public, anon;
grant execute on function public.owner_delete_offer(uuid) to authenticated;

-- Estadísticas: por día, sin datos personales. Los mensajes solo con el plan que lo incluye.
create or replace function public.owner_stats(p_business uuid, p_days int default 30)
returns table (day date, views bigint, clicks bigint, messages bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_limits jsonb; v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
begin
  if not public.is_business_owner(p_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  v_limits := public.business_limits(p_business);
  if not coalesce((v_limits ->> 'stats')::boolean, false) then raise exception 'tu plan no incluye estadísticas'; end if;
  return query
  select d::date,
    coalesce((select sum(v.views) from page_views v where v.business_id = p_business and v.day = d::date), 0)::bigint,
    (select count(*) from leads l where l.business_id = p_business and l.created_at::date = d::date
      and l.kind not in ('contact_form', 'quote', 'reservation')),
    case when coalesce((v_limits ->> 'contact_stats')::boolean, false) then
      (select count(*) from leads l where l.business_id = p_business and l.created_at::date = d::date
        and l.kind in ('contact_form', 'quote', 'reservation')) end
  from generate_series(current_date - (v_days - 1), current_date, interval '1 day') d
  order by 1;
end; $$;
revoke execute on function public.owner_stats(uuid, int) from public, anon;
grant execute on function public.owner_stats(uuid, int) to authenticated;

create or replace function public.owner_clicks_by_kind(p_business uuid, p_days int default 30)
returns table (kind text, clicks bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_limits jsonb; v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
begin
  if not public.is_business_owner(p_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  v_limits := public.business_limits(p_business);
  if not coalesce((v_limits ->> 'stats')::boolean, false) then raise exception 'tu plan no incluye estadísticas'; end if;
  return query
  select l.kind, count(*) from leads l
  where l.business_id = p_business and l.created_at::date > current_date - v_days
    and (coalesce((v_limits ->> 'contact_stats')::boolean, false) or l.kind not in ('contact_form', 'quote', 'reservation'))
  group by l.kind order by 2 desc;
end; $$;
revoke execute on function public.owner_clicks_by_kind(uuid, int) from public, anon;
grant execute on function public.owner_clicks_by_kind(uuid, int) to authenticated;

-- Pedir un cambio de plan (el administrador lo aplica; aún no hay cobros).
create or replace function public.owner_request_plan(p_business uuid, p_plan public.plan_code) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_business_owner(p_business) then raise exception 'no gestionas esta ficha' using errcode = '42501'; end if;
  if exists (select 1 from businesses where id = p_business and plan = p_plan) then raise exception 'ya tienes ese plan'; end if;
  update plan_requests set status = 'rejected' where business_id = p_business and status in ('new', 'in_review') and plan <> p_plan;
  if not exists (select 1 from plan_requests where business_id = p_business and plan = p_plan and status in ('new', 'in_review')) then
    insert into plan_requests (business_id, user_id, plan) values (p_business, auth.uid(), p_plan);
  end if;
end; $$;
revoke execute on function public.owner_request_plan(uuid, public.plan_code) from public, anon;
grant execute on function public.owner_request_plan(uuid, public.plan_code) to authenticated;

-- El propietario puede dejar de gestionar una ficha (la ficha sigue publicada).
create or replace function public.owner_leave_business(p_business uuid) returns void
language sql security definer set search_path = public as $$
  delete from business_owners where business_id = p_business and user_id = auth.uid();
$$;
revoke execute on function public.owner_leave_business(uuid) from public, anon;
grant execute on function public.owner_leave_business(uuid) to authenticated;

-- El administrador cambia el plan de un negocio y cierra las peticiones pendientes.
create or replace function public.admin_set_plan(p_business uuid, p_plan public.plan_code) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo administradores' using errcode = '42501'; end if;
  update businesses set plan = p_plan where id = p_business;
  update plan_requests set status = case when plan = p_plan then 'done'::request_status else 'rejected'::request_status end
  where business_id = p_business and status in ('new', 'in_review');
  insert into audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), 'set_plan', 'business', p_business::text, jsonb_build_object('plan', p_plan));
end; $$;
grant execute on function public.admin_set_plan(uuid, public.plan_code) to authenticated;
