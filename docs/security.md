# Sécurité — NEXUS

## Principes obligatoires

- Refus par défaut pour toute ressource non autorisée.
- RLS activée sur chaque table exposée à l'API.
- Contrôles d'accès côté PostgreSQL, jamais uniquement dans React.
- Les fonctions `SECURITY DEFINER` fixent explicitement leur `search_path`.
- Secrets et jetons d'intégration conservés côté serveur, jamais dans le frontend.
- Liens de partage : empreintes de jetons uniquement ; le jeton brut n'est affiché qu'à sa création.
- Journaux d'activité append-only pour les utilisateurs applicatifs.
- Fichiers exécutables refusés par défaut ; type MIME, taille et extension validés côté serveur.
- Les suppressions logiques sont purgées selon une politique de conservation documentée.

## Modèle de menace initial

1. Un membre d'un espace accède aux données d'un autre espace.
2. Un membre accède à un dashboard ou module auquel il n'a pas droit.
3. Une fonction privilégiée est appelée avec un identifiant arbitraire.
4. Un secret d'intégration fuit dans le navigateur ou les journaux.
5. Un lien de partage est deviné, réutilisé après révocation ou utilisé au-delà de son quota.
6. Un fichier malveillant ou trop volumineux est importé.
7. Un conflit d'écriture écrase les changements d'un collaborateur.

## Règles d'implémentation

- Toute fonction SQL privilégiée vérifie l'utilisateur appelant et son appartenance avant de retourner une donnée.
- Les fonctions ne font pas confiance à un `workspace_id` fourni sans vérifier les relations.
- Les identifiants de ressource sont résolus dans leur espace réel avant l'évaluation d'une permission.
- Les mises à jour concurrentes utilisent une version attendue et échouent explicitement en cas de conflit.
- Aucun test de sécurité n'est remplacé par un test de visibilité d'interface.

## Points à valider avant production

- Revue indépendante des politiques RLS et fonctions SQL.
- Tests avec deux utilisateurs et deux espaces distincts.
- Vérification des privilèges SQL et rôles Supabase.
- Configuration des domaines, CORS, SMTP et limites de débit.
- Politique RGPD : export, rectification, suppression, conservation et sous-traitants.
- Procédure de rotation des secrets et réponse aux incidents.
