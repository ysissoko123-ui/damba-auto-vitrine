-- ============================================================
-- Damba Auto SARL — séparation véhicules / pièces (segments)
-- À coller dans : Supabase → SQL Editor → New query → Run
-- Idempotent : peut être relancé sans casse.
--
-- Un seul compte administrateur partagé. C'est l'INTERFACE du
-- back-office qui sépare deux segments : Véhicules et Pièces.
-- Cette migration ajoute les colonnes nécessaires (secteur, référence,
-- compatibilité) et remet l'accès admin simple (tout admin peut tout faire).
-- ============================================================

-- 1) Colonnes secteur + champs propres aux pièces ----------------
alter table public.vehicules add column if not exists secteur text not null default 'vehicule';
alter table public.vehicules drop constraint if exists vehicules_secteur_chk;
alter table public.vehicules add constraint vehicules_secteur_chk
  check (secteur in ('vehicule','piece'));
alter table public.vehicules add column if not exists reference text;
alter table public.vehicules add column if not exists compatibilite text;

-- 2) Les articles déjà enregistrés comme « pièces » passent en secteur = piece
update public.vehicules set secteur = 'piece'
 where secteur = 'vehicule'
   and categorie ~* 'pi[eè]ce|filtre|batterie|pneu|plaquette|frein|amortisseur|alternateur|d[eé]marreur|radiateur|phare|pare-chocs|r[eé]troviseur|courroie|bougie|essuie';

-- 3) Accès admin simple : tout administrateur peut tout faire ----
--    (au cas où une version « rôles » aurait été appliquée, on la neutralise)
drop policy if exists "vehicules_ecriture_admin" on public.vehicules;
create policy "vehicules_ecriture_admin"
  on public.vehicules for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

drop function if exists public.role_admin();
alter table public.admins drop column if exists role;

-- Vérification (facultatif) : décommente la ligne ci-dessous et relance.
-- select secteur, count(*) from public.vehicules group by secteur;
