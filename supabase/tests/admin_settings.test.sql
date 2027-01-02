begin;
select plan(19);

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, created_at, updated_at) values
  ('60000000-0000-4000-8000-000000000001', 'settings-founder@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now()),
  ('60000000-0000-4000-8000-000000000002', 'settings-member@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now());
insert into public.admins (user_id, email, role, is_active)
values ('60000000-0000-4000-8000-000000000001', 'settings-founder@test.invalid', 'founder_admin', true);
delete from public.settings;
insert into public.time_slots (id, label, start_time, end_time, is_active) values
  ('60000000-0000-4000-8000-000000000011', 'Settings slot A', '09:00', '12:00', true),
  ('60000000-0000-4000-8000-000000000012', 'Settings slot B', '13:00', '15:00', true),
  ('60000000-0000-4000-8000-000000000013', 'Settings slot C', '16:00', '18:00', false);

set local role anon;
select throws_ok('select * from public.settings', '42501', null, 'anonymous visitors cannot read settings');
select throws_ok($$select public.admin_save_settings(10, '16:00', 'fixed', 0, null)$$, '42501', null, 'anonymous visitors cannot save settings');
select throws_ok($$update public.time_slots set label = 'x'$$, '42501', null, 'anonymous visitors cannot edit slots');

set local role authenticated;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000002', true);
select throws_ok($$select public.admin_save_settings(10, '16:00', 'fixed', 0, null)$$, '42501', null, 'non-admin cannot save settings');
select throws_ok($$insert into public.time_slots (label, start_time, end_time) values ('x', '09:00', '10:00')$$, '42501', null, 'non-admin cannot add slots');
update public.time_slots set label = 'changed' where id = '60000000-0000-4000-8000-000000000011';

select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000001', true);
select is((select label from public.time_slots where id = '60000000-0000-4000-8000-000000000011'), 'Settings slot A', 'non-admin slot edit changes nothing');
select is(public.admin_save_settings(10, '16:00', 'fixed', 250.50, null)->>'ok', 'true', 'admin creates the first settings');
select is((select count(*)::integer from public.settings), 1, 'admin reads settings');
select throws_ok($$update public.settings set daily_order_limit = 99$$, '42501', null, 'admin cannot bypass the settings function');
select is(public.admin_save_settings(12, '16:00', 'fixed', 0, null)->>'code', 'SETTINGS_CHANGED', 'stale save is rejected');
select is(public.admin_save_settings(0, '16:00', 'fixed', 0, null)->>'code', 'INVALID', 'zero daily limit is rejected');
select is(public.admin_save_settings(10, '16:00', 'percentage', 101, null)->>'code', 'INVALID', 'percentage above 100 is rejected');
select is((select count(*)::integer from public.time_slots where id = '60000000-0000-4000-8000-000000000013'), 1, 'admin sees inactive slots');

reset role;
-- A: copied limit. B: custom capacity. C: today's row is already fixed.
insert into public.delivery_slot_inventory values
  ('2099-02-01', '60000000-0000-4000-8000-000000000011', 10, 4),
  ('2099-02-01', '60000000-0000-4000-8000-000000000012', 3, 1),
  ((now() at time zone 'Asia/Colombo')::date, '60000000-0000-4000-8000-000000000011', 10, 0);
set local role authenticated;
select is(public.admin_save_settings(2, '18:30', 'percentage', 5, (select updated_at from public.settings))->>'ok', 'true', 'admin lowers the limit below existing orders');
reset role;
select is((select capacity from public.delivery_slot_inventory where delivery_date = '2099-02-01' and slot_id = '60000000-0000-4000-8000-000000000011'), 4, 'lowered capacity never drops below taken places');
set local role authenticated;
select is(public.admin_save_settings(20, '18:30', 'percentage', 5, (select updated_at from public.settings))->>'ok', 'true', 'admin raises the limit');
reset role;
select is((select capacity from public.delivery_slot_inventory where delivery_date = '2099-02-01' and slot_id = '60000000-0000-4000-8000-000000000011'), 20, 'raised limit opens places on dates customers already viewed');
select is((select capacity from public.delivery_slot_inventory where delivery_date = '2099-02-01' and slot_id = '60000000-0000-4000-8000-000000000012'), 3, 'custom capacity is kept');
select is((select capacity from public.delivery_slot_inventory where delivery_date = (now() at time zone 'Asia/Colombo')::date and slot_id = '60000000-0000-4000-8000-000000000011'), 10, 'past and same-day capacity is unchanged');

select * from finish();
rollback;
