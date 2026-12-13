-- Damba Auto — rangement des photos (à exécuter une seule fois).
-- Supabase → SQL Editor → New query → coller → Run.
-- Idempotent : peut être relancé sans erreur.

insert into storage.buckets (id, name, public)
values ('vehicules', 'vehicules', true)
on conflict (id) do update set public = true;

drop policy if exists "ph_read" on storage.objects;
create policy "ph_read" on storage.objects for select using (bucket_id = 'vehicules');

-- Écriture réservée aux administrateurs (fonction public.est_admin, cf. schema.sql)
drop policy if exists "ph_insert" on storage.objects;
create policy "ph_insert" on storage.objects for insert to authenticated with check (bucket_id = 'vehicules' and public.est_admin());

drop policy if exists "ph_update" on storage.objects;
create policy "ph_update" on storage.objects for update to authenticated using (bucket_id = 'vehicules' and public.est_admin());

drop policy if exists "ph_delete" on storage.objects;
create policy "ph_delete" on storage.objects for delete to authenticated using (bucket_id = 'vehicules' and public.est_admin());
