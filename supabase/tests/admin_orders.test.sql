begin;
select plan(20);

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, created_at, updated_at) values
  ('50000000-0000-4000-8000-000000000001', 'orders-founder@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now()),
  ('50000000-0000-4000-8000-000000000002', 'orders-member@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now());
insert into public.admins (user_id, email, role, is_active)
values ('50000000-0000-4000-8000-000000000001', 'orders-founder@test.invalid', 'founder_admin', true);
insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available, max_stems_per_day)
values ('50000000-0000-4000-8000-000000000011', 'Admin order rose', 'Rose', 'Red', 'flowers/x.jpg', 10000, true, 10);
insert into public.time_slots (id, label, start_time, end_time, is_active)
values ('50000000-0000-4000-8000-000000000012', 'Admin order slot', '10:00', '12:00', true);
insert into public.orders (id, idempotency_key, tracking_token_hash, customer_name, phone, email, address, zone_name_snapshot,
  delivery_date, slot_id, slot_label_snapshot, flowers_total_minor, wrapping_service_charge_minor, delivery_fee_minor, grand_total_minor) values
  ('50000000-0000-4000-8000-000000000021', gen_random_uuid(), 'admin-orders-a', 'A', '0771234567', 'a@example.test', 'Road A', 'Zone', '2099-01-05', '50000000-0000-4000-8000-000000000012', 'Slot', 40000, 0, 0, 40000),
  ('50000000-0000-4000-8000-000000000022', gen_random_uuid(), 'admin-orders-b', 'B', '0771234567', 'b@example.test', 'Road B', 'Zone', '2099-01-05', '50000000-0000-4000-8000-000000000012', 'Slot', 30000, 0, 0, 30000);
insert into public.order_items (order_id, flower_id, flower_name_snapshot, flower_colour_snapshot, flower_type_snapshot, quantity, unit_price_minor, line_total_minor) values
  ('50000000-0000-4000-8000-000000000021', '50000000-0000-4000-8000-000000000011', 'Admin order rose', 'Red', 'Rose', 4, 10000, 40000),
  ('50000000-0000-4000-8000-000000000022', '50000000-0000-4000-8000-000000000011', 'Admin order rose', 'Red', 'Rose', 3, 10000, 30000);
insert into public.daily_order_counts values ('2099-01-05', 2);
insert into public.delivery_slot_inventory values ('2099-01-05', '50000000-0000-4000-8000-000000000012', 5, 2);
insert into public.flower_daily_limits values ('2099-01-05', '50000000-0000-4000-8000-000000000011', 10, 7);

set local role anon;
select throws_ok('select id from public.orders', '42501', null, 'anonymous visitors cannot read orders');
select throws_ok($$select public.admin_set_order_status('50000000-0000-4000-8000-000000000021', 'received', 'cancelled')$$, '42501', null, 'anonymous visitors cannot change status');
select throws_ok($$select * from public.admin_shopping_list('2099-01-05')$$, '42501', null, 'anonymous visitors cannot read the shopping list');

set local role authenticated;
select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000002', true);
select is((select count(id)::integer from public.orders), 0, 'non-admin sees no orders');
select is((select count(*)::integer from public.order_items), 0, 'non-admin sees no order items');
select is((select count(*)::integer from public.admin_shopping_list('2099-01-05')), 0, 'non-admin shopping list is empty');
select throws_ok($$select public.admin_set_order_status('50000000-0000-4000-8000-000000000021', 'received', 'flowers_bought')$$, '42501', null, 'non-admin cannot change status');

select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000001', true);
select is((select count(id)::integer from public.orders where delivery_date = '2099-01-05'), 2, 'admin reads orders');
select throws_ok('select tracking_token_hash from public.orders', '42501', null, 'admin cannot read tracking secrets');
select throws_ok($$update public.orders set order_status = 'delivered'$$, '42501', null, 'admin cannot bypass the status function');
select is(public.admin_set_order_status('50000000-0000-4000-8000-000000000021', 'received', 'delivered')->>'code', 'INVALID_TRANSITION', 'steps cannot be skipped');
select is(public.admin_set_order_status('50000000-0000-4000-8000-000000000021', 'received', 'flowers_bought')->>'ok', 'true', 'order moves to the next step');
select is(public.admin_set_order_status('50000000-0000-4000-8000-000000000021', 'received', 'flowers_bought')->>'code', 'STATUS_CHANGED', 'stale update is rejected');
select is(public.admin_set_order_status('50000000-0000-4000-8000-000000000021', 'flowers_bought', 'cancelled')->>'code', 'INVALID_TRANSITION', 'cannot cancel after flowers are bought');
select results_eq($$select total_stems, stems_to_buy, order_count from public.admin_shopping_list('2099-01-05')$$, $$values (7::bigint, 3::bigint, 2::bigint)$$, 'shopping list separates stems still to buy');
select is(public.admin_set_order_status('50000000-0000-4000-8000-000000000022', 'received', 'cancelled')->>'ok', 'true', 'received order can be cancelled');
select results_eq($$select total_stems, stems_to_buy, order_count from public.admin_shopping_list('2099-01-05')$$, $$values (4::bigint, 0::bigint, 1::bigint)$$, 'cancelled orders leave the shopping list');

reset role;
select is((select order_count from public.daily_order_counts where delivery_date = '2099-01-05'), 1, 'cancelling frees the daily place');
select is((select reserved_count from public.delivery_slot_inventory where delivery_date = '2099-01-05'), 1, 'cancelling frees the slot place');
select is((select ordered_stems from public.flower_daily_limits where delivery_date = '2099-01-05'), 4, 'cancelling frees the flower stems');

select * from finish();
rollback;
