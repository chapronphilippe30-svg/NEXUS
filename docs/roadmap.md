# Feuille de route NEXUS

| Phase | Objectif | État |
|---|---|---|
| 0 | Cadrage, faisabilité et décisions produit | Terminée |
| 1 | Architecture, schéma SQL, permissions et tests d'isolation | En cours |
| 2 | Design system et socle frontend | À faire |
| 3 | Authentification, espaces et membres | À faire |
| 4 | Dashboards, widgets et sauvegarde | À faire |
| 5 | Modules natifs et Module Studio niveaux 1–2 | À faire |
| 6 | Permissions fines, partage et collaboration temps réel | À faire |
| 7 | Stockage GitHub/Supabase, snapshots et restauration | À faire |
| 8 | Sécurité, tests E2E, documentation et stabilisation | À faire |
| 9 | Étude et réalisation éventuelle du Studio niveau 3 isolé | À étudier |

## Critères de sortie de la Phase 1

- [ ] Schéma SQL initial versionné.
- [ ] Contraintes et index principaux.
- [ ] Fonctions d'évaluation des permissions.
- [ ] RLS activée sur les tables métier.
- [ ] Tests pgTAP d'isolation inter-espaces.
- [ ] Documentation des choix et limites.
- [ ] Migrations appliquées sur un projet Supabase de test.

Une phase n'est déclarée terminée qu'après exécution des tests correspondants. La présence des fichiers seule ne vaut pas validation.
