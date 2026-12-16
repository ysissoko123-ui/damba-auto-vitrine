-- ============================================================
-- Damba Auto SARL — rôles du back-office (central / vehicules / pieces)
-- À coller dans : Supabase → SQL Editor → New query → Run
-- Idempotent : peut être relancé sans casse.
--
-- Principe :
--   * central   -> accès total (véhicules + pièces)
--   * vehicules -> ne voit et ne modifie QUE les véhicules
--   * pieces    -> ne voit et ne modifie QUE les pièces détachées
-- La limite est appliquée CÔTÉ SERVEUR (RLS), pas seulement dans l'écran.
-- ============================================================

-- 1) Rôle de chaque administrateur ------------------------------
alter table public.admins add column if not exists role text not null default 'vehicules';
alter table public.admins drop constraint if exists admins_role_chk;
alter table public.admins add constraint admins_role_chk
  check (role in ('central','vehicules','pieces'));

-- 2) Secteur + champs propres aux pièces ------------------------
alter table public.vehicules add column if not exists secteur text not null default 'vehicule';
alter table public.vehicules drop constraint if exists vehicules_secteur_chk;
alter table public.vehicules add constraint vehicules_secteur_chk
  check (secteur in ('vehicule','piece'));
alter table public.vehicules add column if not exists reference text;
alter table public.vehicules add column if not exists compatibilite text;

-- Les articles déjà enregistrés comme « pièces » passent en secteur = piece
update public.vehicules set secteur = 'piece'
 where secteur = 'vehicule'
   and categorie ~* 'pi[eè]ce|filtre|batterie|pneu|plaquette|frein|amortisseur|alternateur|d[eé]marreur|radiateur|phare|pare-chocs|r[eé]troviseur|courroie|bougie|essuie';

-- 3) Fonction : rôle de l'utilisateur connecté ------------------
create or replace function public.role_admin()
returns text language sql stable security definer set search_path = public
as $fn$ select role from public.admins where user_id = auth.uid() $fn$;
revoke all on function public.role_admin() from public;
grant execute on function public.role_admin() to authenticated;

-- (compatibilité) est_admin = vrai pour tout administrateur
create or replace function public.est_admin()
returns boolean language sql stable security definer set search_path = public
as $fn$ select exists (select 1 from public.admins where user_id = auth.uid()) $fn$;
revoke all on function public.est_admin() from public;
grant execute on function public.est_admin() to authenticated;

-- 4) RLS : chaque rôle limité à son secteur ---------------------
drop policy if exists "vehicules_ecriture_admin" on public.vehicules;
create policy "vehicules_ecriture_admin"
  on public.vehicules for all to authenticated
  using (
    public.role_admin() = 'central'
    or (public.role_admin() = 'vehicules' and secteur = 'vehicule')
    or (public.role_admin() = 'pieces'    and secteur = 'piece')
  )
  with check (
    public.role_admin() = 'central'
    or (public.role_admin() = 'vehicules' and secteur = 'vehicule')
    or (public.role_admin() = 'pieces'    and secteur = 'piece')
  );

-- 5) Garantir que les 3 comptes sont bien administrateurs -------
insert into public.admins(user_id, role)
select id, 'vehicules' from auth.users
 where email in ('dambaauto2003@gmail.com','ysissoko123@gmail.com','amadou.sissoko_9403@gmail.com')
on conflict (user_id) do nothing;

-- 6) Attribuer les rôles  >>> ADAPTER LES EMAILS SI BESOIN <<< --
update public.admins set role = 'central'
 where user_id in (select id from auth.users where email = 'ysissoko123@gmail.com');
update public.admins set role = 'vehicules'
 where user_id in (select id from auth.users where email = 'dambaauto2003@gmail.com');
update public.admins set role = 'pieces'
 where user_id in (select id from auth.users where email = 'amadou.sissoko_9403@gmail.com');

-- Vérification (facultatif) : décommente la ligne ci-dessous et relance.
-- select a.role, u.email from public.admins a join auth.users u on u.id = a.user_id order by a.role;
