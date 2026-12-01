# Feuille de route NEXUS

## Versions livrées dans le dépôt

| Version | Fonctionnalités | État |
|---|---|---|
| 0.1–0.3 | Socle React/Supabase, authentification, espaces, dashboards et composition de widgets | Implémenté |
| 0.4 | Module natif Tâches avec persistance Supabase | Implémenté |
| 0.5 | Module Calendrier : vue mensuelle, événements et persistance | Implémenté, validation CI en cours |
| 0.6 | Organisation des widgets par glisser-déposer avec sauvegarde de l'ordre | Implémenté, validation CI en cours |
| 0.7 | Mode d'organisation, redimensionnement simple des widgets | Implémenté, validation CI en cours |
| 0.8 | Gestion des membres et invitations par lien à usage unique (migration SQL requise) | Implémenté, validation CI en cours |
| 0.9 | Recherche globale des espaces/dashboards/modules et préférences utilisateur persistantes | Implémenté |
| 1.0 | Widget météo en direct : recherche de ville, géolocalisation facultative, température, ressenti, humidité, vent et précipitations | Implémenté dans le dépôt, validation CI et test navigateur à effectuer |

## Points de validation manuelle à effectuer

- [ ] Installer le module Calendrier, créer plusieurs événements, naviguer entre les mois et vérifier leur persistance après rechargement.
- [ ] Configurer le widget Météo avec une ville, vérifier les données actuelles et le rechargement.
- [ ] Tester la géolocalisation du widget Météo après autorisation du navigateur.
- [ ] Réordonner des widgets en mode Organiser et vérifier l'ordre après rechargement.
- [ ] Passer un widget en largeur étendue puis revenir en largeur standard.
- [ ] Appliquer la migration `20261201000300_workspace_invitations.sql` dans Supabase avant d'utiliser les invitations.
- [ ] Générer une invitation, l'ouvrir avec le compte correspondant à l'adresse invitée et vérifier l'accès à l'espace.
- [ ] Tester la recherche globale sur les espaces, dashboards et modules.
- [ ] Modifier la densité et la page de démarrage, puis vérifier leur conservation après reconnexion.

## Prochaines priorités après 1.0

1. Permissions par dashboard et module avec une interface d'administration complète.
2. Présence et synchronisation collaborative en temps réel.
3. Édition complète des événements et tâches, notifications et vues calendrier avancées.
4. Tests end-to-end sur les parcours d'inscription, d'invitation et de collaboration.
5. Sauvegardes, export, restauration et documentation de déploiement.

Une fonctionnalité est considérée comme validée seulement après réussite des tests automatisés et vérification manuelle des parcours critiques. La présence du code dans le dépôt ne vaut pas validation.
