# Architecture technique de NEXUS

## Vue d'ensemble

NEXUS adopte une architecture frontend statique et backend managé. Le navigateur communique avec Supabase au moyen d'un JWT utilisateur. Les autorisations sont appliquées par PostgreSQL RLS ; l'interface ne constitue jamais une frontière de sécurité.

```text
Navigateur (React / TypeScript / Vite)
   |
   | JWT Supabase
   +-- Supabase Auth
   +-- PostgREST + RLS ---- PostgreSQL
   +-- Supabase Realtime
   +-- Edge Functions
          +-- passerelle de stockage GitHub
          +-- résolution des liens de partage
          +-- snapshots et restauration
          +-- validation des manifestes de modules
          +-- proxy d'intégrations externes
```

## Décisions structurantes

- Données relationnelles + JSONB : entités et relations essentielles relationnelles ; configurations flexibles en JSONB.
- Isolation multi-tenant : chaque ressource métier appartient à un espace de travail. Les politiques RLS appellent des fonctions SQL contrôlées.
- Permissions à plusieurs niveaux : espace de travail, dashboard et module installé.
- Refus par défaut : aucune permission accordée implicitement à un utilisateur non membre.
- Conflits : verrouillage optimiste par colonne `version` ; pas de CRDT au départ.
- Modules : niveaux 1 et 2 déclaratifs, validés par schéma et interprétés sans `eval`.
- Fichiers : interface de stockage indépendante du fournisseur. GitHub pour les petits fichiers versionnables, Supabase Storage pour les fichiers lourds.
- Frontend GitHub Pages public ; aucun secret serveur dans le dépôt.

## Modèle de données

Identité : profils et préférences. Espaces : espaces de travail et membres. Autorisations : rôles, permissions de rôle et permissions de ressource. Contenu : dashboards, widgets, catalogue de modules, versions, installations et enregistrements. Collaboration : invitations et liens de partage. Exploitation : métadonnées de fichiers, versions de ressources, snapshots, journal d'activité, notifications et intégrations.

## Hiérarchie des permissions

1. Le propriétaire de l'espace conserve l'administration.
2. Un refus explicite sur la ressource demandée prévaut sur un accord explicite au même niveau.
3. Un accord explicite sur la ressource prévaut sur l'héritage.
4. À défaut, l'autorisation est recherchée dans la hiérarchie module → dashboard → espace.
5. En l'absence d'autorisation applicable, l'accès est refusé.

Les permissions de rôle définissent les droits par défaut dans l'espace. Les permissions individuelles ou de rôle sur une ressource permettent d'affiner ces droits.

## Stockage

L'application utilisera une interface commune `StorageProvider` avec put/get/delete/list/stat. L'adaptateur GitHub ne sera activé qu'après mise en place d'une GitHub App et d'une passerelle serveur. Les jetons restent côté serveur. Supabase Storage est prévu comme second fournisseur pour les fichiers volumineux.

## Déploiement

GitHub Actions valide le code et les migrations. GitHub Pages héberge le frontend statique. Supabase héberge Auth, PostgreSQL, Realtime, Storage et Edge Functions. Les environnements de développement, test et production doivent être séparés.

## Hors périmètre de la Phase 1

La Phase 1 ne met pas encore en service l'authentification frontend, l'envoi d'invitations, les dashboards visuels, le stockage de fichiers, les modules natifs ou le temps réel. Elle établit le socle de données et les règles de sécurité.
