# Manea
app b2b PF

## Contenu
- `supabase/migrations/` : comptes, agences, rôles et sécurité (chaque agence ne voit que ses données).
- `supabase/seed_demo.sql` : agence de test Soyaux + 8 comptes démo fictifs (`@demo.manea.test`).
- `supabase/functions/gerer-comptes/` : invitation, désactivation et réactivation des comptes, réservées à l'admin Manea.
- `app/` : écran de connexion, choix du mot de passe, espace admin (agences et comptes). `npm install` puis `npm run dev` (copier `.env.example` en `.env`).
- `supabase/migrations/20261208130000_dossiers.sql` : dossiers, étapes (vraies dates), notes, journal d'activité automatique. Le terrain ne voit que ses étapes et ne peut que les cocher.
- `supabase/seed_dossiers_demo.sql` : 6 dossiers d'exemple pour l'agence de test (dates calculées une fois au lancement du script).
