-- NEXUS 0.8 — invitations de membres avec lien sécurisé à usage unique
create table public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invitee_email text not null check (char_length(trim(invitee_email)) between 3 and 320),
  role_id uuid,
  token_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint workspace_invitation_role_same_workspace
    foreign key (role_id, workspace_id) references public.roles(id, workspace_id) on delete restrict
);
create index workspace_invitations_workspace_idx on public.workspace_invitations(workspace_id, created_at desc);
alter table public.workspace_invitations enable row level security;
create policy workspace_invitations_select_manage on public.workspace_invitations
  for select to authenticated using (public.has_workspace_permission(workspace_id, 'manage_permissions'));
create policy workspace_invitations_delete_manage on public.workspace_invitations
  for delete to authenticated using (public.has_workspace_permission(workspace_id, 'manage_permissions'));

create or replace function public.create_workspace_invitation(
  p_workspace_id uuid, p_email text, p_role_id uuid default null
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(trim(p_email));
  v_token text := gen_random_uuid()::text || '-' || gen_random_uuid()::text;
begin
  if v_user_id is null then raise exception 'Authentification requise'; end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Adresse e-mail invalide';
  end if;
  if not public.has_workspace_permission(p_workspace_id, 'manage_permissions') then
    raise exception 'Permission insuffisante pour inviter un membre';
  end if;
  if p_role_id is not null and not exists (
    select 1 from public.roles r where r.id = p_role_id and r.workspace_id = p_workspace_id
  ) then raise exception 'Rôle invalide pour cet espace'; end if;
  insert into public.workspace_invitations(workspace_id, invitee_email, role_id, token_hash, created_by)
  values (p_workspace_id, v_email, p_role_id,
    encode(extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex'), v_user_id);
  return v_token;
end;
$$;

create or replace function public.accept_workspace_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_invitation public.workspace_invitations%rowtype;
begin
  if v_user_id is null then raise exception 'Authentification requise'; end if;
  if coalesce(trim(p_token), '') = '' then raise exception 'Lien d’invitation invalide'; end if;
  select * into v_invitation
  from public.workspace_invitations i
  where i.token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
    and i.accepted_at is null and i.expires_at > now()
  for update;
  if not found then raise exception 'Invitation expirée, déjà utilisée ou invalide'; end if;
  if v_invitation.invitee_email <> v_email then
    raise exception 'Connecte-toi avec l’adresse e-mail invitée';
  end if;
  insert into public.workspace_members(workspace_id, user_id, role_id, invited_by)
  values (v_invitation.workspace_id, v_user_id, v_invitation.role_id, v_invitation.created_by)
  on conflict (workspace_id, user_id) do update set role_id = excluded.role_id;
  update public.workspace_invitations set accepted_at = now() where id = v_invitation.id;
  return v_invitation.workspace_id;
end;
$$;

revoke all on function public.create_workspace_invitation(uuid, text, uuid) from public, anon;
revoke all on function public.accept_workspace_invitation(text) from public, anon;
grant execute on function public.create_workspace_invitation(uuid, text, uuid) to authenticated;
grant execute on function public.accept_workspace_invitation(text) to authenticated;
