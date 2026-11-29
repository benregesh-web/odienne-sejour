-- =====================================================================
-- ODIENNE SÉJOUR — Étape 1 : base de données
-- À coller dans Supabase > SQL Editor > New query > Run
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text not null check (type in ('hotel', 'residence', 'restaurant')),
  description text,
  price_per_night integer not null default 0 check (price_per_night >= 0),
  address text,
  phone text,                       -- WhatsApp du propriétaire
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  image_url text not null,
  is_main boolean not null default false
);

create table public.bookings (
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

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete set null,
  sender_name text not null,
  sender_phone text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  client_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table public.admins (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'super_admin'
);

create table public.promotions (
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

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  phone text,
  created_at timestamptz not null default now()
);

-- Index utiles (site rapide)
create index on public.properties (is_active, type);
create index on public.property_images (property_id);
create index on public.bookings (property_id, check_in, check_out);
create index on public.promotions (is_active, created_at desc);

-- ---------------------------------------------------------------------
-- 2. FONCTIONS
-- ---------------------------------------------------------------------

-- Est-ce que l'utilisateur connecté est admin ?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where id = auth.uid());
$$;

-- Propriétés déjà prises sur une période (sans exposer les réservations).
-- Utilisée par la recherche par dates de la page d'accueil.
create or replace function public.unavailable_property_ids(p_check_in date, p_check_out date)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select distinct property_id
  from public.bookings
  where status <> 'annulee'
    and check_in < p_check_out
    and check_out > p_check_in;
$$;

grant execute on function public.unavailable_property_ids(date, date) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. SÉCURITÉ (Row Level Security)
-- ---------------------------------------------------------------------

alter table public.properties         enable row level security;
alter table public.property_images    enable row level security;
alter table public.bookings           enable row level security;
alter table public.messages           enable row level security;
alter table public.reviews            enable row level security;
alter table public.admins             enable row level security;
alter table public.promotions         enable row level security;
alter table public.push_subscriptions enable row level security;

-- properties : le public voit les actives, l'admin gère tout
create policy "properties_public_read" on public.properties
  for select using (is_active = true or public.is_admin());
create policy "properties_admin_write" on public.properties
  for all using (public.is_admin()) with check (public.is_admin());

-- property_images : lecture publique, écriture admin
create policy "images_public_read" on public.property_images
  for select using (true);
create policy "images_admin_write" on public.property_images
  for all using (public.is_admin()) with check (public.is_admin());

-- bookings : tout le monde peut créer (sans compte), seul l'admin lit/modifie
create policy "bookings_public_insert" on public.bookings
  for insert with check (true);
create policy "bookings_admin_all" on public.bookings
  for all using (public.is_admin()) with check (public.is_admin());

-- messages : tout le monde peut écrire, seul l'admin lit/répond
create policy "messages_public_insert" on public.messages
  for insert with check (true);
create policy "messages_admin_all" on public.messages
  for all using (public.is_admin()) with check (public.is_admin());

-- reviews : lecture publique, ajout public, gestion admin
create policy "reviews_public_read" on public.reviews
  for select using (true);
create policy "reviews_public_insert" on public.reviews
  for insert with check (true);
create policy "reviews_admin_write" on public.reviews
  for all using (public.is_admin()) with check (public.is_admin());

-- admins : un admin peut seulement se voir lui-même
create policy "admins_self_read" on public.admins
  for select using (id = auth.uid());

-- promotions : le public voit les promos actives et dans les dates
create policy "promotions_public_read" on public.promotions
  for select using (
    public.is_admin()
    or (
      is_active = true
      and (start_date is null or start_date <= current_date)
      and (end_date is null or end_date >= current_date)
    )
  );
create policy "promotions_admin_write" on public.promotions
  for all using (public.is_admin()) with check (public.is_admin());

-- push_subscriptions : tout le monde peut s'abonner, seul l'admin lit
create policy "push_public_insert" on public.push_subscriptions
  for insert with check (true);
create policy "push_admin_all" on public.push_subscriptions
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. STORAGE : bucket public property-images, écriture réservée à l'admin
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('property-images', 'property-images', true)
on conflict (id) do update set public = true;

create policy "property_images_public_read" on storage.objects
  for select using (bucket_id = 'property-images');
create policy "property_images_admin_insert" on storage.objects
  for insert with check (bucket_id = 'property-images' and public.is_admin());
create policy "property_images_admin_update" on storage.objects
  for update using (bucket_id = 'property-images' and public.is_admin());
create policy "property_images_admin_delete" on storage.objects
  for delete using (bucket_id = 'property-images' and public.is_admin());

-- ---------------------------------------------------------------------
-- 5. DONNÉES D'EXEMPLE (à supprimer quand tu as tes vrais établissements)
-- ---------------------------------------------------------------------

insert into public.properties (id, title, type, description, price_per_night, address, phone) values
  ('11111111-1111-1111-1111-111111111111', 'Hôtel Les Palmiers', 'hotel',
   'Chambres climatisées, propres et calmes, au cœur d''Odienné. Eau chaude, ventilateur, télé et gardiennage 24h/24.',
   15000, 'Centre-ville, Odienné', '2250700000001'),
  ('22222222-2222-2222-2222-222222222222', 'Résidence Meublée Kabadougou', 'residence',
   'Belle résidence meublée : 2 chambres, salon, cuisine équipée, WiFi. Parfaite pour une famille ou un séjour de travail.',
   25000, 'Quartier Résidentiel, Odienné', '2250700000002'),
  ('33333333-3333-3333-3333-333333333333', 'Restaurant Maquis d''Or', 'restaurant',
   'Maquis convivial : poulet braisé, attiéké, poisson braisé et boissons fraîches. Livraison possible sur WhatsApp.',
   3500, 'Route de Man, Odienné', '2250700000003');

insert into public.promotions (title, message, property_id, link, is_active, start_date, end_date) values
  ('Promo Week-end Odienné',
   'Salut ! 🔥 Bon plan à Odienné ce week-end : Chambre climatisée à 10.000F au lieu de 15.000F à l''Hôtel Les Palmiers. Il reste 3 chambres. Tu veux que je te réserve ? Réponds OUI et je te garde une place. Voir ici : [lien]',
   '11111111-1111-1111-1111-111111111111', '/property/11111111-1111-1111-1111-111111111111',
   true, current_date, current_date + 30),
  ('Nouvelle Résidence Meublée',
   'Nouveau à Odienné ! 🏠 Belle résidence meublée 2 chambres, salon, cuisine, WiFi, à 25.000F la nuit. Parfait pour famille. Photos ici : [lien]. Tu veux visiter ?',
   '22222222-2222-2222-2222-222222222222', '/property/22222222-2222-2222-2222-222222222222',
   true, current_date, current_date + 30),
  ('Restaurant - Plat du Jour',
   'Tu as faim ? 🍛 Aujourd''hui au Restaurant Maquis d''Or à Odienné : Poulet braisé + Attiéké à 3.500F. Commande sur WhatsApp et on te livre. Voir le menu : [lien]',
   '33333333-3333-3333-3333-333333333333', '/property/33333333-3333-3333-3333-333333333333',
   true, current_date, current_date + 30);

-- ---------------------------------------------------------------------
-- 6. CRÉER TON COMPTE ADMIN (après avoir créé l'utilisateur dans
--    Supabase > Authentication > Users > Add user)
--    Remplace l'email par le tien puis exécute :
--
-- insert into public.admins (id, email, role)
-- select id, email, 'super_admin' from auth.users where email = 'ton@email.com';
-- ---------------------------------------------------------------------
