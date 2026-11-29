# Odienné Séjour

Site de réservation : hôtels, résidences meublées et restaurants à Odienné.
Stack : Next.js + Supabase + Tailwind CSS. Interface 100 % en français, pensée pour le téléphone.

## Avancement

- [x] Étape 1 : base de données Supabase + page d'accueil
- [ ] Étape 2 : fiche détail, formulaire de réservation, confirmation
- [ ] Étape 3 : espace admin
- [ ] Étape 4 : promos (pop-up, bannière, notifications push, WhatsApp)

## Installation

1. Crée un projet sur https://supabase.com
2. Dans Supabase > SQL Editor, colle le contenu de `supabase/migrations/001_schema.sql` puis clique sur Run
3. Crée ton compte admin : Authentication > Users > Add user, puis exécute la requête commentée à la fin du fichier SQL
4. Copie `.env.example` en `.env.local` et remplis les deux clés (Project Settings > API)
5. Dans un terminal :

```bash
npm install
npm run dev
```

Le site s'ouvre sur http://localhost:3000

## Structure

```
app/            pages (accueil, puis réservation, admin...)
components/     SearchForm, PropertyCard
lib/            connexion Supabase, types, formats de prix
supabase/       schéma SQL, sécurité, bucket photos, données d'exemple
```
