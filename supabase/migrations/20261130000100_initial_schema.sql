-- NEXUS — fondations multi-espaces et permissions
-- Migration additive initiale. À appliquer sur un projet Supabase de développement.

create extension if not exists pgcrypto with schema extensions;

create type public.nexus_permission as enum (
  'view', 'create', 'edit', 'delete', 'admin', 'share',
  'export', 'manage_permissions'
);

create type public.nexus_resource_type as enum ('dashboard', 'module');
create type public.nexus_principal_type as enum ('user', 'role');
create type public.nexus_permission_effect as enum ('allow', 'deny');
create type public.nexus_share_kind as enum ('public', 'secure');
create type public.nexus_snapshot_kind as enum ('daily', 'weekly', 'pre_operation');

-- Profils : l'identité reste gérée par Supabase Auth.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_preferences_object check (jsonb_typeof(preferences) = 'object')
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text not null default '',
  owner_id uuid not null references auth.users(id) on delete restrict,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint workspaces_settings_object check (jsonb_typeof(settings) = 'object')
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text not null default '',
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (workspace_id, name),
  unique (id, workspace_id)
);

create table public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission public.nexus_permission not null,
  created_at timestamptz not null default now(),
  primary key (role_id, permission)
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid,
  joined_at timestamptz not null default now(),
  invited_by uuid references auth.users(id) on delete set null,
  primary key (workspace_id, user_id),
  constraint workspace_members_role_same_workspace
    foreign key (role_id, workspace_id)
    references public.roles(id, workspace_id) on delete restrict
);

create table public.dashboards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text not null default '',
  icon text not null default 'layout-dashboard',
  layout jsonb not null default '{}'::jsonb,
  is_home boolean not null default false,
  version integer not null default 1 check (version > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint dashboards_layout_object check (jsonb_typeof(layout) = 'object'),
  unique (id, workspace_id)
);

create unique index dashboards_one_home_per_workspace
  on public.dashboards(workspace_id) where is_home and deleted_at is null;
create index dashboards_workspace_idx on public.dashboards(workspace_id) where deleted_at is null;

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  name text not null,
  description text not null default '',
  category text not null default 'custom',
  icon text not null default 'puzzle',
  is_native boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.module_versions (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  version text not null,
  manifest jsonb not null,
  schema jsonb not null default '{}'::jsonb,
  validation_status text not null default 'pending'
    check (validation_status in ('pending', 'validated', 'rejected')),
  created_at timestamptz not null default now(),
  unique (module_id, version),
  constraint module_manifest_object check (jsonb_typeof(manifest) = 'object'),
  constraint module_schema_object check (jsonb_typeof(schema) = 'object')
);

create table public.installed_modules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  module_version_id uuid not null references public.module_versions(id) on delete restrict,
  display_name text,
  config jsonb not null default '{}'::jsonb,
  installed_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  constraint installed_modules_config_object check (jsonb_typeof(config) = 'object')
);
create index installed_modules_workspace_idx on public.installed_modules(workspace_id);

create table public.dashboard_widgets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  dashboard_id uuid not null,
  installed_module_id uuid not null,
  config jsonb not null default '{}'::jsonb,
  layout jsonb not null default '{}'::jsonb,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (dashboard_id, workspace_id)
    references public.dashboards(id, workspace_id) on delete cascade,
  foreign key (installed_module_id, workspace_id)
    references public.installed_modules(id, workspace_id) on delete cascade,
  constraint dashboard_widgets_config_object check (jsonb_typeof(config) = 'object'),
  constraint dashboard_widgets_layout_object check (jsonb_typeof(layout) = 'object')
);
create index dashboard_widgets_dashboard_idx on public.dashboard_widgets(dashboard_id);

create table public.module_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  installed_module_id uuid not null,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1 check (version > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (installed_module_id, workspace_id)
    references public.installed_modules(id, workspace_id) on delete cascade,
  constraint module_records_data_object check (jsonb_typeof(data) = 'object')
);
create index module_records_module_idx on public.module_records(installed_module_id) where deleted_at is null;
create index module_records_data_gin on public.module_records using gin(data);

