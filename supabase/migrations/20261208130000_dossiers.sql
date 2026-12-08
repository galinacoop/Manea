-- Manea : dossiers, étapes, notes et journal d'activité
-- Vraies dates (date + heure), plus rien de stocké sur l'appareil.
-- Bureau (patron, conseiller) : voit et gère tous les dossiers de son agence.
-- Terrain (porteurs, maître de cérémonie, thanato) : voit seulement les étapes où il est prévu
-- et les dossiers concernés ; il peut seulement cocher ses étapes. Aucun prix ici.

create or replace function private.est_bureau() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.mon_role()) in ('patron', 'conseiller'), false);
$$;
revoke all on function private.est_bureau() from public;
grant execute on function private.est_bureau() to authenticated;

-- DOSSIERS
create table public.dossiers (
  id uuid primary key default gen_random_uuid(),
  agence_id uuid not null default private.mon_agence() references public.agences (id) on delete cascade,
  defunt text not null check (length(trim(defunt)) > 0),
  type_obseques text not null default 'À définir' check (type_obseques in ('À définir', 'Inhumation', 'Crémation')),
  date_deces date,
  suivi_par uuid references public.profils (id) on delete set null,
  famille_nom text,
  famille_lien text,
  famille_tel text,
  termine boolean not null default false,
  cree_par uuid default auth.uid() references public.profils (id) on delete set null,
  cree_le timestamptz not null default now()
);
create index dossiers_agence_idx on public.dossiers (agence_id);
create index dossiers_suivi_idx on public.dossiers (suivi_par);
create index dossiers_cree_par_idx on public.dossiers (cree_par);

-- ÉTAPES d'un dossier (transfert, mairie, cérémonie…)
create table public.etapes (
  id uuid primary key default gen_random_uuid(),
  dossier_id uuid not null references public.dossiers (id) on delete cascade,
  agence_id uuid not null default private.mon_agence() references public.agences (id) on delete cascade,
  intitule text not null check (length(trim(intitule)) > 0),
  categorie text not null default 'Autre',
  jour date,                          -- vide : à planifier
  heure time,                         -- vide : dans la journée
  duree_min int not null default 60 check (duree_min between 5 and 1440),
  lieu text,
  equipe uuid[] not null default '{}', -- comptes prévus sur l'étape
  fait boolean not null default false,
  fait_le timestamptz,
  fait_par uuid references public.profils (id) on delete set null,
  cree_le timestamptz not null default now()
);
create index etapes_dossier_idx on public.etapes (dossier_id);
create index etapes_agence_jour_idx on public.etapes (agence_id, jour);
create index etapes_equipe_idx on public.etapes using gin (equipe);
create index etapes_fait_par_idx on public.etapes (fait_par);

-- NOTES d'un dossier (souhaits de la famille…)
create table public.notes_dossier (
  id uuid primary key default gen_random_uuid(),
  dossier_id uuid not null references public.dossiers (id) on delete cascade,
  agence_id uuid not null default private.mon_agence() references public.agences (id) on delete cascade,
  texte text not null check (length(trim(texte)) > 0),
  auteur uuid default auth.uid() references public.profils (id) on delete set null,
  cree_le timestamptz not null default now()
);
create index notes_dossier_idx on public.notes_dossier (dossier_id);
create index notes_auteur_idx on public.notes_dossier (auteur);

-- JOURNAL d'activité : rempli seulement par la base (triggers), jamais à la main
create table public.journal (
  id bigint generated always as identity primary key,
  agence_id uuid not null references public.agences (id) on delete cascade,
  auteur uuid references public.profils (id) on delete set null,
  dossier_id uuid references public.dossiers (id) on delete set null,
  texte text not null,
  cree_le timestamptz not null default now()
);
create index journal_agence_idx on public.journal (agence_id, cree_le desc);
create index journal_auteur_idx on public.journal (auteur);
create index journal_dossier_idx on public.journal (dossier_id);

revoke all on public.dossiers, public.etapes, public.notes_dossier, public.journal from anon;
grant select, insert, update, delete on public.dossiers, public.etapes, public.notes_dossier to authenticated;
grant select on public.journal to authenticated;

alter table public.dossiers enable row level security;
alter table public.etapes enable row level security;
alter table public.notes_dossier enable row level security;
alter table public.journal enable row level security;

-- Le terrain voit-il ce dossier ? (prévu sur au moins une étape)
create or replace function private.prevu_sur_dossier(d uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.etapes e where e.dossier_id = d and (select auth.uid()) = any (e.equipe));
$$;
revoke all on function private.prevu_sur_dossier(uuid) from public;
grant execute on function private.prevu_sur_dossier(uuid) to authenticated;

-- Politiques DOSSIERS
create policy "dossier : lecture" on public.dossiers for select to authenticated
  using (agence_id = (select private.mon_agence())
         and ((select private.est_bureau()) or private.prevu_sur_dossier(id)));
create policy "dossier : création par le bureau" on public.dossiers for insert to authenticated
  with check (agence_id = (select private.mon_agence()) and (select private.est_bureau()));
create policy "dossier : modification par le bureau" on public.dossiers for update to authenticated
  using (agence_id = (select private.mon_agence()) and (select private.est_bureau()))
  with check (agence_id = (select private.mon_agence()) and (select private.est_bureau()));
create policy "dossier : suppression par le patron" on public.dossiers for delete to authenticated
  using (agence_id = (select private.mon_agence()) and (select private.mon_role()) = 'patron');

