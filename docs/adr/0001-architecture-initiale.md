# ADR 0001 — Architecture initiale

- **Statut :** accepté pour la première implémentation
- **Date :** 2026-11-30

## Contexte

NEXUS doit être une application web collaborative, modulaire et personnalisable, avec plusieurs espaces de travail, des dashboards, des modules extensibles et des permissions fines. Le projet est d'abord destiné à un petit cercle de confiance, mais son architecture doit rester évolutive.

## Décisions

1. React, TypeScript et Vite pour le frontend statique.
2. GitHub Pages pour l'hébergement du frontend.
3. Supabase pour Auth, PostgreSQL, RLS, Realtime, Storage et Edge Functions.
4. PostgreSQL relationnel complété par JSONB pour les configurations flexibles.
5. Permissions évaluées côté serveur avec refus par défaut.
6. Permissions à l'échelle de l'espace et au niveau de chaque dashboard et module.
7. Verrouillage optimiste par version pour les modifications concurrentes.
8. Modules personnalisés déclaratifs avant toute exécution de code utilisateur.
9. Stockage hybride : GitHub pour les petits fichiers versionnables ; Supabase Storage pour les fichiers volumineux.

## Conséquences

- La clé publique Supabase peut être présente dans le frontend, mais les politiques RLS doivent être rigoureusement testées.
- Les clés privées et secrets GitHub nécessitent des Edge Functions.
- Les migrations SQL sont versionnées et additives.
- Les fonctions de permission constituent une surface de sécurité critique et doivent être testées avec plusieurs identités.
- Le stockage Git ne convient pas aux données sensibles nécessitant une suppression irréversible simple.

## Alternatives écartées

- Backend applicatif maison : charge opérationnelle disproportionnée pour le lancement.
- CRDT dès la première version : complexité non justifiée avant d'avoir des usages collaboratifs réels.
- Exécution directe de TypeScript de modules dans la page principale : risque de sécurité inacceptable.
- Stockage de tous les fichiers dans Git : limites de taille, historique persistant et conflits d'écriture.