-- Les permissions polymorphes sont vérifiées par les fonctions qui résolvent
-- l'identifiant de ressource et son espace réel.
create table public.resource_permissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  resource_type public.nexus_resource_type not null,
  resource_id uuid not null,
  principal_type public.nexus_principal_type not null,
  principal_id uuid not null,
  permission public.nexus_permission not null,
  effect public.nexus_permission_effect not null,
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint resource_permission_no_self_duplicate
    unique (workspace_id, resource_type, resource_id, principal_type, principal_id, permission)
);
create index resource_permissions_lookup_idx
  on public.resource_permissions(workspace_id, resource_type, resource_id, permission);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role_id uuid,
  token_hash text not null unique,
  expires_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'expired', 'revoked')),
  invited_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (role_id, workspace_id)
    references public.roles(id, workspace_id) on delete restrict
);
create index invitations_workspace_idx on public.invitations(workspace_id, status);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  resource_type public.nexus_resource_type not null,
  resource_id uuid not null,
  kind public.nexus_share_kind not null default 'secure',
  token_hash text not null unique,
  password_hash text,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  use_count integer not null default 0 check (use_count >= 0),
  revoked_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index share_links_resource_idx on public.share_links(workspace_id, resource_type, resource_id);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id),
  name text not null check (char_length(trim(name)) between 1 and 255),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  storage_provider text not null check (storage_provider in ('github', 'supabase')),
  storage_path text not null,
  sha256 text,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (workspace_id, storage_provider, storage_path)
);
create index files_workspace_idx on public.files(workspace_id) where deleted_at is null;

create table public.resource_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  resource_type text not null,
  resource_id uuid not null,
  version integer not null check (version > 0),
  data jsonb not null,
  author_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (resource_type, resource_id, version)
);
create index resource_versions_resource_idx
  on public.resource_versions(workspace_id, resource_type, resource_id, version desc);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text,
  resource_id uuid,
  diff jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_workspace_created_idx
  on public.activity_logs(workspace_id, created_at desc);

create table public.snapshots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  kind public.nexus_snapshot_kind not null,
  payload_path text not null,
  created_at timestamptz not null default now(),
  retention_until timestamptz
);
create index snapshots_workspace_created_idx on public.snapshots(workspace_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_payload_object check (jsonb_typeof(payload) = 'object')
);
create index notifications_user_unread_idx on public.notifications(user_id, created_at desc) where read_at is null;

create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null,
  name text not null,
  configuration jsonb not null default '{}'::jsonb,
  secret_reference text,
  enabled boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint integrations_configuration_object check (jsonb_typeof(configuration) = 'object')
);

-- Fonctions de permission : SECURITY DEFINER pour éviter les récursions RLS.
create or replace function public.is_workspace_owner(p_workspace_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = p_workspace_id and w.owner_id = (select auth.uid())
      and w.deleted_at is null
  );
$$;

create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = p_workspace_id
      and w.deleted_at is null
      and (
        w.owner_id = (select auth.uid())
        or exists (
          select 1 from public.workspace_members m
          where m.workspace_id = w.id and m.user_id = (select auth.uid())
        )
      )
  );
$$;

create or replace function public.has_workspace_permission(
  p_workspace_id uuid,
  p_permission public.nexus_permission
)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select
    public.is_workspace_owner(p_workspace_id)
    or exists (
      select 1
      from public.workspace_members m
      join public.role_permissions rp on rp.role_id = m.role_id
      where m.workspace_id = p_workspace_id
        and m.user_id = (select auth.uid())
        and rp.permission = p_permission
    );
$$;

create or replace function public.can_access_resource(
  p_resource_type public.nexus_resource_type,
  p_resource_id uuid,
  p_permission public.nexus_permission
)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_user_id uuid := (select auth.uid());
  v_explicit_effect public.nexus_permission_effect;
begin
  if v_user_id is null then
    return false;
  end if;

  if p_resource_type = 'dashboard' then
    select d.workspace_id into v_workspace_id
    from public.dashboards d
    where d.id = p_resource_id and d.deleted_at is null;
  elsif p_resource_type = 'module' then
    select im.workspace_id into v_workspace_id
    from public.installed_modules im
    where im.id = p_resource_id;
  else
    return false;
  end if;

  if v_workspace_id is null or not public.is_workspace_member(v_workspace_id) then
    return false;
  end if;

  if public.is_workspace_owner(v_workspace_id) then
    return true;
  end if;

  -- Un refus explicite au niveau demandé prévaut sur un accord.
  select rp.effect into v_explicit_effect
  from public.resource_permissions rp
  join public.workspace_members m
    on m.workspace_id = rp.workspace_id and m.user_id = v_user_id
  where rp.workspace_id = v_workspace_id
    and rp.resource_type = p_resource_type
    and rp.resource_id = p_resource_id
    and rp.permission = p_permission
    and (
      (rp.principal_type = 'user' and rp.principal_id = v_user_id)
      or (rp.principal_type = 'role' and rp.principal_id = m.role_id)
    )
  order by case rp.effect when 'deny' then 0 else 1 end
  limit 1;

  if v_explicit_effect = 'deny' then
    return false;
  elsif v_explicit_effect = 'allow' then
    return true;
  end if;

  -- Les modules installés héritent de l'espace ; chaque dashboard
  -- conserve ses propres permissions et est vérifié séparément par le widget.
  return public.has_workspace_permission(v_workspace_id, p_permission);
