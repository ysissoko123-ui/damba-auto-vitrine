-- ============================================================
-- Damba Auto SARL — PANNEAU PUBLICITAIRE + RÉSERVATIONS
-- À coller dans : Supabase → SQL Editor → New query → Run
-- Idempotent (peut être relancé sans erreur).
-- S'appuie sur public.est_admin() (créé par schema.sql).
-- ============================================================

-- 1) BANNIÈRES : contenus du panneau publicitaire défilant de l'accueil.
create table if not exists public.bannieres (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  tag         text,                       -- petite étiquette (« Import sur commande »)
  titre       text,                       -- titre court
  texte       text,                       -- une phrase maximum
  image_url   text,                       -- URL Supabase Storage ou chemin local img/…
  lien        text,                       -- lien du bouton (interne, mailto:, https://)
  ordre       integer not null default 0,
  actif       boolean not null default true,
  date_debut  date,
  date_fin    date
);
create index if not exists bannieres_ordre_idx on public.bannieres(actif, ordre);

alter table public.bannieres enable row level security;

-- Lecture PUBLIQUE (site vitrine) : uniquement les bannières actives.
drop policy if exists "bannieres_public_read" on public.bannieres;
create policy "bannieres_public_read" on public.bannieres
  for select to anon, authenticated
  using (actif = true or public.est_admin());

-- Écriture réservée aux administrateurs.
drop policy if exists "bannieres_admin_write" on public.bannieres;
create policy "bannieres_admin_write" on public.bannieres
  for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- 2) RÉSERVATIONS : demandes de réservation de service par le client.
create table if not exists public.reservations (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vehicule_id   uuid references public.vehicules(id) on delete set null,
  service       text not null,             -- Entretien, Pièces, Import, Porte-véhicule…
  date_souhaite date,
  message       text,
  statut        text not null default 'recue'   -- recue | confirmee | planifiee | terminee | annulee
);
create index if not exists reservations_user_idx on public.reservations(user_id);

alter table public.reservations enable row level security;

drop policy if exists "reservations_client_read" on public.reservations;
create policy "reservations_client_read" on public.reservations
  for select to authenticated
  using (user_id = auth.uid() or public.est_admin());

drop policy if exists "reservations_client_insert" on public.reservations;
create policy "reservations_client_insert" on public.reservations
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "reservations_client_cancel" on public.reservations;
create policy "reservations_client_cancel" on public.reservations
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "reservations_admin_all" on public.reservations;
create policy "reservations_admin_all" on public.reservations
  for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- ============================================================
-- APRÈS EXÉCUTION
--  a) Site : https://dambaauto.com — le panneau défilant lit cette table.
--  b) Back-office : https://dambaauto.com/admin-plateforme.html
--     → onglet « Bannières » pour ajouter/ordonner/activer les annonces
--     → onglet « Réservations » pour suivre les demandes clients.
--  c) Sans cette migration, le site garde les bannières de secours
--     (config.js) et l'espace client affiche un message d'activation.
-- ============================================================
