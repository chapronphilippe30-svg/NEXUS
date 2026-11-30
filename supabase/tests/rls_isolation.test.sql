begin;

create extension if not exists pgtap with schema extensions;
select plan(12);

-- Trois identités : deux propriétaires d'espaces séparés et un membre invité.
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
 ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'nexus-a@example.test', '', now(), now(), now()),
 ('20000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'nexus-b@example.test', '', now(), now(), now()),
 ('30000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'nexus-member@example.test', '', now(), now(), now())
on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values
 ('a0000000-0000-4000-8000-000000000001', 'Espace A', '10000000-0000-4000-8000-000000000001'),
 ('b0000000-0000-4000-8000-000000000002', 'Espace B', '20000000-0000-4000-8000-000000000002');

insert into public.workspace_members (workspace_id, user_id)
values
 ('a0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
 ('b0000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002');

insert into public.workspace_members (workspace_id, user_id, role_id)
select 'a0000000-0000-4000-8000-000000000001',
       '30000000-0000-4000-8000-000000000003',
       r.id
from public.roles r
where r.workspace_id = 'a0000000-0000-4000-8000-000000000001'
  and r.name = 'Membre';

insert into public.dashboards (id, workspace_id, name, created_by)
values
 ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Dashboard A', '10000000-0000-4000-8000-000000000001'),
 ('b1000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'Dashboard B', '20000000-0000-4000-8000-000000000002');

insert into public.resource_permissions (
  workspace_id, resource_type, resource_id, principal_type,
  principal_id, permission, effect, granted_by
)
values (
  'a0000000-0000-4000-8000-000000000001',
  'dashboard',
  'a1000000-0000-4000-8000-000000000001',
  'user',
  '30000000-0000-4000-8000-000000000003',
  'view',
  'deny',
  '10000000-0000-4000-8000-000000000001'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select ok(public.is_workspace_member('a0000000-0000-4000-8000-000000000001'), 'propriétaire reconnu comme membre');
select ok(not public.is_workspace_member('b0000000-0000-4000-8000-000000000002'), 'propriétaire étranger exclu');
select ok(public.can_access_resource('dashboard', 'a1000000-0000-4000-8000-000000000001', 'view'), 'propriétaire accède à son dashboard');
select ok(not public.can_access_resource('dashboard', 'b1000000-0000-4000-8000-000000000002', 'view'), 'dashboard étranger inaccessible');
select is((select count(*)::integer from public.workspaces), 1, 'RLS ne retourne que son espace');
select is((select count(*)::integer from public.dashboards), 1, 'RLS ne retourne que son dashboard');

select throws_ok(
  $$insert into public.dashboards (workspace_id, name, created_by)
    values ('b0000000-0000-4000-8000-000000000002', 'Intrusion', '10000000-0000-4000-8000-000000000001')$$,
  '42501',
  null,
  'création interdite dans un espace étranger'
);
select ok(not public.has_workspace_permission('b0000000-0000-4000-8000-000000000002', 'admin'), 'pas de droit admin sur espace étranger');

-- Le membre invité reçoit les permissions du rôle, mais le refus explicite
-- au niveau du dashboard bloque l'accès à cette ressource.
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000003', true);
select ok(public.is_workspace_member('a0000000-0000-4000-8000-000000000001'), 'membre invité reconnu');
select ok(public.has_workspace_permission('a0000000-0000-4000-8000-000000000001', 'view'), 'rôle Membre accorde la consultation de l espace');
select ok(not public.can_access_resource('dashboard', 'a1000000-0000-4000-8000-000000000001', 'view'), 'refus explicite du dashboard prioritaire');
select is((select count(*)::integer from public.dashboards), 0, 'RLS masque le dashboard refusé');

select * from finish();
rollback;
