-- Manea : agence de test Soyaux + 8 comptes démo fictifs (aucun e-mail n'est envoyé).
-- Mot de passe commun des comptes démo : voir la variable mdp ci-dessous.
-- Peut être relancé sans risque : ce qui existe déjà n'est pas recréé.

do $$
declare
  mdp constant text := 'Soyaux-Demo-2026';
  ag uuid;
  c record;
  uid uuid;
begin
  select id into ag from public.agences where nom = 'Pompes funèbres de Soyaux (test)';
  if ag is null then
    insert into public.agences (nom, ville) values ('Pompes funèbres de Soyaux (test)', 'Soyaux') returning id into ag;
  end if;

  for c in select * from (values
    ('dirigeant@demo.manea.test',      'Dirigeant Démo',          'Dirigeant',              'patron'),
    ('secretaire@demo.manea.test',     'Secrétaire Démo',         'Secrétaire',             'conseiller'),
    ('thanato@demo.manea.test',        'Thanatopracteur Démo',    'Thanatopracteur',        'terrain'),
    ('ceremonie@demo.manea.test',      'Maître de cérémonie Démo','Maître de cérémonie',    'terrain'),
    ('porteur1@demo.manea.test',       'Porteur Démo 1',          'Porteur et chauffeur',   'terrain'),
    ('porteur2@demo.manea.test',       'Porteur Démo 2',          'Porteur et chauffeur',   'terrain'),
    ('porteur3@demo.manea.test',       'Porteur Démo 3',          'Porteur',                'terrain'),
    ('porteur4@demo.manea.test',       'Porteur Démo 4',          'Porteur',                'terrain')
  ) as t(email, nom, metier, role)
  loop
    continue when exists (select 1 from auth.users where email = c.email);
    uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', c.email,
      extensions.crypt(mdp, extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
        'agence_id', ag, 'role', c.role, 'nom_complet', c.nom, 'metier', c.metier, 'demo', true),
      '{}'::jsonb, now(), now(), '', '', '', ''
    );
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', c.email, 'email_verified', true),
      'email', now(), now(), now());
    -- le profil est créé automatiquement (agence, rôle, nom, métier, e-mail)
  end loop;
end $$;
