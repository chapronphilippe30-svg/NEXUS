begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

-- Les tests utilisent deux identités et deux espaces. Le rôle authenticated
-- simule les requêtes du client ; les claims sont définis avant le SET ROLE.
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
 ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'nexus-a@example.test', '', now(), now(), now()),
 ('20000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'nexus-b@example.test', '', now(), now(), now())
on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values
 ('a0000000-0000-4000-8000-000000000001', 'Espace A', '10000000-0000-4000-8000-000000000001'),
 ('b0000000-0000-4000-8000-000000000002', 'Espace B', '20000000-0000-4000-8000-000000000002');

insert into public.workspace_members (workspace_id, user_id)
values
 ('a0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
 ('b0000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002');

insert into public.dashboards (id, workspace_id, name, created_by)
values
 ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Dashboard A', '10000000-0000-4000-8000-000000000001'),
 ('b1000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'Dashboard B', '20000000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select ok(public.is_workspace_member('a0000000-0000-4000-8000-000000000001'), 'membre voit son appartenance');
select ok(not public.is_workspace_member('b0000000-0000-4000-8000-000000000002'), 'non-membre exclu de l autre espace');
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

select * from finish();
rollback;
