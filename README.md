# NEXUS — Personal Control Center

NEXUS est un cockpit numérique personnel, modulaire et collaboratif. Le projet vise une application web réellement fonctionnelle : espaces de travail, dashboards personnalisables, modules, gestion des fichiers, partage et permissions fines.

> **État du projet :** Phase 1 — socle de données et première interface frontend.

## Principes

- Interface intégralement en français au lancement.
- Plusieurs espaces de travail indépendants.
- Collaboration limitée dans un premier temps à un cercle de confiance.
- Permissions contrôlées côté serveur, avec refus par défaut.
- Séparation stricte des données entre espaces via PostgreSQL et RLS.
- Frontend statique public ; aucun secret ne doit être publié dans le dépôt.
- Stockage abstrait : GitHub pour les petits fichiers versionnables, Supabase Storage pour les fichiers volumineux.
- Les modules personnalisés sont déclaratifs au départ ; aucun code utilisateur arbitraire dans le contexte principal.

## Architecture cible

- **Frontend :** React, TypeScript et Vite, hébergé sur GitHub Pages.
- **Backend :** Supabase Auth, PostgreSQL, Row Level Security, Realtime et Edge Functions.
- **Validation :** Zod côté application ; contraintes SQL et fonctions côté serveur.
- **Tests :** Vitest, Playwright et pgTAP.
- **CI :** GitHub Actions.

## Développement local

Prérequis : Node.js 22+ et npm.

```bash
npm install
cp .env.example .env
```

Renseigner ensuite les deux variables dans `.env` :

```dotenv
VITE_SUPABASE_URL=https://VOTRE-PROJET.supabase.co
VITE_SUPABASE_ANON_KEY=VOTRE_CLE_PUBLISHABLE_OU_ANON
```

Ces deux valeurs sont les paramètres publics du client Supabase. Ne jamais utiliser une clé `service_role`, une clé secrète ou un mot de passe dans le frontend.

Lancer l'application :

```bash
npm run dev
```

Vérifier et construire :

```bash
npm run build
```

## Supabase

1. Créer un projet Supabase.
2. Récupérer l'URL du projet et la clé publique (anon / publishable) dans **Project Settings → API**.
3. Installer la CLI Supabase.
4. Lier le projet local avec `supabase link`.
5. Appliquer les migrations avec `supabase db push`.
6. Exécuter les tests SQL sur une base locale de test.

## Fonctionnalités déjà amorcées

- Écran de configuration Supabase.
- Inscription et connexion par e-mail via Supabase Auth.
- Création et sélection des espaces de travail.
- Socle SQL multi-espaces, rôles et permissions RLS.
- Validation CI du frontend et des migrations.

## Documentation

- [Architecture](docs/architecture.md)
- [Sécurité](docs/security.md)
- [ADR 0001 — Architecture initiale](docs/adr/0001-architecture-initiale.md)
- [Journal des phases](docs/roadmap.md)

## Licence

À définir avant toute diffusion externe.
