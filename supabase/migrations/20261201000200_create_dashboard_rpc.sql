-- NEXUS — création de dashboard via RPC sécurisée
-- Centralise la vérification d'accès et évite de dépendre d'un INSERT + SELECT client
-- lorsque les politiques RLS du projet ont divergé entre environnements.

create or replace function public.create_dashboard(
  p_workspace_id uuid,
  p_name text,
  p_description text default '',
  p_is_home boolean default false
)
returns setof public.dashboards
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_name text := nullif(trim(p_name), '');
begin
  if v_user_id is null then
    raise exception 'Authentification requise.' using errcode = '28000';
  end if;

  if v_name is null or char_length(v_name) > 100 then
    raise exception 'Le nom du dashboard doit contenir entre 1 et 100 caractères.'
      using errcode = '22023';
  end if;

  if not public.has_workspace_permission(
    p_workspace_id,
    'create'::public.nexus_permission
  ) then
    raise exception 'Tu ne disposes pas du droit de créer un dashboard dans cet espace.'
      using errcode = '42501';
  end if;

  return query
    insert into public.dashboards (
      workspace_id,
      name,
      description,
      created_by,
      is_home
    )
    values (
      p_workspace_id,
      v_name,
      coalesce(p_description, ''),
      v_user_id,
      coalesce(p_is_home, false)
    )
    returning *;
end;
$$;

revoke all on function public.create_dashboard(uuid, text, text, boolean) from public;
revoke all on function public.create_dashboard(uuid, text, text, boolean) from anon;
grant execute on function public.create_dashboard(uuid, text, text, boolean) to authenticated;
