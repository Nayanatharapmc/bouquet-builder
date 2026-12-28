begin;
select plan(24);

-- Auth identities are test-only. The regular account deliberately has no admins row.
insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('30000000-0000-4000-8000-000000000001', 'founder@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now()),
  ('30000000-0000-4000-8000-000000000002', 'member@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now());
insert into public.admins (user_id, email, role, is_active)
values ('30000000-0000-4000-8000-000000000001', 'founder@test.invalid', 'founder_admin', true);

set local role authenticated;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.flowers where id in (
  '30000000-0000-4000-8000-000000000021', '30000000-0000-4000-8000-000000000011'
)), 0, 'non-admin cannot read admin-only flower rows');
select throws_ok($$insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available)
values ('30000000-0000-4000-8000-000000000011', 'Denied flower', 'Rose', 'Red', 'flowers/denied.jpg', 100, true)$$,
'42501', null, 'non-admin flower insert is rejected by RLS');
select is((select count(*)::integer from public.flowers where id = '30000000-0000-4000-8000-000000000011'), 0, 'non-admin flower insert is blocked by RLS');
select throws_ok($$insert into public.delivery_zones (id, name, areas, fee_minor) values ('30000000-0000-4000-8000-000000000012', 'Denied zone', array['Nowhere'], 100)$$,
'42501', null, 'non-admin zone insert is rejected by RLS');
select is((select count(*)::integer from public.delivery_zones where id = '30000000-0000-4000-8000-000000000012'), 0, 'non-admin zone insert is blocked by RLS');
select throws_ok($$insert into public.wrapping_options (id, name, photo_path) values ('30000000-0000-4000-8000-000000000013', 'Denied wrap', 'wrapping/denied.jpg')$$,
'42501', null, 'non-admin wrapping insert is rejected by RLS');
select is((select count(*)::integer from public.wrapping_options where id = '30000000-0000-4000-8000-000000000013'), 0, 'non-admin wrapping insert is blocked by RLS');

select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.admins), 1, 'admin can read own active allowlist row');
insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available)
values ('30000000-0000-4000-8000-000000000021', 'CRUD flower', 'Rose', 'Blush', 'flowers/crud.jpg', 12500, true);
select is((select count(*)::integer from public.flowers where id = '30000000-0000-4000-8000-000000000021'), 1, 'admin can create flowers');
update public.flowers set unit_price_minor = 15000, version = version + 1 where id = '30000000-0000-4000-8000-000000000021';
select is((select unit_price_minor from public.flowers where id = '30000000-0000-4000-8000-000000000021'), 15000, 'admin can update flower price');
update public.flowers set is_available = false, version = version + 1 where id = '30000000-0000-4000-8000-000000000021';
select is((select is_available from public.flowers where id = '30000000-0000-4000-8000-000000000021'), false, 'admin can update flower availability');
delete from public.flowers where id = '30000000-0000-4000-8000-000000000021';
select is((select count(*)::integer from public.flowers where id = '30000000-0000-4000-8000-000000000021'), 0, 'admin can delete flowers');

insert into public.delivery_zones (id, name, areas, fee_minor, is_active) values ('30000000-0000-4000-8000-000000000022', 'CRUD zone', array['Colombo'], 40000, true);
select is((select count(*)::integer from public.delivery_zones where id = '30000000-0000-4000-8000-000000000022'), 1, 'admin can create delivery zones');
update public.delivery_zones set name = 'Updated zone', fee_minor = 45000 where id = '30000000-0000-4000-8000-000000000022';
select is((select fee_minor from public.delivery_zones where id = '30000000-0000-4000-8000-000000000022'), 45000, 'admin can update delivery fee');
update public.delivery_zones set is_active = false where id = '30000000-0000-4000-8000-000000000022';
select is((select is_active from public.delivery_zones where id = '30000000-0000-4000-8000-000000000022'), false, 'admin can update delivery zone availability');
delete from public.delivery_zones where id = '30000000-0000-4000-8000-000000000022';
select is((select count(*)::integer from public.delivery_zones where id = '30000000-0000-4000-8000-000000000022'), 0, 'admin can delete delivery zones');

insert into public.wrapping_options (id, name, photo_path, price_minor, is_active) values ('30000000-0000-4000-8000-000000000023', 'CRUD wrap', 'wrapping/crud.jpg', 25000, true);
select is((select count(*)::integer from public.wrapping_options where id = '30000000-0000-4000-8000-000000000023'), 1, 'admin can create wrapping options');
update public.wrapping_options set name = 'Updated wrap', price_minor = 30000 where id = '30000000-0000-4000-8000-000000000023';
select is((select price_minor from public.wrapping_options where id = '30000000-0000-4000-8000-000000000023'), 30000, 'admin can update wrapping price');
update public.wrapping_options set is_active = false where id = '30000000-0000-4000-8000-000000000023';
select is((select is_active from public.wrapping_options where id = '30000000-0000-4000-8000-000000000023'), false, 'admin can update wrapping availability');
delete from public.wrapping_options where id = '30000000-0000-4000-8000-000000000023';
select is((select count(*)::integer from public.wrapping_options where id = '30000000-0000-4000-8000-000000000023'), 0, 'admin can delete wrapping options');

select ok(not has_table_privilege('authenticated', 'public.admins', 'INSERT,UPDATE,DELETE'), 'authenticated users cannot grant themselves admin access');
select ok(not has_table_privilege('anon', 'public.delivery_zones', 'INSERT,UPDATE,DELETE'), 'anonymous users cannot modify delivery zones');
select ok(not has_table_privilege('anon', 'public.wrapping_options', 'INSERT,UPDATE,DELETE'), 'anonymous users cannot modify wrapping options');
select ok(not has_table_privilege('authenticated', 'public.orders', 'SELECT,INSERT,UPDATE,DELETE'), 'admin dashboard access grants no order access');

select * from finish();
rollback;
