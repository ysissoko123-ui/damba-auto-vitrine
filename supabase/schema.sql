-- ============================================================
-- Damba Auto SARL — base de données du catalogue (Supabase)
-- À coller dans : Supabase → SQL Editor → New query → Run
-- Idempotent : peut être relancé sans casse.
-- ============================================================

-- 1) Table des véhicules -------------------------------------
create table if not exists public.vehicules (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  marque       text not null,
  modele       text not null,
  annee        int,
  categorie    text,
  km           int,
  energie      text,
  boite        text,
  etat         text,
  nouveau      boolean not null default false,
  statut       text not null default 'Disponible',   -- Disponible | Réservé | Vendu
  description  text,
  img          text default 'berline',               -- illustration de secours (sans photo)
  photos       text[] not null default '{}',         -- jusqu'à 10 URL de photos
  ordre        int not null default 0
);

-- 2) Administrateurs : qui a le droit d'écrire -----------------
--    Seuls les comptes listés ici peuvent modifier le catalogue.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.est_admin()
returns boolean language sql stable security definer set search_path = public
as $fn$ select exists (select 1 from public.admins where user_id = auth.uid()) $fn$;
revoke all on function public.est_admin() from public;
grant execute on function public.est_admin() to authenticated;

-- 2b) Sécurité au niveau ligne (RLS) -------------------------
alter table public.vehicules enable row level security;

drop policy if exists "vehicules_lecture_publique" on public.vehicules;
create policy "vehicules_lecture_publique"
  on public.vehicules for select using (true);

drop policy if exists "vehicules_ecriture_admin" on public.vehicules;
create policy "vehicules_ecriture_admin"
  on public.vehicules for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- Déclarer les administrateurs (adapter la liste si besoin)
insert into public.admins(user_id)
select id from auth.users
 where email in (
   'dambaauto2003@gmail.com',        -- compte pro
   'ysissoko123@gmail.com',          -- Yacouba
   'amadou.sissoko_9403@gmail.com'   -- Amadou (frère)
 )
on conflict (user_id) do nothing;

-- 3) Stockage des photos (compartiment public) ---------------
insert into storage.buckets (id, name, public)
values ('vehicules', 'vehicules', true)
on conflict (id) do nothing;

drop policy if exists "photos_lecture_publique" on storage.objects;
create policy "photos_lecture_publique"
  on storage.objects for select using (bucket_id = 'vehicules');

drop policy if exists "photos_ecriture_admin" on storage.objects;
create policy "photos_ecriture_admin"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicules' and public.est_admin());

drop policy if exists "photos_maj_admin" on storage.objects;
create policy "photos_maj_admin"
  on storage.objects for update to authenticated
  using (bucket_id = 'vehicules' and public.est_admin());

drop policy if exists "photos_suppression_admin" on storage.objects;
create policy "photos_suppression_admin"
  on storage.objects for delete to authenticated
  using (bucket_id = 'vehicules' and public.est_admin());

-- 4) Catalogue de départ (les 8 véhicules actuels) -----------
--    Sans prix. Photos vides : l'illustration de secours s'affiche.
--    Tu pourras les modifier/remplacer depuis le back-office.
insert into public.vehicules (marque, modele, annee, categorie, km, energie, boite, etat, img, nouveau, statut, description, ordre)
select * from (values
  ('Toyota','Land Cruiser Prado',2021,'SUV',60000,'Diesel','Automatique','Très bon','suv',true,'Disponible','4x4 robuste, à l''aise sur la route comme sur la piste. Climatisation, 7 places, entretien suivi au Parc Damba Auto.',1),
  ('Toyota','Hilux',2019,'Pick-up',90000,'Diesel','Manuelle','Bon','pickup',false,'Disponible','La référence des pick-up. Capacité tout-terrain et charge utile élevée, idéal chantier et usage professionnel.',2),
  ('Hyundai','Tucson',2020,'SUV',75000,'Essence','Automatique','Très bon','suv',false,'Disponible','SUV confortable et bien équipé, caméra de recul et écran tactile. Parfait pour la ville et les longs trajets.',3),
  ('Toyota','Corolla',2021,'Berline',42000,'Essence','Automatique','Excellent','berline',false,'Disponible','Berline fiable et économique. Consommation réduite, entretien simple, très demandée en ville.',4),
  ('Ford','Ranger',2018,'Pick-up',110000,'Diesel','Manuelle','Bon','pickup',false,'Disponible','Pick-up double cabine, moteur endurant. Bon compromis entre usage familial et transport de charge.',5),
  ('Mercedes','Classe C',2018,'Berline',84000,'Diesel','Automatique','Très bon','berline',false,'Disponible','Berline premium, intérieur cuir et finition soignée. Souvent choisie pour la représentation et les déplacements officiels.',6),
  ('Renault','Kangoo',2017,'Utilitaire',122000,'Diesel','Manuelle','Bon','utilitaire',false,'Disponible','Petit utilitaire économique pour les livraisons en ville. Faible consommation, entretien peu coûteux.',7),
  ('Sinotruk','Howo 10 tonnes',2016,'Camion',210000,'Diesel','Manuelle','Bon','camion',false,'Disponible','Camion benne pour le transport de matériaux et les chantiers. Porteur 10 tonnes, mécanique simple à entretenir.',8)
) as t(marque,modele,annee,categorie,km,energie,boite,etat,img,nouveau,statut,description,ordre)
where not exists (select 1 from public.vehicules);

-- 5) Étapes suivantes (à faire dans le tableau de bord Supabase) :
--    a) Authentication → Users → Add user → créer TON compte admin
--       (email + mot de passe). C'est ce que tu utiliseras pour te connecter.
--    b) Project Settings → API : copier "Project URL" et la clé "anon public"
--       → les coller dans config.js du site.
