-- Manea : dossiers d'exemple pour l'agence de test Soyaux (défunts fictifs, repris de l'ancienne démo).
-- Les dates sont calculées UNE fois, au moment où le script est lancé, puis stockées pour de bon.
-- Ne fait rien si l'agence de test a déjà des dossiers.

do $$
declare
  ag uuid;
  dir uuid; sec uuid; tha uuid; mc uuid; p1 uuid; p2 uuid; p3 uuid;
  d uuid;
  j date := current_date;
begin
  select id into ag from public.agences where nom = 'Pompes funèbres de Soyaux (test)';
  if ag is null or exists (select 1 from public.dossiers where agence_id = ag) then return; end if;

  select id into dir from public.profils where email = 'dirigeant@demo.manea.test';
  select id into sec from public.profils where email = 'secretaire@demo.manea.test';
  select id into tha from public.profils where email = 'thanato@demo.manea.test';
  select id into mc  from public.profils where email = 'ceremonie@demo.manea.test';
  select id into p1  from public.profils where email = 'porteur1@demo.manea.test';
  select id into p2  from public.profils where email = 'porteur2@demo.manea.test';
  select id into p3  from public.profils where email = 'porteur3@demo.manea.test';

  -- 1. Delmas, inhumation
  insert into public.dossiers (agence_id, defunt, type_obseques, date_deces, suivi_par, famille_nom, famille_lien, famille_tel)
  values (ag, 'M. Henri Delmas', 'Inhumation', j - 2, sec, 'Anne Delmas', 'Fille', '06 11 22 33 44') returning id into d;
  insert into public.etapes (dossier_id, agence_id, intitule, categorie, jour, heure, duree_min, lieu, equipe, fait) values
    (d, ag, 'Transfert vers la chambre funéraire', 'Transfert', j - 1, '16:00', 60, null, array[p1], true),
    (d, ag, 'Déclaration de décès en mairie', 'Mairie', j - 1, null, 60, 'Mairie de Soyaux', array[sec], true),
    (d, ag, 'Soins de conservation', 'Soins', j - 1, '18:00', 90, null, array[tha], true),
    (d, ag, 'Mise en bière et fermeture du cercueil', 'Mise en bière', j, '14:30', 45, null, array[p2, p1], false),
    (d, ag, 'Cérémonie à l''église', 'Cérémonie', j + 1, '10:30', 60, 'Église de Ruelle-sur-Touvre', array[mc, p2, p1], false),
    (d, ag, 'Inhumation au cimetière', 'Inhumation', j + 1, '11:45', 45, 'Cimetière de Ruelle-sur-Touvre', array[mc, p2, p1], false);
  insert into public.notes_dossier (dossier_id, agence_id, texte, auteur)
  values (d, ag, 'La famille souhaite des lys blancs et la chanson « Hallelujah » à la sortie.', sec);

  -- 2. Faure, crémation
  insert into public.dossiers (agence_id, defunt, type_obseques, date_deces, suivi_par, famille_nom, famille_lien, famille_tel)
  values (ag, 'Mme Odette Faure', 'Crémation', j - 1, sec, 'Michel Faure', 'Fils', '06 22 33 44 55') returning id into d;
  insert into public.etapes (dossier_id, agence_id, intitule, categorie, jour, heure, duree_min, lieu, equipe, fait) values
    (d, ag, 'Transfert vers la chambre funéraire', 'Transfert', j, '08:30', 60, null, array[p1], true),
    (d, ag, 'Rendez-vous famille et choix des prestations', 'RDV famille', j, '11:00', 60, null, array[sec], false),
    (d, ag, 'Démarches mairie et crématorium', 'Démarches', j, null, 60, null, array[sec], false),
    (d, ag, 'Mise en bière', 'Mise en bière', j + 2, '09:00', 45, null, array[p2, p1], false),
    (d, ag, 'Cérémonie au crématorium', 'Cérémonie', j + 2, '14:00', 60, 'Crématorium', array[mc, p2], false),
    (d, ag, 'Remise de l''urne à la famille', 'Remise urne', j + 4, null, 30, null, array[sec], false);

  -- 3. Leroy, inhumation
  insert into public.dossiers (agence_id, defunt, type_obseques, date_deces, suivi_par)
  values (ag, 'M. Robert Leroy', 'Inhumation', j, dir) returning id into d;
  insert into public.etapes (dossier_id, agence_id, intitule, categorie, jour, heure, duree_min, lieu, equipe, fait) values
    (d, ag, 'Transfert vers la chambre funéraire', 'Transfert', j, '17:30', 60, null, array[p1, p2], false),
    (d, ag, 'Rendez-vous avec la famille', 'RDV famille', j + 1, '15:00', 60, null, array[dir, sec], false),
    (d, ag, 'Déclaration de décès en mairie', 'Mairie', j + 1, null, 60, null, array[sec], false),
    (d, ag, 'Ouverture du caveau familial', 'Marbrerie', j + 1, '11:30', 45, 'Cimetière de La Couronne', array[p3], false),
    (d, ag, 'Mise en bière', 'Mise en bière', j + 3, '09:30', 45, null, array[p2, p1], false),
    (d, ag, 'Cérémonie civile', 'Cérémonie', j + 3, '11:00', 45, 'Salle municipale de La Couronne', array[mc], false),
    (d, ag, 'Inhumation', 'Inhumation', j + 3, '12:00', 45, 'Cimetière de La Couronne', array[mc, p2, p1], false);

  -- 4. Blanchard, crémation
  insert into public.dossiers (agence_id, defunt, type_obseques, date_deces, suivi_par)
  values (ag, 'Mme Simone Blanchard', 'Crémation', j - 1, sec) returning id into d;
  insert into public.etapes (dossier_id, agence_id, intitule, categorie, jour, heure, duree_min, lieu, equipe, fait) values
    (d, ag, 'Transfert vers la chambre funéraire', 'Transfert', j, '10:00', 60, null, array[p2], true),
    (d, ag, 'Rendez-vous avec la famille', 'RDV famille', j, '14:00', 60, null, array[sec], false),
    (d, ag, 'Cérémonie religieuse à l''église', 'Cérémonie', j + 4, '09:30', 60, 'Église de Champniers', array[mc, p1], false),
    (d, ag, 'Crémation', 'Crémation', j + 4, '11:30', 60, 'Crématorium', array[p1], false);

  -- 5 et 6. Premiers rendez-vous à venir
  insert into public.dossiers (agence_id, defunt, suivi_par, famille_nom, famille_lien, famille_tel)
  values (ag, 'M. Jean Garnier', sec, 'Claire Garnier', 'Fille', '06 12 34 56 78') returning id into d;
  insert into public.etapes (dossier_id, agence_id, intitule, categorie, jour, heure, duree_min, equipe)
  values (d, ag, 'Premier rendez-vous en agence (R1)', 'R1 agence', j + 1, '09:30', 60, array[sec]);

  insert into public.dossiers (agence_id, defunt, suivi_par, famille_nom, famille_lien, famille_tel)
  values (ag, 'Mme Lucienne Morel', dir, 'Paul Morel', 'Fils', '06 98 76 54 32') returning id into d;
  insert into public.etapes (dossier_id, agence_id, intitule, categorie, jour, heure, duree_min, equipe)
  values (d, ag, 'Premier rendez-vous en agence (R1)', 'R1 agence', j + 1, '14:00', 60, array[dir]);
end $$;
