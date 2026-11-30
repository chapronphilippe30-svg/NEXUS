-- NEXUS — privilèges SQL nécessaires aux rôles applicatifs
-- À appliquer après la migration initiale. Les policies RLS restent la barrière d'accès aux lignes.

GRANT USAGE ON SCHEMA public TO authenticated;

-- Les privilèges SQL autorisent l'accès à la table ; RLS décide ensuite quelles lignes sont accessibles.
GRANT SELECT, INSERT, UPDATE, DELETE
ON ALL TABLES IN SCHEMA public
TO authenticated;

GRANT USAGE, SELECT
ON ALL SEQUENCES IN SCHEMA public
TO authenticated;

-- Appliquer aussi ces privilèges aux futures tables et séquences créées par le rôle postgres.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
