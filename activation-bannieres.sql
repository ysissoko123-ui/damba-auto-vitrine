-- ============================================================
-- Damba Auto SARL — PANNEAU PUBLICITAIRE DÉFILANT (accueil)
-- À coller dans : Supabase → SQL Editor → New query → Run
-- Idempotent (peut être relancé sans erreur).
-- S'appuie sur public.est_admin() (créé par schema.sql).
--
-- Contenu = les annonces qui défilent en haut du site.
-- Le back-office d'édition est : https://dambaauto.com/bannieres
--
-- NOTE : les tables de l'espace client (comptes, affectations,
-- documents, demandes, réservations) sont prévues pour la v2 ;
-- elles ne sont pas incluses ici.
-- ============================================================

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

-- ============================================================
-- APRÈS EXÉCUTION
--  a) Site : https://dambaauto.com — le panneau défilant lit cette table.
--  b) Back-office : https://dambaauto.com/bannieres pour ajouter,
--     ordonner, masquer ou supprimer les annonces.
--  c) Sans cette migration, le site garde les annonces de secours
--     définies dans config.js (window.DAMBA_BANNIERES).
-- ============================================================
