# Baobed

Location de logements à Ouagadougou, à la nuit ou au mois.

Stack : Next.js 15 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Vercel.

## Démarrer en local

1. Crée un projet gratuit sur [supabase.com](https://supabase.com).
2. Dans Supabase > SQL Editor, exécute dans l'ordre chaque fichier de `supabase/migrations/` (`0001_init.sql`, `0002_sprint2.sql`, `0003_private_phone.sql`, `0004_bookings.sql`…). Ne rejoue jamais un fichier déjà exécuté.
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

## Sprint 2

- « Publier mon logement » (`/annonces/nouvelle`) : infos, photos (compressées dans le navigateur avant l'envoi), prix à la nuit / au mois / les deux, caution, équipements, numéro Mobile Money
- « Mes annonces » (`/mes-annonces`) : statut, masquer / republier, supprimer
- Console admin (`/admin`) : valider ou refuser les annonces en attente
- Le numéro Mobile Money est dans une table privée, visible seulement par le propriétaire, l'admin et un voyageur dont la demande est acceptée
- Seul un admin peut approuver une annonce ; le propriétaire peut ensuite la masquer ou la republier

## Sprint 3

- Recherche (`/recherche`) : quartier, nuit / mois, prix max, chambres min., tri par date ou prix
- Fiche annonce (`/annonces/[id]`) : galerie, prix, équipements, conditions, propriétaire, avis publiés
- Accueil : 6 derniers logements publiés
- Le téléphone des profils n'est plus lisible publiquement (migration 0003)

## Sprint 4

- Réservation depuis la fiche : à la nuit (dates, personnes, message) ou au mois (date d'entrée, durée, créneaux de visite), avec total calculé et alerte si les dates sont prises
- « Mes réservations » (`/reservations`) : statut, instructions de paiement Mobile Money une fois acceptée, lien WhatsApp vers le propriétaire, annulation
- « Demandes reçues » (`/demandes`) : accepter, refuser, planifier une visite, confirmer le paiement, terminer, annuler, WhatsApp vers le voyageur
- Règles SQL (migration 0004) : prix calculé par la base, transitions de statut contrôlées, pas de chevauchement entre séjours payés, expiration automatique (24 h, 72 h pour une demande au mois)

## Prochains sprints

5. Avis, PWA, optimisation 3G
