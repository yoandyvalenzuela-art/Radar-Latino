-- Vecino: esquema inicial (etapa 1)
-- Todo negocio descubierto o propuesto queda pendiente hasta que un administrador lo revise.

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Tipos ---------------------------------------------------------------------
create type public.business_status as enum ('discovered', 'pending', 'published', 'rejected', 'withdrawn');
create type public.plan_code as enum ('free', 'pro', 'plus');
create type public.user_role as enum ('admin', 'owner');
create type public.request_status as enum ('new', 'in_review', 'accepted', 'rejected', 'done');
create type public.data_request_type as enum ('rectification', 'erasure', 'objection', 'access');

-- Perfiles (1:1 con auth.users) --------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'owner',
  full_name text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Ciudades y categorías -----------------------------------------------------
create table public.cities (
  id serial primary key,
  slug text not null unique,
  name text not null,
  state text not null,
  active boolean not null default false,
  location extensions.geography(point, 4326)
);

create table public.categories (
  id serial primary key,
  slug text not null unique,
  parent_id int references public.categories (id) on delete restrict,
  name_es text not null,
  name_de text not null,
  icon text,
  sort_order int not null default 0
);

-- Negocios -------------------------------------------------------------------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  status public.business_status not null default 'pending',
  city_id int references public.cities (id),
  postal_code text,
  street_address text,
  show_address boolean not null default true,
  location extensions.geography(point, 4326),
  phone text,
  whatsapp text,
  website text,
  email text,
  social_links jsonb not null default '{}'::jsonb,
  languages text[] not null default '{es}',
  visibility_level smallint check (visibility_level between 1 and 4),
  plan public.plan_code not null default 'free',
  discovered_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index businesses_status_idx on public.businesses (status);
create index businesses_city_idx on public.businesses (city_id);
create index businesses_location_idx on public.businesses using gist (location);
create index businesses_name_trgm_idx on public.businesses using gin (name extensions.gin_trgm_ops);

create table public.business_translations (
  business_id uuid not null references public.businesses (id) on delete cascade,
  locale text not null check (locale ~ '^[a-z]{2}$'),
  description text,
  story text,
  products_services text,
  primary key (business_id, locale)
);

create table public.business_categories (
  business_id uuid not null references public.businesses (id) on delete cascade,
  category_id int not null references public.categories (id) on delete cascade,
  primary key (business_id, category_id)
);

create table public.opening_hours (
  id serial primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  opens time not null,
  closes time not null
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  storage_path text not null,
  sort_order int not null default 0,
  uploaded_by uuid references auth.users (id),
  rights_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title_es text,
  title_de text,
  valid_from date,
  valid_until date,
  created_at timestamptz not null default now()
);

-- Descubrimiento y procedencia ----------------------------------------------
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete cascade,
  kind text not null,            -- osm, google_places, website, submission, manual
  url text,
  external_id text,
  license text,
  retrieved_at timestamptz not null default now()
);

create table public.discovery_candidates (
  id uuid primary key default gen_random_uuid(),
  source_kind text not null,
  external_id text,
  raw jsonb not null default '{}'::jsonb,
  latino_signals jsonb not null default '[]'::jsonb,
  possible_duplicate_of uuid references public.businesses (id),
  decision public.request_status not null default 'new',
  business_id uuid references public.businesses (id),
  created_at timestamptz not null default now(),
  unique (source_kind, external_id)
);

create table public.visibility_audits (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  checks jsonb not null,
  score smallint not null,
  level smallint not null check (level between 1 and 4),
  created_at timestamptz not null default now()
);