end;
$$;

-- Provisionnement d'un profil après création Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Chaque nouvel espace reçoit des rôles de base ; le propriétaire conserve
-- toujours l'administration par les fonctions de permission.
create or replace function public.create_workspace_default_roles()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_member_role uuid;
  v_admin_role uuid;
begin
  insert into public.roles(workspace_id, name, description, is_system)
  values (new.id, 'Membre', 'Accès courant aux ressources de l’espace.', true)
  returning id into v_member_role;

  insert into public.role_permissions(role_id, permission)
  values
    (v_member_role, 'view'),
    (v_member_role, 'create'),
    (v_member_role, 'edit');

  insert into public.roles(workspace_id, name, description, is_system)
  values (new.id, 'Administrateur', 'Gestion complète de l’espace.', true)
  returning id into v_admin_role;

  insert into public.role_permissions(role_id, permission)
  select v_admin_role, p.permission
  from unnest(enum_range(null::public.nexus_permission)) as p(permission);

  return new;
end;
$$;

create trigger on_workspace_created_default_roles
  after insert on public.workspaces
  for each row execute procedure public.create_workspace_default_roles();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
for each row execute procedure public.set_updated_at();
create trigger workspaces_updated_at before update on public.workspaces
for each row execute procedure public.set_updated_at();
create trigger user_preferences_updated_at before update on public.user_preferences
for each row execute procedure public.set_updated_at();
create trigger dashboards_updated_at before update on public.dashboards
for each row execute procedure public.set_updated_at();
create trigger installed_modules_updated_at before update on public.installed_modules
for each row execute procedure public.set_updated_at();
create trigger dashboard_widgets_updated_at before update on public.dashboard_widgets
for each row execute procedure public.set_updated_at();
create trigger module_records_updated_at before update on public.module_records
for each row execute procedure public.set_updated_at();
create trigger files_updated_at before update on public.files
for each row execute procedure public.set_updated_at();
create trigger integrations_updated_at before update on public.integrations
for each row execute procedure public.set_updated_at();

-- RLS : toutes les tables publiques sont protégées.
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.workspaces enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.workspace_members enable row level security;
alter table public.dashboards enable row level security;
alter table public.modules enable row level security;
alter table public.module_versions enable row level security;
alter table public.installed_modules enable row level security;
alter table public.dashboard_widgets enable row level security;
alter table public.module_records enable row level security;
alter table public.resource_permissions enable row level security;
alter table public.invitations enable row level security;
alter table public.share_links enable row level security;
alter table public.files enable row level security;
alter table public.resource_versions enable row level security;
alter table public.activity_logs enable row level security;
alter table public.snapshots enable row level security;
alter table public.notifications enable row level security;
alter table public.integrations enable row level security;

-- Profils : chacun ne lit et modifie que son profil.
create policy profiles_select_self on public.profiles for select to authenticated
using (id = (select auth.uid()));
create policy profiles_update_self on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy preferences_self_all on public.user_preferences for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Espaces et membres.
create policy workspaces_select_member on public.workspaces for select to authenticated
using (public.is_workspace_member(id) or owner_id = (select auth.uid()));
create policy workspaces_insert_owner on public.workspaces for insert to authenticated
with check (owner_id = (select auth.uid()));
create policy workspaces_update_owner on public.workspaces for update to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy workspaces_delete_owner on public.workspaces for delete to authenticated
using (owner_id = (select auth.uid()));

