-- Manea : comptes, agences et rôles
-- Rôles : admin Manea (plateforme, au-dessus de toutes les agences)
--         patron > conseiller > terrain (porteur, chauffeur, maître de cérémonie), par agence.
-- Chaque agence ne voit que ses propres données. L'admin Manea voit tout et est le seul à gérer les comptes.

create schema if not exists private;

-- Agences clientes
create table public.agences (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (length(trim(nom)) > 0),
  ville text,
  raison_sociale text,
  siren text,
  numero_habilitation text,
  capital text,
  active boolean not null default true,
  cree_le timestamptz not null default now()
);

create type public.role_agence as enum ('patron', 'conseiller', 'terrain');

-- Un profil par compte de connexion
create table public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  agence_id uuid references public.agences (id) on delete restrict,
  nom_complet text not null default '',
  metier text,                       -- ex. « Porteur et chauffeur », affiché seulement
  role public.role_agence not null default 'terrain',
  actif boolean not null default true,
  cree_le timestamptz not null default now()
);
create index profils_agence_idx on public.profils (agence_id);

-- Admins Manea (toi). Table non exposée : modifiable seulement depuis le tableau de bord Supabase.
create table private.admins_plateforme (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Fonctions d'aide, dans un schéma non exposé
create or replace function private.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins_plateforme where user_id = (select auth.uid()));
$$;

create or replace function private.mon_agence() returns uuid
language sql stable security definer set search_path = '' as $$
  select agence_id from public.profils where id = (select auth.uid()) and actif;
$$;

create or replace function private.mon_role() returns public.role_agence
language sql stable security definer set search_path = '' as $$
  select role from public.profils where id = (select auth.uid()) and actif;
$$;

revoke all on function private.est_admin(), private.mon_agence(), private.mon_role() from public;
grant usage on schema private to authenticated;
grant execute on function private.est_admin(), private.mon_agence(), private.mon_role() to authenticated;

-- Droits de base : rien pour les visiteurs non connectés
revoke all on public.agences, public.profils from anon;
grant select, insert, update, delete on public.agences, public.profils to authenticated;

alter table public.agences enable row level security;
alter table public.profils enable row level security;

-- AGENCES
create policy "agence : lecture par ses membres ou l'admin" on public.agences
  for select to authenticated
  using (id = (select private.mon_agence()) or (select private.est_admin()));

create policy "agence : modification par son patron ou l'admin" on public.agences
  for update to authenticated
  using ((id = (select private.mon_agence()) and (select private.mon_role()) = 'patron') or (select private.est_admin()))
  with check ((id = (select private.mon_agence()) and (select private.mon_role()) = 'patron') or (select private.est_admin()));

create policy "agence : création par l'admin" on public.agences
  for insert to authenticated with check ((select private.est_admin()));

create policy "agence : suppression par l'admin" on public.agences
  for delete to authenticated using ((select private.est_admin()));

-- PROFILS
create policy "profil : lecture dans la même agence, soi-même ou l'admin" on public.profils
  for select to authenticated
  using (id = (select auth.uid()) or agence_id = (select private.mon_agence()) or (select private.est_admin()));

create policy "profil : chacun modifie le sien" on public.profils
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profil : l'admin gère tout" on public.profils
  for all to authenticated
  using ((select private.est_admin()))
  with check ((select private.est_admin()));

-- Garde-fou : seul l'admin Manea change le rôle, l'agence ou le statut d'un compte.
-- Les autres ne peuvent modifier que leur propre nom et métier.
create or replace function private.verifier_changement_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select private.est_admin()) or (select auth.uid()) is null then
    return new;  -- admin ou tableau de bord / fonctions serveur
  end if;
  if new.agence_id is distinct from old.agence_id
     or new.role is distinct from old.role
     or new.actif is distinct from old.actif then
    raise exception 'Seul l''administrateur Manea peut changer le rôle, l''agence ou le statut d''un compte';
  end if;
  return new;
end;
$$;

create trigger profils_garde_fou before update on public.profils
  for each row execute function private.verifier_changement_profil();

-- Création automatique du profil quand un compte est créé (invitation).
-- L'agence et le rôle viennent de app_metadata, rempli uniquement côté serveur (jamais par l'utilisateur).
create or replace function private.creer_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (id, agence_id, nom_complet, metier, role)
  values (
    new.id,
    nullif(new.raw_app_meta_data ->> 'agence_id', '')::uuid,
    coalesce(new.raw_app_meta_data ->> 'nom_complet', ''),
    new.raw_app_meta_data ->> 'metier',
    coalesce((new.raw_app_meta_data ->> 'role')::public.role_agence, 'terrain')
  );
  return new;
end;
$$;

create trigger nouveau_compte after insert on auth.users
  for each row execute function private.creer_profil();
