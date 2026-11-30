-- =====================================================================
-- ODIENNÉ SÉJOUR — supabase_complet.sql  (VERSION FINALE)
-- UN SEUL FICHIER : tout le site. À coller UNE fois dans
-- Supabase > SQL Editor > New query > Run.
--
-- Tu peux le relancer sans danger (même si l'ancien 001 a déjà été
-- exécuté) : rien n'est supprimé, tout est mis à jour.
--
-- AVANT DE LANCER (2 minutes) :
--   1. Supabase > Authentication > Users > Add user > Create new user
--      -> ton email + un mot de passe, coche "Auto Confirm User".
--   2. Ci-dessous, remplace  ton@email.com  par ce même email
--      (une seule fois, ligne marquée  <<< REMPLACE ICI).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 0. COMPTE ADMIN
-- ---------------------------------------------------------------------

create table if not exists public.admins (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'super_admin'
);

do $$
declare
  v_email text := 'ton@email.com';   -- <<< REMPLACE ICI par ton email admin
  v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(v_email);
  if v_id is null then
    raise notice 'ADMIN NON CRÉÉ : aucun utilisateur avec l''email %. Crée-le dans Authentication > Users puis relance ce fichier.', v_email;
  else
    insert into public.admins (id, email, role)
    values (v_id, v_email, 'super_admin')
    on conflict (id) do update set email = excluded.email;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text not null check (type in ('hotel', 'residence', 'restaurant', 'pressing', 'supermarche', 'terrain', 'servante', 'maison', 'livraison')),
  description text,
  price_per_night integer not null default 0 check (price_per_night >= 0),
  address text,
  phone text,                       -- WhatsApp du propriétaire
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  image_url text not null,
  is_main boolean not null default false
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete restrict,
  client_name text not null,
  client_phone text not null,
  check_in date not null,
  check_out date not null,
  guests integer not null default 1 check (guests > 0),
  total_price integer not null default 0,
  payment_method text not null default 'espece' check (payment_method in ('cinetpay', 'espece')),
  payment_status text not null default 'en_attente' check (payment_status in ('en_attente', 'paye', 'echoue')),
  status text not null default 'en_attente' check (status in ('en_attente', 'confirmee', 'annulee')),
  receive_whatsapp_promo boolean not null default true,
  created_at timestamptz not null default now(),
  check (check_out > check_in)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete set null,
  sender_name text not null,
  sender_phone text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  client_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  image_url text,
  property_id uuid references public.properties(id) on delete set null, -- peut être vide
  link text,
  is_active boolean not null default true,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.property_videos (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  video_url text not null,
  created_at timestamptz not null default now()
);

-- Colonnes ajoutées après la première version (sans effet si déjà là)
alter table public.properties
  add column if not exists max_guests integer not null default 2 check (max_guests > 0),
  add column if not exists amenities text[] not null default '{}';

-- Nouvelles catégories : pressing, supermarché, terrain, agence servante, agence maison, livraison
alter table public.properties drop constraint if exists properties_type_check;
alter table public.properties add constraint properties_type_check
  check (type in ('hotel', 'residence', 'restaurant', 'pressing', 'supermarche', 'terrain', 'servante', 'maison', 'livraison'));

-- Comment afficher le prix : par nuit, par mois, à vendre, à partir de, sur demande, aucun
alter table public.properties
  add column if not exists price_unit text not null default 'nuit'
  check (price_unit in ('nuit', 'mois', 'vente', 'a_partir', 'sur_demande', 'aucun'));

alter table public.messages
  add column if not exists admin_reply text,
  add column if not exists replied_at timestamptz;

alter table public.promotions
  add column if not exists last_pushed_at timestamptz;

-- Référence du paiement CinetPay (pour retrouver la réservation payée)
alter table public.bookings
  add column if not exists payment_ref text;

create unique index if not exists bookings_payment_ref_idx
  on public.bookings (payment_ref) where payment_ref is not null;

-- Index (site rapide)
create index if not exists properties_active_type_idx on public.properties (is_active, type);
create index if not exists property_images_property_idx on public.property_images (property_id);
create index if not exists property_videos_property_idx on public.property_videos (property_id);
create index if not exists bookings_property_dates_idx on public.bookings (property_id, check_in, check_out);
create index if not exists bookings_created_idx on public.bookings (created_at desc);
create index if not exists messages_created_idx on public.messages (created_at desc);
create index if not exists promotions_active_idx on public.promotions (is_active, created_at desc);

