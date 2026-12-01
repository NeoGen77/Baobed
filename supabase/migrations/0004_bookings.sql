-- Baobed : réservations (sprint 4)
-- Le prix est calculé par la base, les changements de statut sont contrôlés,
-- et deux séjours payés ne peuvent pas se chevaucher.

-- ---------------------------------------------------------------------------
-- Création d'une demande
-- ---------------------------------------------------------------------------
create function public.prepare_booking()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  l public.listings%rowtype;
  months int;
begin
  select * into l from public.listings where id = new.listing_id;
  if not found or l.status <> 'publiee' then
    raise exception 'Ce logement n''est pas disponible.';
  end if;
  if l.owner_id = new.guest_id then
    raise exception 'Tu ne peux pas réserver ton propre logement.';
  end if;
  if new.start_date < current_date then
    raise exception 'La date d''arrivée est déjà passée.';
  end if;
  if new.guests > l.capacity then
    raise exception 'Ce logement accueille % personne(s) au maximum.', l.capacity;
  end if;

  if new.type = 'nuit' then
    if l.price_per_night is null then
      raise exception 'Ce logement ne se loue pas à la nuit.';
    end if;
    new.total_amount := (new.end_date - new.start_date) * l.price_per_night;
    new.deposit := 0;
  else
    if l.price_per_month is null then
      raise exception 'Ce logement ne se loue pas au mois.';
    end if;
    months := extract(year from age(new.end_date, new.start_date))::int * 12
            + extract(month from age(new.end_date, new.start_date))::int;
    if months < l.min_months or (new.start_date + make_interval(months => months))::date <> new.end_date then
      raise exception 'Durée minimale : % mois.', l.min_months;
    end if;
    -- À payer à l'entrée : premier mois + caution
    new.total_amount := l.price_per_month + l.deposit;
    new.deposit := l.deposit;
  end if;

  if public.listing_is_busy(new.listing_id, new.start_date, new.end_date, null) then
    raise exception 'Ces dates ne sont plus disponibles.';
  end if;

  new.status := 'demandee';
  new.visit_at := null;
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

-- Vrai si un séjour payé ou un blocage du propriétaire chevauche la période
create function public.listing_is_busy(p_listing uuid, p_start date, p_end date, p_ignore uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    where b.listing_id = p_listing
      and b.status = 'payee'
      and (p_ignore is null or b.id <> p_ignore)
      and b.start_date < p_end and p_start < b.end_date
  ) or exists (
    select 1 from public.availability_blocks a
    where a.listing_id = p_listing
      and a.start_date < p_end and p_start <= a.end_date
  );
$$;

-- Périodes occupées d'un logement, sans dire par qui (pour le calendrier public)
create function public.listing_busy_periods(p_listing uuid)
returns table (start_date date, end_date date)
language sql
stable
security definer set search_path = ''
as $$
  select b.start_date, b.end_date from public.bookings b
  where b.listing_id = p_listing and b.status = 'payee' and b.end_date >= current_date
  union all
  select a.start_date, a.end_date + 1 from public.availability_blocks a
  where a.listing_id = p_listing and a.end_date >= current_date
  order by 1;
$$;

create trigger prepare_booking
  before insert on public.bookings
  for each row execute function public.prepare_booking();

-- ---------------------------------------------------------------------------
-- Changements de statut autorisés
--   voyageur     : demandée / visite prévue / acceptée / payée -> annulée
--   propriétaire : demandée -> visite prévue (mois) / acceptée / refusée
--                  visite prévue -> acceptée / refusée
--                  acceptée -> payée / annulée
--                  payée -> terminée (après la date de fin) / annulée
-- ---------------------------------------------------------------------------
create function public.check_booking_update()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  is_owner boolean;
  is_guest boolean;
  ok boolean := false;
