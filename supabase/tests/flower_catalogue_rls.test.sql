begin;
select plan(10);

insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available)
values
  ('20000000-0000-4000-8000-000000000001', 'Visible test flower', 'Rose', 'Pink', 'visible.jpg', 10000, true),
  ('20000000-0000-4000-8000-000000000002', 'Hidden test flower', 'Rose', 'Red', 'hidden.jpg', 10000, false);

set local role anon;
select is((select count(*)::integer from public.flowers where id in ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002')), 1, 'anon sees only available test flowers');
select is((select count(*)::integer from public.flowers where id = '20000000-0000-4000-8000-000000000002'), 0, 'anon cannot see unavailable flowers');
reset role;
select ok(has_column_privilege('anon', 'public.flowers', 'name', 'SELECT'), 'anon can read public catalogue columns');
select ok(not has_column_privilege('anon', 'public.flowers', 'max_stems_per_day', 'SELECT'), 'anon cannot read internal fulfilment limits');
select ok(not has_table_privilege('anon', 'public.flowers', 'INSERT,UPDATE,DELETE'), 'anon has no catalogue write permission');
select ok(not has_table_privilege('anon', 'public.orders', 'SELECT,INSERT,UPDATE,DELETE'), 'anon has no order access');

set local role authenticated;
select is((select count(*)::integer from public.flowers where id in ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002')), 1, 'authenticated users see only available test flowers');
select ok(not has_column_privilege('authenticated', 'public.flowers', 'version', 'SELECT'), 'authenticated users cannot read internal row versions');
reset role;
select ok(not has_table_privilege('authenticated', 'public.flowers', 'INSERT,UPDATE,DELETE'), 'authenticated users have no catalogue write permission');
select ok(not has_table_privilege('authenticated', 'public.orders', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated users have no order access');

select * from finish();
rollback;