create policy workspace_members_select_member on public.workspace_members for select to authenticated
using (public.is_workspace_member(workspace_id) or public.is_workspace_owner(workspace_id));
create policy workspace_members_manage on public.workspace_members for all to authenticated
using (public.has_workspace_permission(workspace_id, 'manage_permissions'))
with check (public.has_workspace_permission(workspace_id, 'manage_permissions'));

create policy roles_select_member on public.roles for select to authenticated
using (public.is_workspace_member(workspace_id) or public.is_workspace_owner(workspace_id));
create policy roles_manage on public.roles for all to authenticated
using (public.has_workspace_permission(workspace_id, 'manage_permissions'))
with check (public.has_workspace_permission(workspace_id, 'manage_permissions'));
create policy role_permissions_select_member on public.role_permissions for select to authenticated
using (exists (select 1 from public.roles r where r.id = role_id and public.is_workspace_member(r.workspace_id)));
create policy role_permissions_manage on public.role_permissions for all to authenticated
using (exists (select 1 from public.roles r where r.id = role_id and public.has_workspace_permission(r.workspace_id, 'manage_permissions')))
with check (exists (select 1 from public.roles r where r.id = role_id and public.has_workspace_permission(r.workspace_id, 'manage_permissions')));

-- Dashboards et modules.
create policy dashboards_select_permission on public.dashboards for select to authenticated
using (public.can_access_resource('dashboard', id, 'view'));
create policy dashboards_insert_permission on public.dashboards for insert to authenticated
with check (public.has_workspace_permission(workspace_id, 'create') and created_by = (select auth.uid()));
create policy dashboards_update_permission on public.dashboards for update to authenticated
using (public.can_access_resource('dashboard', id, 'edit'))
with check (public.can_access_resource('dashboard', id, 'edit'));
create policy dashboards_delete_permission on public.dashboards for delete to authenticated
using (public.can_access_resource('dashboard', id, 'delete'));

create policy modules_catalogue_read on public.modules for select to authenticated using (true);
create policy module_versions_catalogue_read on public.module_versions for select to authenticated using (true);

create policy installed_modules_select on public.installed_modules for select to authenticated
using (public.can_access_resource('module', id, 'view'));
create policy installed_modules_insert on public.installed_modules for insert to authenticated
with check (public.has_workspace_permission(workspace_id, 'create') and installed_by = (select auth.uid()));
create policy installed_modules_update on public.installed_modules for update to authenticated
using (public.can_access_resource('module', id, 'edit'))
with check (public.can_access_resource('module', id, 'edit'));
create policy installed_modules_delete on public.installed_modules for delete to authenticated
using (public.can_access_resource('module', id, 'delete'));

create policy dashboard_widgets_select on public.dashboard_widgets for select to authenticated
using (public.can_access_resource('dashboard', dashboard_id, 'view')
  and public.can_access_resource('module', installed_module_id, 'view'));
create policy dashboard_widgets_insert on public.dashboard_widgets for insert to authenticated
with check (public.can_access_resource('dashboard', dashboard_id, 'edit')
  and public.can_access_resource('module', installed_module_id, 'edit'));
create policy dashboard_widgets_update on public.dashboard_widgets for update to authenticated
using (public.can_access_resource('dashboard', dashboard_id, 'edit')
  and public.can_access_resource('module', installed_module_id, 'edit'))
with check (public.can_access_resource('dashboard', dashboard_id, 'edit')
  and public.can_access_resource('module', installed_module_id, 'edit'));
create policy dashboard_widgets_delete on public.dashboard_widgets for delete to authenticated
using (public.can_access_resource('dashboard', dashboard_id, 'edit')
  and public.can_access_resource('module', installed_module_id, 'edit'));

create policy module_records_select on public.module_records for select to authenticated
using (public.can_access_resource('module', installed_module_id, 'view') and deleted_at is null);
create policy module_records_insert on public.module_records for insert to authenticated
with check (public.can_access_resource('module', installed_module_id, 'create')
  and created_by = (select auth.uid()));
create policy module_records_update on public.module_records for update to authenticated
using (public.can_access_resource('module', installed_module_id, 'edit'))
with check (public.can_access_resource('module', installed_module_id, 'edit'));
create policy module_records_delete on public.module_records for delete to authenticated
using (public.can_access_resource('module', installed_module_id, 'delete'));

-- Permissions et éléments de collaboration : administration de l'espace.
create policy resource_permissions_select on public.resource_permissions for select to authenticated
using (public.is_workspace_owner(workspace_id)
  or public.has_workspace_permission(workspace_id, 'manage_permissions'));