begin
  if auth.uid() is null
     or public.is_admin()
     or current_setting('baobed.system', true) = 'on' then
    new.updated_at := now();
    return new;
  end if;

  -- Ces champs ne bougent jamais après la demande
  new.listing_id := old.listing_id;
  new.guest_id := old.guest_id;
  new.type := old.type;
  new.start_date := old.start_date;
  new.end_date := old.end_date;
  new.guests := old.guests;
  new.total_amount := old.total_amount;
  new.deposit := old.deposit;
  new.message := old.message;
  new.created_at := old.created_at;

  is_guest := old.guest_id = auth.uid();
  select exists (
    select 1 from public.listings l where l.id = old.listing_id and l.owner_id = auth.uid()
  ) into is_owner;

  if new.status = old.status then
    -- Seul le propriétaire peut déplacer une visite déjà prévue
    if not (is_owner and old.status = 'visite_prevue') then
      new.visit_at := old.visit_at;
    end if;
    new.updated_at := now();
    return new;
  end if;

  if is_guest then
    ok := old.status in ('demandee', 'visite_prevue', 'acceptee', 'payee') and new.status = 'annulee';
  end if;

  if is_owner and not ok then
    ok := (old.status = 'demandee' and new.status in ('acceptee', 'refusee'))
       or (old.status = 'demandee' and new.status = 'visite_prevue' and old.type = 'mois' and new.visit_at is not null)
       or (old.status = 'visite_prevue' and new.status in ('acceptee', 'refusee'))
       or (old.status = 'acceptee' and new.status in ('payee', 'annulee'))
       or (old.status = 'payee' and new.status = 'annulee')
       or (old.status = 'payee' and new.status = 'terminee' and old.end_date <= current_date);
  end if;

  if not ok then
    raise exception 'Action impossible sur cette réservation.';
  end if;

  if new.status <> 'visite_prevue' and old.status <> 'visite_prevue' then
    new.visit_at := old.visit_at;
  end if;

  if new.status = 'payee' and public.listing_is_busy(old.listing_id, old.start_date, old.end_date, old.id) then
    raise exception 'Un autre séjour payé occupe déjà ces dates.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger check_booking_update
  before update on public.bookings
  for each row execute function public.check_booking_update();

-- ---------------------------------------------------------------------------
-- Expiration : une demande sans réponse ou une acceptation sans paiement
-- expire au bout de 24 h (72 h pour une demande au mois, le temps de la visite).
-- Appelée par le site à l'ouverture des pages de réservation.
-- ---------------------------------------------------------------------------
create function public.expire_stale_bookings()
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform set_config('baobed.system', 'on', true);
  update public.bookings set status = 'expiree'
  where (status = 'demandee' and type = 'nuit' and created_at < now() - interval '24 hours')
     or (status = 'demandee' and type = 'mois' and created_at < now() - interval '72 hours')
     or (status = 'acceptee' and updated_at < now() - interval '24 hours');
  perform set_config('baobed.system', 'off', true);
end;
$$;

revoke execute on function public.expire_stale_bookings() from public, anon;
grant execute on function public.expire_stale_bookings() to authenticated;

-- ---------------------------------------------------------------------------
-- Téléphones : le voyageur voit celui du propriétaire une fois accepté,
-- le propriétaire voit celui du voyageur qui lui a écrit.
-- ---------------------------------------------------------------------------
create or replace function public.profile_phone(profile_id uuid)
returns text
language sql
stable
security definer set search_path = ''
as $$
  select p.phone from public.profiles p
  where p.id = profile_id
    and (
      profile_id = auth.uid()
      or public.is_admin()
      or exists (
        select 1 from public.bookings b join public.listings l on l.id = b.listing_id
        where b.guest_id = auth.uid() and l.owner_id = profile_id
          and b.status in ('acceptee', 'payee', 'terminee')
      )
      or exists (
        select 1 from public.bookings b join public.listings l on l.id = b.listing_id
        where l.owner_id = auth.uid() and b.guest_id = profile_id
          and b.status in ('demandee', 'visite_prevue', 'acceptee', 'payee', 'terminee')
      )
    );
$$;
