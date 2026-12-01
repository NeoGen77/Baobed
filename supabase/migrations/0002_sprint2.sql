-- Le numéro Mobile Money ne doit pas être public : on le sort de `listings`
-- (lisible par tous) vers une table visible seulement par le propriétaire
-- et par un voyageur dont la demande a été acceptée.

create table public.listing_payment_info (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  mobile_money_number text not null
);

insert into public.listing_payment_info (listing_id, mobile_money_number)
select id, mobile_money_number from public.listings where mobile_money_number is not null;

alter table public.listings drop column mobile_money_number;

alter table public.listing_payment_info enable row level security;

create policy "voir le numéro de paiement" on public.listing_payment_info for select
  using (
    exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
    or exists (
      select 1 from public.bookings b
      where b.listing_id = listing_payment_info.listing_id
        and b.guest_id = auth.uid()
        and b.status in ('acceptee', 'payee', 'terminee')
    )
    or public.is_admin()
  );

create policy "gérer son numéro de paiement" on public.listing_payment_info for all
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Validation des annonces : seul un admin peut approuver.
-- Un propriétaire peut masquer / republier une annonce déjà approuvée,
-- mais ne peut pas publier lui-même une annonce en attente ou refusée.
-- ---------------------------------------------------------------------------
alter table public.listings add column approved boolean not null default false;

create function public.protect_listing_status()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- auth.uid() est null depuis le SQL Editor : on laisse passer.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  new.approved := old.approved;
  if new.status = 'publiee' and not old.approved then
    new.status := old.status;
  end if;
  return new;
end;
$$;

create trigger protect_listing_status
  before update on public.listings
  for each row execute function public.protect_listing_status();

-- ---------------------------------------------------------------------------
-- Correctif sprint 1 : depuis le SQL Editor (auth.uid() null), on doit pouvoir
-- changer le rôle d'un profil, par exemple pour se nommer admin.
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.phone_verified := old.phone_verified;
    new.id_verified := old.id_verified;
  end if;
  return new;
end;
$$;