create policy resource_permissions_manage on public.resource_permissions for all to authenticated
using (public.has_workspace_permission(workspace_id, 'manage_permissions'))
with check (public.has_workspace_permission(workspace_id, 'manage_permissions'));

create policy invitations_select_admin on public.invitations for select to authenticated
using (public.has_workspace_permission(workspace_id, 'manage_permissions'));
create policy invitations_manage_admin on public.invitations for all to authenticated
using (public.has_workspace_permission(workspace_id, 'manage_permissions'))
with check (public.has_workspace_permission(workspace_id, 'manage_permissions'));

create policy share_links_select_admin on public.share_links for select to authenticated
using (public.has_workspace_permission(workspace_id, 'share'));
create policy share_links_manage_admin on public.share_links for all to authenticated
using (public.has_workspace_permission(workspace_id, 'share'))
with check (public.has_workspace_permission(workspace_id, 'share'));

create policy files_select on public.files for select to authenticated
using (public.is_workspace_member(workspace_id) and public.has_workspace_permission(workspace_id, 'view'));
create policy files_insert on public.files for insert to authenticated
with check (public.has_workspace_permission(workspace_id, 'create') and owner_id = (select auth.uid()));
create policy files_update on public.files for update to authenticated
using (public.has_workspace_permission(workspace_id, 'edit'))
with check (public.has_workspace_permission(workspace_id, 'edit'));
create policy files_delete on public.files for delete to authenticated
using (public.has_workspace_permission(workspace_id, 'delete'));

create policy resource_versions_select on public.resource_versions for select to authenticated
using (public.is_workspace_member(workspace_id) and public.has_workspace_permission(workspace_id, 'view'));
create policy resource_versions_insert on public.resource_versions for insert to authenticated
with check (public.has_workspace_permission(workspace_id, 'edit') and author_id = (select auth.uid()));

create policy activity_logs_select on public.activity_logs for select to authenticated
using (public.is_workspace_member(workspace_id) and public.has_workspace_permission(workspace_id, 'view'));
create policy activity_logs_insert on public.activity_logs for insert to authenticated
with check (public.is_workspace_member(workspace_id) and actor_id = (select auth.uid()));

create policy snapshots_select on public.snapshots for select to authenticated
using (public.is_workspace_owner(workspace_id)
  or public.has_workspace_permission(workspace_id, 'admin'));
create policy snapshots_insert on public.snapshots for insert to authenticated
with check (public.is_workspace_owner(workspace_id)
  or public.has_workspace_permission(workspace_id, 'admin'));

create policy notifications_select_self on public.notifications for select to authenticated
using (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));
create policy notifications_update_self on public.notifications for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy integrations_select_admin on public.integrations for select to authenticated
using (public.has_workspace_permission(workspace_id, 'admin'));
create policy integrations_manage_admin on public.integrations for all to authenticated
using (public.has_workspace_permission(workspace_id, 'admin'))
with check (public.has_workspace_permission(workspace_id, 'admin'));

-- Fonctions privées : ne pas exposer directement les helpers au rôle anon.
revoke all on function public.is_workspace_owner(uuid) from public, anon;
revoke all on function public.is_workspace_member(uuid) from public, anon;
revoke all on function public.has_workspace_permission(uuid, public.nexus_permission) from public, anon;
revoke all on function public.can_access_resource(public.nexus_resource_type, uuid, public.nexus_permission) from public, anon;
grant execute on function public.is_workspace_owner(uuid) to authenticated;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.has_workspace_permission(uuid, public.nexus_permission) to authenticated;
grant execute on function public.can_access_resource(public.nexus_resource_type, uuid, public.nexus_permission) to authenticated;

-- Catalogue natif initial minimal. Les versions seront ajoutées avec leurs manifestes validés.
insert into public.modules (slug, name, description, category, icon, is_native) values
  ('notes', 'Notes', 'Prendre et organiser des notes.', 'productivite', 'notebook-pen', true),
  ('tasks', 'Tâches', 'Suivre les tâches et leur avancement.', 'productivite', 'list-checks', true),
  ('calendar', 'Calendrier', 'Visualiser les événements et échéances.', 'organisation', 'calendar-days', true),
  ('weather', 'Météo', 'Consulter les conditions météorologiques.', 'informations', 'cloud-sun', true)
on conflict (slug) do nothing;
