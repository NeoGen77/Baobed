# Baobed

Location de logements à Ouagadougou, à la nuit ou au mois.

Stack : Next.js 15 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Vercel.

## Démarrer en local

1. Crée un projet gratuit sur [supabase.com](https://supabase.com).
2. Dans Supabase > SQL Editor, exécute `supabase/migrations/0001_init.sql`.
3. Copie `.env.example` en `.env.local` et remplis l'URL et la clé `anon` (Project Settings > API).
4. Dans Supabase > Authentication > URL Configuration, ajoute `http://localhost:3000/auth/confirm` aux Redirect URLs.
5. Lance :

```bash
npm install
npm run dev
```

Puis ouvre http://localhost:3000.

## Ce qui existe (sprint 1)

- Accueil avec recherche par quartier et type (nuit / mois)
- Inscription, connexion, confirmation par e-mail, déconnexion
- Page profil (nom, téléphone, badges de vérification), protégée par le middleware
- Schéma complet de la V1 : profils, annonces, photos, équipements, disponibilités, réservations, avis, avec règles RLS et bucket `listing-photos`

## Devenir admin

Dans Supabase > SQL Editor :

```sql
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'ton@email.com');
```

## Déployer

Importe le dépôt sur [vercel.com](https://vercel.com), ajoute les trois variables de `.env.example` (avec `NEXT_PUBLIC_SITE_URL` = l'URL Vercel), et ajoute `<URL Vercel>/auth/confirm` aux Redirect URLs de Supabase.

## Prochains sprints

2. Création d'annonce avec photos + console admin
3. Recherche, résultats, fiche annonce
4. Réservations, demandes de visite, tableau de bord propriétaire
5. Avis, PWA, optimisation 3G