-- Politiques ÉTAPES
create policy "étape : lecture" on public.etapes for select to authenticated
  using (agence_id = (select private.mon_agence())
         and ((select private.est_bureau()) or (select auth.uid()) = any (equipe)));
create policy "étape : création par le bureau" on public.etapes for insert to authenticated
  with check (agence_id = (select private.mon_agence()) and (select private.est_bureau()));
create policy "étape : modification" on public.etapes for update to authenticated
  using (agence_id = (select private.mon_agence())
         and ((select private.est_bureau()) or (select auth.uid()) = any (equipe)))
  with check (agence_id = (select private.mon_agence()));
create policy "étape : suppression par le bureau" on public.etapes for delete to authenticated
  using (agence_id = (select private.mon_agence()) and (select private.est_bureau()));

-- Politiques NOTES : tous ceux qui voient le dossier lisent et ajoutent ; on supprime seulement les siennes (ou le bureau)
create policy "note : lecture" on public.notes_dossier for select to authenticated
  using (agence_id = (select private.mon_agence())
         and ((select private.est_bureau()) or private.prevu_sur_dossier(dossier_id)));
create policy "note : ajout" on public.notes_dossier for insert to authenticated
  with check (agence_id = (select private.mon_agence()) and auteur = (select auth.uid())
              and ((select private.est_bureau()) or private.prevu_sur_dossier(dossier_id)));
create policy "note : suppression" on public.notes_dossier for delete to authenticated
  using (agence_id = (select private.mon_agence()) and (auteur = (select auth.uid()) or (select private.est_bureau())));

-- Politique JOURNAL : lecture par le bureau de l'agence
create policy "journal : lecture par le bureau" on public.journal for select to authenticated
  using (agence_id = (select private.mon_agence()) and (select private.est_bureau()));

-- Garde-fous sur les étapes :
-- l'agence d'une étape est celle de son dossier ; le terrain ne peut que cocher / décocher.
create or replace function private.verifier_etape() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ag uuid;
begin
  select agence_id into ag from public.dossiers where id = new.dossier_id;
  if ag is null or ag <> new.agence_id then
    raise exception 'Étape et dossier d''agences différentes';
  end if;
  if tg_op = 'UPDATE' then
    if new.dossier_id <> old.dossier_id then raise exception 'Une étape ne change pas de dossier'; end if;
    if (select auth.uid()) is not null and not (select private.est_bureau())
       and (new.intitule, new.categorie, new.jour, new.heure, new.duree_min, new.lieu, new.equipe)
           is distinct from (old.intitule, old.categorie, old.jour, old.heure, old.duree_min, old.lieu, old.equipe) then
      raise exception 'Seul le bureau peut modifier une étape : tu peux seulement la cocher';
    end if;
    if new.fait and not old.fait then new.fait_le := now(); new.fait_par := (select auth.uid());
    elsif not new.fait then new.fait_le := null; new.fait_par := null;
    end if;
  elsif new.fait then
    new.fait_le := now(); new.fait_par := (select auth.uid());
  end if;
  return new;
end;
$$;
create trigger etapes_garde_fou before insert or update on public.etapes
  for each row execute function private.verifier_etape();

create or replace function private.verifier_note() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.dossiers where id = new.dossier_id and agence_id = new.agence_id) then
    raise exception 'Note et dossier d''agences différentes';
  end if;
  return new;
end;
$$;
create trigger notes_garde_fou before insert on public.notes_dossier
  for each row execute function private.verifier_note();

-- Nom court du défunt pour le journal : « M. Henri Delmas » -> « Delmas »
create or replace function private.nom_court(n text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(regexp_replace(trim(n), '^.*\s', ''), ''), n);
$$;

-- Journal automatique
create or replace function private.journaliser() returns trigger
language plpgsql security definer set search_path = '' as $$
declare nom text;
begin
  if (select auth.uid()) is null then return null; end if;  -- scripts et tableau de bord : pas de journal
  if tg_table_name = 'dossiers' then
    if tg_op = 'INSERT' then
      insert into public.journal (agence_id, auteur, dossier_id, texte)
      values (new.agence_id, auth.uid(), new.id, 'a créé le dossier ' || private.nom_court(new.defunt));
    elsif tg_op = 'DELETE' then
      insert into public.journal (agence_id, auteur, texte)
      values (old.agence_id, auth.uid(), 'a supprimé le dossier ' || private.nom_court(old.defunt));
    end if;
  elsif tg_table_name = 'etapes' then
    select private.nom_court(defunt) into nom from public.dossiers where id = new.dossier_id;
    if tg_op = 'UPDATE' and new.fait is distinct from old.fait then
      insert into public.journal (agence_id, auteur, dossier_id, texte)
      values (new.agence_id, auth.uid(), new.dossier_id,
        case when new.fait then 'a coché « ' else 'a décoché « ' end || new.intitule || ' » (' || nom || ')');
    end if;
  elsif tg_table_name = 'notes_dossier' then
    select private.nom_court(defunt) into nom from public.dossiers where id = new.dossier_id;
    insert into public.journal (agence_id, auteur, dossier_id, texte)
    values (new.agence_id, auth.uid(), new.dossier_id, 'a ajouté une note dans le dossier ' || nom);
  end if;
  return null;
end;
$$;
create trigger dossiers_journal after insert or delete on public.dossiers
  for each row execute function private.journaliser();
create trigger etapes_journal after update on public.etapes
  for each row execute function private.journaliser();
create trigger notes_journal after insert on public.notes_dossier
  for each row execute function private.journaliser();
