-- ============================================================
-- Damba Auto SARL — PLATEFORME : espace client (Supabase)
-- À coller dans : Supabase → SQL Editor → New query → Run
-- Idempotent. S'appuie sur les tables existantes (vehicules, admins, est_admin()).
-- Réutilise le MÊME projet Supabase que le site vitrine.
-- ============================================================

-- 0) S'assurer que le helper admin existe (déjà créé par schema.sql)
--    (rien à faire si déjà présent)

-- 1) AFFECTATIONS : quels véhicules appartiennent à quel client --------
create table if not exists public.affectations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vehicule_id uuid references public.vehicules(id) on delete set null,
  date_affectation date not null default current_date
);
create index if not exists affectations_user_idx on public.affectations(user_id);

alter table public.affectations enable row level security;

drop policy if exists "affectations_client_read" on public.affectations;
create policy "affectations_client_read" on public.affectations
  for select to authenticated
  using (user_id = auth.uid() or public.est_admin());

drop policy if exists "affectations_admin_write" on public.affectations;
create policy "affectations_admin_write" on public.affectations
  for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- 2) DOCUMENTS : carte grise, douane, facture… ------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vehicule_id uuid references public.vehicules(id) on delete set null,
  type text not null,
  url text,
  statut text not null default 'disponible'   -- en_preparation | disponible | en_attente
);
create index if not exists documents_user_idx on public.documents(user_id);

alter table public.documents enable row level security;

drop policy if exists "documents_client_read" on public.documents;
create policy "documents_client_read" on public.documents
  for select to authenticated
  using (user_id = auth.uid() or public.est_admin());

drop policy if exists "documents_admin_write" on public.documents;
create policy "documents_admin_write" on public.documents
  for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- 3) DEMANDES de devis -------------------------------------------------
create table if not exists public.demandes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ref text not null default ('DE-' || to_char(now(),'YYYY') || '-' || lpad((floor(random()*100000))::text, 5, '0')),
  categorie text,
  besoin text,
  statut text not null default 'recue'   -- recue | en_sourcing | devis_envoye | validee | livree
);
create index if not exists demandes_user_idx on public.demandes(user_id);

alter table public.demandes enable row level security;

drop policy if exists "demandes_client_read" on public.demandes;
create policy "demandes_client_read" on public.demandes
  for select to authenticated
  using (user_id = auth.uid() or public.est_admin());

drop policy if exists "demandes_client_insert" on public.demandes;
create policy "demandes_client_insert" on public.demandes
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "demandes_admin_update" on public.demandes;
create policy "demandes_admin_update" on public.demandes
  for update to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- 4) NOTIFICATIONS -----------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  message text not null,
  lu boolean not null default false
);
alter table public.notifications enable row level security;

drop policy if exists "notifications_client_read" on public.notifications;
create policy "notifications_client_read" on public.notifications
  for select to authenticated
  using (user_id = auth.uid() or public.est_admin());

drop policy if exists "notifications_client_update" on public.notifications;
create policy "notifications_client_update" on public.notifications
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 5) Le client doit pouvoir lire les VÉHICULES qui lui sont affectés.
--    La lecture publique existante (true) couvre déjà vehicules en SELECT.
--    Ici, on ne change rien : la lecture publique reste, sans prix de toute façon.

-- 6) CLIENTS : registre léger -----------------------------------------
-- L'admin crée l'entrée APRÈS avoir créé le compte dans Authentication → Users.
-- (On ne peut pas lister les comptes Auth sans la clé service_role.)
create table if not exists public.clients (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  nom text,
  email text,
  type text not null default 'particulier'   -- particulier | pro
);
alter table public.clients enable row level security;

drop policy if exists "clients_self_read" on public.clients;
create policy "clients_self_read" on public.clients
  for select to authenticated
  using (user_id = auth.uid() or public.est_admin());

drop policy if exists "clients_admin_write" on public.clients;
create policy "clients_admin_write" on public.clients
  for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

-- ============================================================
-- APRÈS EXÉCUTION :
--  a) Créer le compte client : Authentication → Users → Add user (email + mdp).
--  b) Récupérer son user_id, puis l'affecter à un véhicule, ex. :
--       insert into public.affectations(user_id, vehicule_id)
--       values ('<USER_ID>', '<VEHICULE_ID>');
--  c) Facultatif : insérer un document de démonstration pour ce client.
-- ============================================================
