-- Manea : ce dont l'écran de connexion et l'espace admin ont besoin

-- E-mail recopié dans le profil, pour que l'admin voie qui est qui
alter table public.profils add column if not exists email text;
update public.profils p set email = u.email from auth.users u where u.id = p.id and p.email is null;

create or replace function private.creer_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (id, agence_id, nom_complet, metier, role, email)
  values (
    new.id,
    nullif(new.raw_app_meta_data ->> 'agence_id', '')::uuid,
    coalesce(new.raw_app_meta_data ->> 'nom_complet', ''),
    new.raw_app_meta_data ->> 'metier',
    coalesce((new.raw_app_meta_data ->> 'role')::public.role_agence, 'terrain'),
    new.email
  );
  return new;
end;
$$;

-- Garde-fou : l'e-mail ne se change pas depuis l'appli (sauf admin)
create or replace function private.verifier_changement_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select private.est_admin()) or (select auth.uid()) is null then
    return new;
  end if;
  if new.agence_id is distinct from old.agence_id
     or new.role is distinct from old.role
     or new.actif is distinct from old.actif
     or new.email is distinct from old.email then
    raise exception 'Seul l''administrateur Manea peut changer le rôle, l''agence, l''e-mail ou le statut d''un compte';
  end if;
  return new;
end;
$$;

-- L'appli demande « suis-je admin Manea ? » (réponse vraie ou fausse, rien d'autre)
create or replace function public.suis_je_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.est_admin();
$$;
revoke all on function public.suis_je_admin() from public, anon;
grant execute on function public.suis_je_admin() to authenticated;
