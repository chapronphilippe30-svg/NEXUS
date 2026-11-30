# NEXUS — Personal Control Center

NEXUS est un cockpit numérique personnel, modulaire et collaboratif. Le projet vise une application web réellement fonctionnelle : espaces de travail, dashboards personnalisables, modules, gestion des fichiers, partage et permissions fines.

> **État du projet :** fondations techniques en cours — Phase 1.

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

## Démarrage

La configuration applicative et les commandes de développement seront ajoutées lors de la phase frontend. Pour le moment, les fondations de données et de sécurité sont préparées dans `supabase/`.

### Supabase

1. Créer un projet Supabase.
2. Installer la CLI Supabase.
3. Lier le projet local avec `supabase link`.
4. Appliquer les migrations avec `supabase db push`.
5. Exécuter les tests SQL sur une base locale de test.

Ne jamais placer une clé `service_role`, un mot de passe ou un jeton privé dans le dépôt ou dans le frontend.

## Documentation

- [Architecture](docs/architecture.md)
- [Sécurité](docs/security.md)
- [ADR 0001 — Architecture initiale](docs/adr/0001-architecture-initiale.md)
- [Journal des phases](docs/roadmap.md)

## Licence

À définir avant toute diffusion externe.
