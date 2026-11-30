-- NEXUS — attribuer le propriétaire depuis le JWT validé par Supabase
-- Le client ne transmet plus owner_id : PostgreSQL le déduit de auth.uid().
ALTER TABLE public.workspaces
  ALTER COLUMN owner_id SET DEFAULT auth.uid();
