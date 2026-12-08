# Manea
app b2b PF

## Contenu
- `supabase/migrations/` : comptes, agences, rôles et sécurité (chaque agence ne voit que ses données).
- `supabase/seed_demo.sql` : agence de test Soyaux + 8 comptes démo fictifs (`@demo.manea.test`).
- `supabase/functions/gerer-comptes/` : invitation, désactivation et réactivation des comptes, réservées à l'admin Manea.
- `app/` : écran de connexion, choix du mot de passe, espace admin (agences et comptes). `npm install` puis `npm run dev` (copier `.env.example` en `.env`).
