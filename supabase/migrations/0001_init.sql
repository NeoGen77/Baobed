-- Baobed : schéma initial (V1)
-- À exécuter dans Supabase > SQL Editor, ou avec `supabase db push`.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('user', 'admin');
create type public.listing_status as enum ('en_attente', 'publiee', 'masquee');
create type public.cancellation_policy as enum ('souple', 'stricte');
create type public.booking_type as enum ('nuit', 'mois');
create type public.booking_status as enum (
  'demandee', 'visite_prevue', 'acceptee', 'payee', 'terminee',
  'refusee', 'expiree', 'annulee'
);
create type public.review_target as enum ('logement', 'voyageur');
create type public.block_reason as enum ('bloque', 'reserve');

-- ---------------------------------------------------------------------------
-- Profils (1 par compte auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  phone_verified boolean not null default false,
  id_verified boolean not null default false,
  role public.user_role not null default 'user',
  avatar_url text,
  created_at timestamptz not null default now()
);

-- Crée automatiquement le profil à l'inscription
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Annonces
-- ---------------------------------------------------------------------------
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  neighborhood text not null,            -- quartier (Ouaga 2000, Zogona...)
  property_type text not null,           -- villa, appartement, studio, chambre...
  bedrooms int not null default 1 check (bedrooms >= 0),
  capacity int not null default 1 check (capacity > 0),
  price_per_night int check (price_per_night > 0),   -- FCFA
  price_per_month int check (price_per_month > 0),   -- FCFA
  deposit int not null default 0 check (deposit >= 0), -- caution, FCFA
  min_months int not null default 1 check (min_months >= 1),
  cancellation_policy public.cancellation_policy not null default 'souple',
  mobile_money_number text,
  status public.listing_status not null default 'en_attente',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listing_has_a_price
    check (price_per_night is not null or price_per_month is not null)
);

create index listings_search_idx on public.listings (status, neighborhood);

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  url text not null,
  position int not null default 0
);

create table public.amenities (
  id serial primary key,
  name text not null unique
);

insert into public.amenities (name) values
  ('Climatisation'), ('Ventilateur'), ('Groupe électrogène'), ('Panneaux solaires'),
  ('Forage / eau courante'), ('Wifi'), ('Gardien'), ('Parking'),
  ('Cuisine équipée'), ('Télévision'), ('Meublé');

create table public.listing_amenities (
  listing_id uuid not null references public.listings (id) on delete cascade,
  amenity_id int not null references public.amenities (id) on delete cascade,
  primary key (listing_id, amenity_id)
);

create table public.availability_blocks (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason public.block_reason not null default 'bloque',
  check (end_date >= start_date)
);

-- ---------------------------------------------------------------------------
-- Réservations (nuit ou mois)
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  guest_id uuid not null references public.profiles (id) on delete cascade,
  type public.booking_type not null,
  start_date date not null,
  end_date date not null,
  guests int not null default 1 check (guests > 0),
  total_amount int not null check (total_amount >= 0),  -- FCFA
  deposit int not null default 0,
  status public.booking_status not null default 'demandee',
  message text,
  visit_at timestamptz,                   -- location au mois uniquement
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date > start_date)
);

create index bookings_guest_idx on public.bookings (guest_id);
create index bookings_listing_idx on public.bookings (listing_id);

-- ---------------------------------------------------------------------------
-- Avis (croisés, liés à une réservation terminée)
-- ---------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  target public.review_target not null,
  rating int not null check (rating between 1 and 5),
  comment text,
  published_at timestamptz,               -- null tant que non publié
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (booking_id, author_id)
);

-- ---------------------------------------------------------------------------
-- Sécurité (RLS)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.amenities enable row level security;
alter table public.listing_amenities enable row level security;
alter table public.availability_blocks enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews enable row level security;

-- Profils : lisibles par tous, modifiables par leur propriétaire (sauf rôle et vérifications)
create policy "profils visibles" on public.profiles for select using (true);
create policy "modifier son profil" on public.profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);

-- Seul un admin peut changer le rôle ou les vérifications
create function public.protect_profile_fields()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- auth.uid() est null depuis le SQL Editor : on laisse passer.
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.phone_verified := old.phone_verified;
    new.id_verified := old.id_verified;
  end if;
  return new;
end;
$$;

create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Annonces : publiées visibles par tous ; le propriétaire et l'admin voient tout
create policy "annonces publiques" on public.listings for select
  using (status = 'publiee' or owner_id = auth.uid() or public.is_admin());
create policy "créer son annonce" on public.listings for insert
  with check (owner_id = auth.uid() and status = 'en_attente');
create policy "modifier son annonce" on public.listings for update
  using (owner_id = auth.uid() or public.is_admin());
create policy "supprimer son annonce" on public.listings for delete
  using (owner_id = auth.uid() or public.is_admin());

-- Photos, équipements, disponibilités : suivent la visibilité de l'annonce
create policy "photos visibles" on public.listing_photos for select
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "gérer ses photos" on public.listing_photos for all
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

create policy "équipements visibles" on public.amenities for select using (true);

create policy "équipements d'annonce visibles" on public.listing_amenities for select
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "gérer ses équipements" on public.listing_amenities for all
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

create policy "disponibilités visibles" on public.availability_blocks for select
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "gérer ses disponibilités" on public.availability_blocks for all
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

-- Réservations : visibles par le voyageur et le propriétaire de l'annonce
create policy "voir ses réservations" on public.bookings for select
  using (
    guest_id = auth.uid()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "demander une réservation" on public.bookings for insert
  with check (guest_id = auth.uid() and status = 'demandee');
create policy "mettre à jour une réservation" on public.bookings for update
  using (
    guest_id = auth.uid()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
  );

-- Avis : publiés visibles par tous ; un avis seulement sur un séjour terminé auquel on a participé
create policy "avis publiés" on public.reviews for select
  using ((published_at is not null and not hidden) or author_id = auth.uid() or public.is_admin());
create policy "laisser un avis" on public.reviews for insert
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.bookings b
      join public.listings l on l.id = b.listing_id
      where b.id = booking_id
        and b.status = 'terminee'
        and (b.guest_id = auth.uid() or l.owner_id = auth.uid())
    )
  );
create policy "modérer les avis" on public.reviews for update using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Stockage des photos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('listing-photos', 'listing-photos', true)
on conflict (id) do nothing;

create policy "photos publiques" on storage.objects for select
  using (bucket_id = 'listing-photos');
create policy "envoyer ses photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "supprimer ses photos" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