-- ---------------------------------------------------------------------
-- 2. FONCTIONS
-- ---------------------------------------------------------------------

-- L'utilisateur connecté est-il admin ?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where id = auth.uid());
$$;

-- Adresses déjà prises sur une période (sans exposer les réservations).
-- Les restaurants ne sont jamais bloqués.
create or replace function public.unavailable_property_ids(p_check_in date, p_check_out date)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select distinct b.property_id
  from public.bookings b
  join public.properties p on p.id = b.property_id
  where p.type <> 'restaurant'
    and b.status <> 'annulee'
    and b.check_in < p_check_out
    and b.check_out > p_check_in;
$$;

grant execute on function public.unavailable_property_ids(date, date) to anon, authenticated;

-- Réservation sécurisée : le prix est calculé ici, le client ne peut pas le falsifier.
create or replace function public.create_booking(
  p_property_id uuid,
  p_client_name text,
  p_client_phone text,
  p_check_in date,
  p_check_out date,
  p_guests integer,
  p_payment_method text,
  p_receive_promo boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.properties%rowtype;
  v_phone text;
  v_out date;
  v_total integer;
  v_method text;
  v_id uuid;
begin
  select * into v_prop from public.properties where id = p_property_id and is_active = true;
  if not found then
    raise exception 'Cet établissement n''est plus disponible.';
  end if;

  -- Pressing, supermarché, terrain, servante, maison : pas de réservation, une demande (Messages)
  if v_prop.type not in ('hotel', 'residence', 'restaurant') then
    raise exception 'Pour ce service, utilisez le formulaire de demande.';
  end if;

  if char_length(trim(coalesce(p_client_name, ''))) < 2 then
    raise exception 'Merci d''indiquer votre nom.';
  end if;

  -- Téléphone : on garde les chiffres, un numéro local à 10 chiffres reçoit l'indicatif 225
  v_phone := regexp_replace(coalesce(p_client_phone, ''), '\D', '', 'g');
  if char_length(v_phone) = 10 then
    v_phone := '225' || v_phone;
  end if;
  if char_length(v_phone) < 8 or char_length(v_phone) > 15 then
    raise exception 'Numéro de téléphone invalide.';
  end if;

  if p_check_in is null or p_check_in < current_date then
    raise exception 'La date d''arrivée est invalide.';
  end if;

  if p_guests is null or p_guests < 1 or p_guests > v_prop.max_guests then
    raise exception 'Nombre de personnes invalide (maximum : %).', v_prop.max_guests;
  end if;

  if v_prop.type = 'restaurant' then
    -- Réservation de table : un seul jour, paiement sur place
    v_out := p_check_in + 1;
    v_total := 0;
    v_method := 'espece';
  else
    if p_check_out is null or p_check_out <= p_check_in then
      raise exception 'La date de départ doit être après la date d''arrivée.';
    end if;
    v_out := p_check_out;
    v_total := (v_out - p_check_in) * v_prop.price_per_night;
    v_method := case when p_payment_method = 'cinetpay' then 'cinetpay' else 'espece' end;

    if exists (
      select 1 from public.bookings b
      where b.property_id = p_property_id
        and b.status <> 'annulee'
        and b.check_in < v_out
        and b.check_out > p_check_in
    ) then
      raise exception 'Ces dates sont déjà réservées. Choisissez d''autres dates.';
    end if;
  end if;

  insert into public.bookings (
    property_id, client_name, client_phone, check_in, check_out, guests,
    total_price, payment_method, receive_whatsapp_promo
  ) values (
    p_property_id, trim(p_client_name), v_phone, p_check_in, v_out, p_guests,
    v_total, v_method, coalesce(p_receive_promo, true)
  )
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.create_booking(uuid, text, text, date, date, integer, text, boolean)
  to anon, authenticated;

-- Résumé d'une réservation pour la page de confirmation (uuid impossible à deviner)
create or replace function public.get_booking_summary(p_id uuid)
returns table (
  id uuid,
  title text,
  type text,
  address text,
  owner_phone text,
  client_name text,
  check_in date,
  check_out date,
  guests integer,
  total_price integer,
  payment_method text,
  payment_status text,
  status text
)
language sql
stable
security definer
set search_path = public
as $$
  select b.id, p.title, p.type, p.address, p.phone, b.client_name,
         b.check_in, b.check_out, b.guests, b.total_price,
         b.payment_method, b.payment_status, b.status
  from public.bookings b
  join public.properties p on p.id = b.property_id
  where b.id = p_id;
$$;

grant execute on function public.get_booking_summary(uuid) to anon, authenticated;

-- Se désabonner des notifications (bouton "Ne plus recevoir" du site)
create or replace function public.unsubscribe_push(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint;
$$;

grant execute on function public.unsubscribe_push(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. SÉCURITÉ (Row Level Security)
-- ---------------------------------------------------------------------

alter table public.properties         enable row level security;
alter table public.property_images    enable row level security;
alter table public.property_videos    enable row level security;
alter table public.bookings           enable row level security;
alter table public.messages           enable row level security;
alter table public.reviews            enable row level security;
alter table public.admins             enable row level security;
alter table public.promotions         enable row level security;
alter table public.push_subscriptions enable row level security;

-- properties : le public voit les actives, l'admin gère tout
drop policy if exists "properties_public_read" on public.properties;
create policy "properties_public_read" on public.properties
  for select using (is_active = true or public.is_admin());
drop policy if exists "properties_admin_write" on public.properties;
create policy "properties_admin_write" on public.properties
  for all using (public.is_admin()) with check (public.is_admin());

-- property_images
drop policy if exists "images_public_read" on public.property_images;
create policy "images_public_read" on public.property_images
  for select using (true);
drop policy if exists "images_admin_write" on public.property_images;
create policy "images_admin_write" on public.property_images
  for all using (public.is_admin()) with check (public.is_admin());

-- property_videos
drop policy if exists "videos_public_read" on public.property_videos;
create policy "videos_public_read" on public.property_videos
  for select using (true);
drop policy if exists "videos_admin_write" on public.property_videos;
create policy "videos_admin_write" on public.property_videos
  for all using (public.is_admin()) with check (public.is_admin());

-- bookings : création uniquement via create_booking(), l'admin lit et modifie
drop policy if exists "bookings_public_insert" on public.bookings;
drop policy if exists "bookings_admin_all" on public.bookings;
create policy "bookings_admin_all" on public.bookings
  for all using (public.is_admin()) with check (public.is_admin());

-- messages : tout le monde peut écrire, seul l'admin lit / répond
drop policy if exists "messages_public_insert" on public.messages;
create policy "messages_public_insert" on public.messages
  for insert with check (
    char_length(trim(sender_name)) > 0
    and char_length(trim(message)) > 0
    and is_read = false
    and admin_reply is null
  );
drop policy if exists "messages_admin_all" on public.messages;
create policy "messages_admin_all" on public.messages
  for all using (public.is_admin()) with check (public.is_admin());

-- reviews
drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read" on public.reviews
  for select using (true);
drop policy if exists "reviews_public_insert" on public.reviews;
create policy "reviews_public_insert" on public.reviews
  for insert with check (true);
drop policy if exists "reviews_admin_write" on public.reviews;
create policy "reviews_admin_write" on public.reviews
  for all using (public.is_admin()) with check (public.is_admin());

-- admins : un admin peut seulement se voir lui-même
drop policy if exists "admins_self_read" on public.admins;
create policy "admins_self_read" on public.admins
  for select using (id = auth.uid());

-- promotions : le public voit les promos actives et dans les dates
drop policy if exists "promotions_public_read" on public.promotions;
create policy "promotions_public_read" on public.promotions
  for select using (
    public.is_admin()
    or (
      is_active = true
      and (start_date is null or start_date <= current_date)
      and (end_date is null or end_date >= current_date)
    )
  );
drop policy if exists "promotions_admin_write" on public.promotions;
create policy "promotions_admin_write" on public.promotions
  for all using (public.is_admin()) with check (public.is_admin());

-- push_subscriptions : tout le monde peut s'abonner, seul l'admin lit / supprime
drop policy if exists "push_public_insert" on public.push_subscriptions;
create policy "push_public_insert" on public.push_subscriptions
  for insert with check (true);
drop policy if exists "push_admin_all" on public.push_subscriptions;
create policy "push_admin_all" on public.push_subscriptions
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. STOCKAGE : bucket public property-images, écriture réservée à l'admin
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('property-images', 'property-images', true)
on conflict (id) do update set public = true;

drop policy if exists "property_images_public_read" on storage.objects;
create policy "property_images_public_read" on storage.objects
  for select using (bucket_id = 'property-images');

drop policy if exists "property_images_admin_insert" on storage.objects;
create policy "property_images_admin_insert" on storage.objects
  for insert with check (bucket_id = 'property-images' and public.is_admin());

drop policy if exists "property_images_admin_update" on storage.objects;
create policy "property_images_admin_update" on storage.objects
  for update using (bucket_id = 'property-images' and public.is_admin());

drop policy if exists "property_images_admin_delete" on storage.objects;
create policy "property_images_admin_delete" on storage.objects
  for delete using (bucket_id = 'property-images' and public.is_admin());

-- ---------------------------------------------------------------------
-- 5. DONNÉES D'EXEMPLE (3 adresses + 3 promos actives)
--    Tu pourras les modifier ou les supprimer depuis l'admin.
-- ---------------------------------------------------------------------

insert into public.properties (id, title, type, description, price_per_night, address, phone, max_guests, amenities) values
  ('11111111-1111-1111-1111-111111111111', 'Hôtel Les Palmiers', 'hotel',
   'Chambres climatisées, propres et calmes, au cœur d''Odienné. Eau chaude, ventilateur, télé et gardiennage 24h/24.',
   15000, 'Centre-ville, Odienné', '2250700000001', 3,
   array['Climatisation', 'Eau chaude', 'Télévision', 'Ventilateur', 'Gardiennage 24h/24']),
  ('22222222-2222-2222-2222-222222222222', 'Résidence Meublée Kabadougou', 'residence',
   'Belle résidence meublée : 2 chambres, salon, cuisine équipée, WiFi. Parfaite pour une famille ou un séjour de travail.',
   25000, 'Quartier Résidentiel, Odienné', '2250700000002', 6,
   array['WiFi', 'Cuisine équipée', 'Salon', '2 chambres', 'Climatisation', 'Parking']),
  ('33333333-3333-3333-3333-333333333333', 'Restaurant Maquis d''Or', 'restaurant',
   'Maquis convivial : poulet braisé, attiéké, poisson braisé et boissons fraîches. Livraison possible sur WhatsApp.',
   3500, 'Route de Man, Odienné', '2250700000003', 30,
   array['Poulet braisé', 'Attiéké', 'Poisson braisé', 'Boissons fraîches', 'Livraison WhatsApp'])
on conflict (id) do nothing;

-- Les restaurants affichent "à partir de"
update public.properties set price_unit = 'a_partir' where type = 'restaurant' and price_unit = 'nuit';

-- Exemple : service de livraison de repas (maisons, bureaux et chantiers)
insert into public.properties (id, title, type, description, price_per_night, price_unit, address, phone, max_guests, amenities)
values ('99999999-9999-9999-9999-999999999999', 'Odienné Livraison Express', 'livraison',
  'Nous livrons vos repas partout dans Odienné : à la maison, au bureau et sur les chantiers. Commande groupée possible pour les équipes. Paiement à la livraison.',
  500, 'a_partir', 'Tout Odienné', '2250700000009', 1,
  array['Tout Odienné', 'Livraison à domicile', 'Livraison sur chantier', 'Commande groupée', 'Paiement à la livraison'])
on conflict (id) do nothing;

-- =====================================================================
-- LIVRAISON DE REPAS : menu avec prix par plat + commandes
-- La commande n'est « prise en compte » (statut "nouvelle") que lorsque
-- le client a payé la moitié (reste à la livraison) ou la totalité.
-- =====================================================================
alter table public.properties
  add column if not exists delivery_enabled boolean not null default false,
  add column if not exists delivery_fee integer not null default 0;

alter table public.properties drop constraint if exists properties_delivery_fee_check;
alter table public.properties add constraint properties_delivery_fee_check
  check (delivery_fee >= 0 and delivery_fee % 5 = 0);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text,
  price integer not null check (price > 0 and price % 5 = 0),
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists menu_items_property_idx on public.menu_items(property_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete restrict,
  client_name text not null,
  client_phone text not null,
  delivery_address text not null,
  note text,
  items jsonb not null,
  subtotal integer not null,
  delivery_fee integer not null default 0,
  total integer not null,
  pay_mode text not null check (pay_mode in ('moitie', 'totale')),
  amount_due_now integer not null,
  paid_amount integer not null default 0,
  payment_ref text,
  payment_status text not null default 'en_attente' check (payment_status in ('en_attente', 'acompte', 'paye', 'echoue')),
  status text not null default 'en_attente_paiement'
    check (status in ('en_attente_paiement', 'nouvelle', 'en_preparation', 'en_livraison', 'livree', 'annulee')),
  created_at timestamptz not null default now()
);
create index if not exists orders_status_idx on public.orders(status, created_at desc);
create index if not exists orders_payment_ref_idx on public.orders(payment_ref);

alter table public.menu_items enable row level security;
alter table public.orders     enable row level security;

drop policy if exists "menu_public_read" on public.menu_items;
create policy "menu_public_read" on public.menu_items
  for select using (
    is_available = true
    and exists (select 1 from public.properties p where p.id = property_id and p.is_active = true)
  );
drop policy if exists "menu_admin_all" on public.menu_items;
create policy "menu_admin_all" on public.menu_items
  for all using (public.is_admin()) with check (public.is_admin());

-- orders : aucune écriture publique, tout passe par create_order()
drop policy if exists "orders_admin_all" on public.orders;
create policy "orders_admin_all" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());

-- Crée une commande ; les prix sont recalculés ici avec le vrai menu (jamais ceux du téléphone)
-- p_items : [{"id": "<uuid du plat>", "qty": 2}, ...]
create or replace function public.create_order(
  p_property_id uuid,
  p_client_name text,
  p_client_phone text,
  p_address text,
  p_note text,
  p_items jsonb,
  p_pay_mode text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.properties%rowtype;
  v_phone text;
  v_line jsonb;
  v_item public.menu_items%rowtype;
  v_qty integer;
  v_lines jsonb := '[]'::jsonb;
  v_sub integer := 0;
  v_total integer;
  v_due integer;
  v_id uuid;
begin
  select * into v_prop from public.properties
  where id = p_property_id and is_active = true and delivery_enabled = true
    and type in ('restaurant', 'livraison');
  if not found then
    raise exception 'La livraison n''est pas disponible pour cette adresse.';
  end if;

  if char_length(trim(coalesce(p_client_name, ''))) < 2 then
    raise exception 'Merci d''indiquer votre nom.';
  end if;
  if char_length(trim(coalesce(p_address, ''))) < 3 then
    raise exception 'Merci d''indiquer où livrer.';
  end if;
  if p_pay_mode not in ('moitie', 'totale') then
    raise exception 'Choisissez comment payer.';
  end if;

  v_phone := regexp_replace(coalesce(p_client_phone, ''), '\D', '', 'g');
  if char_length(v_phone) = 10 then
    v_phone := '225' || v_phone;
  end if;
  if char_length(v_phone) < 8 or char_length(v_phone) > 15 then
    raise exception 'Numéro de téléphone invalide.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 40 then
    raise exception 'Choisissez au moins un plat.';
  end if;

  for v_line in select * from jsonb_array_elements(p_items) loop
    begin
      v_qty := (v_line ->> 'qty')::integer;
      select * into v_item from public.menu_items
        where id = (v_line ->> 'id')::uuid and property_id = p_property_id and is_available = true;
    exception when others then
      raise exception 'Commande invalide, rechargez la page.';
    end;
    if v_item.id is null then
      raise exception 'Un plat n''est plus disponible. Rechargez la page.';
    end if;
    if v_qty is null or v_qty < 1 or v_qty > 50 then
      raise exception 'Quantité invalide.';
    end if;
    v_sub := v_sub + v_item.price * v_qty;
    v_lines := v_lines || jsonb_build_array(
      jsonb_build_object('id', v_item.id, 'name', v_item.name, 'price', v_item.price, 'qty', v_qty));
  end loop;

  v_total := v_sub + v_prop.delivery_fee;
  v_due := case when p_pay_mode = 'totale' then v_total else (ceil(v_total / 10.0) * 5)::integer end;
  if v_due < 100 then
    raise exception 'Commande trop petite pour un paiement en ligne (minimum 100 F à payer).';
  end if;

  insert into public.orders (property_id, client_name, client_phone, delivery_address, note, items,
                             subtotal, delivery_fee, total, pay_mode, amount_due_now)
  values (p_property_id, trim(p_client_name), v_phone, trim(p_address), nullif(trim(coalesce(p_note, '')), ''),
          v_lines, v_sub, v_prop.delivery_fee, v_total, p_pay_mode, v_due)
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.create_order(uuid, text, text, text, text, jsonb, text)
  to anon, authenticated;

-- Résumé pour la page de confirmation (uuid impossible à deviner)
create or replace function public.get_order_summary(p_id uuid)
returns table (
  id uuid,
  title text,
  owner_phone text,
  client_name text,
  delivery_address text,
  items jsonb,
  subtotal integer,
  delivery_fee integer,
  total integer,
  pay_mode text,
  amount_due_now integer,
  paid_amount integer,
  payment_status text,
  status text
)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, p.title, p.phone, o.client_name, o.delivery_address, o.items, o.subtotal,
         o.delivery_fee, o.total, o.pay_mode, o.amount_due_now, o.paid_amount,
         o.payment_status, o.status
  from public.orders o
  join public.properties p on p.id = o.property_id
  where o.id = p_id;
$$;

grant execute on function public.get_order_summary(uuid) to anon, authenticated;

-- Exemples : menu pour le restaurant d'exemple et le service de livraison
do $$
declare
  r record;
begin
  for r in
    select id, type from public.properties
    where id in ('33333333-3333-3333-3333-333333333333', '99999999-9999-9999-9999-999999999999')
      and delivery_enabled = false
      and not exists (select 1 from public.menu_items m where m.property_id = properties.id)
  loop
    update public.properties
      set delivery_enabled = true, delivery_fee = case when r.type = 'restaurant' then 500 else 1000 end
      where id = r.id;
    insert into public.menu_items (property_id, name, description, price) values
      (r.id, 'Poulet braisé + attiéké', 'Demi-poulet braisé, attiéké, oignons et piment', 3500),
      (r.id, 'Poisson braisé + attiéké', 'Capitaine ou carpe grillée, attiéké, sauce tomate', 4000),
      (r.id, 'Riz sauce graine', 'Riz blanc et sauce graine avec viande', 2500),
      (r.id, 'Kedjenou de poulet', 'Poulet mijoté aux légumes, avec attiéké', 3000),
      (r.id, 'Boisson fraîche (bouteille)', 'Coca, Fanta ou eau', 500);
  end loop;
end $$;

-- Exemples des nouvelles catégories (seulement s'il n'y en a encore aucune)
do $$
begin
  if not exists (
    select 1 from public.properties
    where type in ('pressing', 'supermarche', 'terrain', 'servante', 'maison')
  ) then
    insert into public.properties (id, title, type, description, price_per_night, price_unit, address, phone, max_guests, amenities) values
      ('44444444-4444-4444-4444-444444444444', 'Pressing Éclat', 'pressing',
       'Lavage, repassage et nettoyage à sec. Nous récupérons et livrons votre linge à domicile. Service express en 24h.',
       500, 'a_partir', 'Centre-ville, Odienné', '2250700000004', 1,
       array['Lavage', 'Repassage', 'Nettoyage à sec', 'Retrait à domicile', 'Livraison à domicile', 'Service express 24h']),
      ('55555555-5555-5555-5555-555555555555', 'Supermarché Kabadougou', 'supermarche',
       'Alimentation, boissons, produits frais, hygiène et entretien. Livraison à domicile possible sur WhatsApp.',
       0, 'aucun', 'Route de Man, Odienné', '2250700000005', 1,
       array['Alimentation', 'Boissons', 'Produits frais', 'Hygiène et entretien', 'Livraison à domicile', 'Ouvert 7j/7']),
      ('66666666-6666-6666-6666-666666666666', 'Terrain 500 m² - Quartier Résidentiel', 'terrain',
       'Beau terrain de 500 m² (lot de 20 m x 25 m), plat et bien situé. Attestation villageoise disponible. Visite possible, prix négociable.',
       3500000, 'vente', 'Quartier Résidentiel, Odienné', '2250700000006', 1,
       array['Attestation villageoise', 'Lotissement approuvé', 'Accès route bitumée', 'Prix négociable']),
      ('77777777-7777-7777-7777-777777777777', 'Agence Servante Awa', 'servante',
       'Nous plaçons des aides ménagères sérieuses et vérifiées : ménage, cuisine, lessive, garde d''enfants. À la journée ou au mois.',
       30000, 'mois', 'Centre-ville, Odienné', '2250700000007', 1,
       array['Ménage', 'Cuisine', 'Lessive et repassage', 'Garde d’enfants', 'Personnes vérifiées', 'À la journée', 'Au mois']),
      ('88888888-8888-8888-8888-888888888888', 'Agence Maison Odienné Immo', 'maison',
       'Maisons à louer et à vendre à Odienné : villas et maisons de 2 à 4 chambres avec cour. Visites organisées sur rendez-vous.',
       75000, 'mois', 'Centre-ville, Odienné', '2250700000008', 1,
       array['3 chambres', 'Salon', 'Cour clôturée', 'Eau courante', 'Électricité (CIE)', 'Parking'])
    on conflict (id) do nothing;
  end if;
end $$;

-- Si les exemples existaient déjà sans capacité ni équipements, on les complète
update public.properties set max_guests = 3,
  amenities = array['Climatisation', 'Eau chaude', 'Télévision', 'Ventilateur', 'Gardiennage 24h/24']
where id = '11111111-1111-1111-1111-111111111111' and amenities = '{}';

update public.properties set max_guests = 6,
  amenities = array['WiFi', 'Cuisine équipée', 'Salon', '2 chambres', 'Climatisation', 'Parking']
where id = '22222222-2222-2222-2222-222222222222' and amenities = '{}';

update public.properties set max_guests = 30,
  amenities = array['Poulet braisé', 'Attiéké', 'Poisson braisé', 'Boissons fraîches', 'Livraison WhatsApp']
where id = '33333333-3333-3333-3333-333333333333' and amenities = '{}';

insert into public.promotions (title, message, property_id, link, is_active, start_date, end_date)
select 'Promo Week-end Odienné',
  'Salut ! 🔥 Bon plan à Odienné ce week-end : Chambre climatisée à 10.000F au lieu de 15.000F à l''Hôtel Les Palmiers. Il reste 3 chambres. Tu veux que je te réserve ? Réponds OUI et je te garde une place. Voir ici : [lien]',
  '11111111-1111-1111-1111-111111111111', '/property/11111111-1111-1111-1111-111111111111',
  true, current_date, current_date + 30
where not exists (select 1 from public.promotions where title = 'Promo Week-end Odienné');

insert into public.promotions (title, message, property_id, link, is_active, start_date, end_date)
select 'Nouvelle Résidence Meublée',
  'Nouveau à Odienné ! 🏠 Belle résidence meublée 2 chambres, salon, cuisine, WiFi, à 25.000F la nuit. Parfait pour famille. Photos ici : [lien]. Tu veux visiter ?',
  '22222222-2222-2222-2222-222222222222', '/property/22222222-2222-2222-2222-222222222222',
  true, current_date, current_date + 30
where not exists (select 1 from public.promotions where title = 'Nouvelle Résidence Meublée');

insert into public.promotions (title, message, property_id, link, is_active, start_date, end_date)
select 'Restaurant - Plat du Jour',
  'Tu as faim ? 🍛 Aujourd''hui au Restaurant Maquis d''Or à Odienné : Poulet braisé + Attiéké à 3.500F. Commande sur WhatsApp et on te livre. Voir le menu : [lien]',
  '33333333-3333-3333-3333-333333333333', '/property/33333333-3333-3333-3333-333333333333',
  true, current_date, current_date + 30
where not exists (select 1 from public.promotions where title = 'Restaurant - Plat du Jour');

-- ---------------------------------------------------------------------
-- 6. CONTRÔLE : tu dois voir UNE ligne avec ton email.
--    Si le résultat est vide : l'admin n'est pas créé. Crée l'utilisateur
--    dans Authentication > Users, vérifie l'email ligne "REMPLACE ICI",
--    puis relance ce fichier.
-- ---------------------------------------------------------------------

select email, role from public.admins;