-- Altas propuestas por el público --------------------------------------------
create table public.business_submissions (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check (char_length(business_name) between 2 and 120),
  city text not null check (char_length(city) between 2 and 80),
  category_id int references public.categories (id),
  website text check (website is null or char_length(website) <= 300),
  phone text check (phone is null or char_length(phone) <= 40),
  description text check (description is null or char_length(description) <= 2000),
  submitter_name text not null check (char_length(submitter_name) between 2 and 120),
  submitter_email text not null check (submitter_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  is_owner boolean not null default false,
  locale text not null default 'es',
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);

-- Propietarios y reclamaciones ------------------------------------------------
create table public.business_owners (
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete cascade,
  business_name text not null check (char_length(business_name) between 2 and 120),
  city text not null check (char_length(city) between 2 and 80),
  claimant_name text not null check (char_length(claimant_name) between 2 and 120),
  claimant_email text not null check (claimant_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  claimant_phone text check (claimant_phone is null or char_length(claimant_phone) <= 40),
  role_in_business text check (role_in_business is null or char_length(role_in_business) <= 80),
  message text check (message is null or char_length(message) <= 2000),
  user_id uuid references auth.users (id),
  verification_method text,
  locale text not null default 'es',
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);

-- Contactos y estadísticas ---------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null check (kind in ('whatsapp', 'phone', 'website', 'quote', 'reservation', 'contact_form', 'directions')),
  payload jsonb,                -- datos del formulario; se borran tras el plazo de conservación
  created_at timestamptz not null default now()
);

create table public.page_views (
  business_id uuid references public.businesses (id) on delete cascade,
  path text not null,
  day date not null default current_date,
  views int not null default 0,
  primary key (path, day)
);

-- Planes y suscripciones -----------------------------------------------------
create table public.plans (
  code public.plan_code primary key,
  name text not null,
  monthly_price_cents int not null check (monthly_price_cents >= 0),
  currency text not null default 'EUR',
  stripe_price_id text,
  active boolean not null default true
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  plan public.plan_code not null references public.plans (code),
  stripe_customer_id text,
  stripe_subscription_id text unique,
  status text not null,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- RGPD y auditoría ------------------------------------------------------------
create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete set null,
  kind public.data_request_type not null,
  requester_name text not null,
  requester_email text not null,
  details text,
  status public.request_status not null default 'new',
  due_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigserial primary key,
  actor uuid references auth.users (id),
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- updated_at automático
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
create trigger businesses_touch before update on public.businesses
  for each row execute function public.touch_updated_at();

-- Seguridad por filas ---------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.cities enable row level security;
alter table public.categories enable row level security;
alter table public.businesses enable row level security;
alter table public.business_translations enable row level security;
alter table public.business_categories enable row level security;
alter table public.opening_hours enable row level security;
alter table public.photos enable row level security;
alter table public.offers enable row level security;
alter table public.sources enable row level security;
alter table public.discovery_candidates enable row level security;
alter table public.visibility_audits enable row level security;
alter table public.business_submissions enable row level security;
alter table public.business_owners enable row level security;
alter table public.claims enable row level security;
alter table public.leads enable row level security;
alter table public.page_views enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.data_requests enable row level security;
alter table public.audit_log enable row level security;

-- Lectura pública: solo lo publicado
create policy "categorías públicas" on public.categories for select using (true);
create policy "ciudades públicas" on public.cities for select using (true);
create policy "planes públicos" on public.plans for select using (active);
create policy "negocios publicados" on public.businesses for select using (status = 'published');
create policy "textos de negocios publicados" on public.business_translations for select
  using (exists (select 1 from public.businesses b where b.id = business_id and b.status = 'published'));
create policy "categorías de negocios publicados" on public.business_categories for select
  using (exists (select 1 from public.businesses b where b.id = business_id and b.status = 'published'));
create policy "horarios de negocios publicados" on public.opening_hours for select
  using (exists (select 1 from public.businesses b where b.id = business_id and b.status = 'published'));
create policy "fotos de negocios publicados" on public.photos for select
  using (exists (select 1 from public.businesses b where b.id = business_id and b.status = 'published'));
create policy "ofertas de negocios publicados" on public.offers for select
  using (exists (select 1 from public.businesses b where b.id = business_id and b.status = 'published'));

-- El público solo puede crear solicitudes (no leerlas)
create policy "proponer negocio" on public.business_submissions for insert to anon, authenticated
  with check (status = 'new');
create policy "reclamar ficha" on public.claims for insert to anon, authenticated
  with check (status = 'new');
create policy "solicitud RGPD" on public.data_requests for insert to anon, authenticated
  with check (status = 'new');

-- Propietarios: ver su perfil y sus negocios
create policy "mi perfil" on public.profiles for select using (id = auth.uid());
create policy "mis negocios (propiedad)" on public.business_owners for select using (user_id = auth.uid());

-- Administradores: todo
do $$
declare t text;
begin
  foreach t in array array['profiles','cities','categories','businesses','business_translations','business_categories',
    'opening_hours','photos','offers','sources','discovery_candidates','visibility_audits','business_submissions',
    'business_owners','claims','leads','page_views','plans','subscriptions','data_requests','audit_log']
  loop
    execute format('create policy "admin %1$s" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Perfil automático al registrarse
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
