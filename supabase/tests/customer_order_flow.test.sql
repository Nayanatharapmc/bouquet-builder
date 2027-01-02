begin;
select plan(16);

insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available, max_stems_per_day)
values ('40000000-0000-4000-8000-000000000001', 'Order test rose', 'Rose', 'Blush', 'flowers/order-test.jpg', 10000, true, 2);
insert into public.wrapping_options (id, name, photo_path, price_minor, is_active)
values ('40000000-0000-4000-8000-000000000002', 'Order test wrap', 'wrapping/order-test.jpg', 3000, true);
insert into public.delivery_zones (id, name, areas, fee_minor, is_active)
values ('40000000-0000-4000-8000-000000000003', 'Order test zone', array['Test area'], 2000, true);
insert into public.time_slots (id, label, start_time, end_time, is_active)
values ('40000000-0000-4000-8000-000000000004', 'Test delivery slot', '10:00', '12:00', true);
insert into public.settings (singleton, daily_order_limit, day_before_cutoff, service_charge_mode, service_charge_value, timezone)
values (true, 40, '16:00', 'fixed', 50, 'Asia/Colombo')
on conflict (singleton) do update set daily_order_limit = 40, day_before_cutoff = '16:00', service_charge_mode = 'fixed', service_charge_value = 50;

select is((public.quote_bouquet('[{"flowerId":"40000000-0000-4000-8000-000000000001","quantity":2}]'::jsonb,
  '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003')->>'grandTotalMinor')::integer,
  30000, 'server quote uses current flower, wrapping, service, and delivery prices');

select set_config('test.delivery_date', ((now() at time zone 'Asia/Colombo')::date + 2)::text, true);
select is((select count(*)::integer from jsonb_array_elements(public.get_available_delivery_slots(current_setting('test.delivery_date')::date)->'slots') as slot(value)
  where slot.value->>'id' = '40000000-0000-4000-8000-000000000004'), 1,
  'active slot is available when capacity remains');

set local role anon;
select set_config('test.order_result', public.place_bouquet_order(
  '[{"flowerId":"40000000-0000-4000-8000-000000000001","quantity":2}]'::jsonb,
  '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003',
  current_setting('test.delivery_date')::date, '40000000-0000-4000-8000-000000000004',
  'Test Customer', '0771234567', 'customer@example.test', '12 Test Road, Colombo', 'All the best!',
  '40000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000006', 29000
)::text, true);
select is(current_setting('test.order_result')::jsonb->>'code', 'PRICE_CHANGED', 'changed totals require customer confirmation before placing order');

select set_config('test.order_result', public.place_bouquet_order(
  '[{"flowerId":"40000000-0000-4000-8000-000000000001","quantity":2}]'::jsonb,
  '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003',
  current_setting('test.delivery_date')::date, '40000000-0000-4000-8000-000000000004',
  'Test Customer', '0771234567', 'customer@example.test', '12 Test Road, Colombo', 'All the best!',
  '40000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000006', 30000
)::text, true);
reset role;
select ok((current_setting('test.order_result')::jsonb->>'ok')::boolean, 'anonymous checkout creates an order through the restricted RPC');
select is((select count(*)::integer from public.orders where idempotency_key = '40000000-0000-4000-8000-000000000005'), 1, 'order is stored once');
select is((select count(*)::integer from public.order_items oi join public.orders o on o.id = oi.order_id where o.idempotency_key = '40000000-0000-4000-8000-000000000005' and oi.flower_name_snapshot = 'Order test rose' and oi.unit_price_minor = 10000 and oi.quantity = 2), 1, 'order items keep the flower and price snapshot');
select is((select wrapping_name_snapshot from public.orders where idempotency_key = '40000000-0000-4000-8000-000000000005'), 'Order test wrap', 'order keeps the wrapping name snapshot');
select is((select wrapping_price_minor + service_charge_minor from public.orders where idempotency_key = '40000000-0000-4000-8000-000000000005'), 8000, 'wrapping and service charges are snapshotted separately');
select is((select order_count from public.daily_order_counts where delivery_date = current_setting('test.delivery_date')::date), 1, 'daily order count increments once');
select is((select reserved_count from public.delivery_slot_inventory where delivery_date = current_setting('test.delivery_date')::date and slot_id = '40000000-0000-4000-8000-000000000004'), 1, 'slot capacity increments once');
select is((select ordered_stems from public.flower_daily_limits where delivery_date = current_setting('test.delivery_date')::date and flower_id = '40000000-0000-4000-8000-000000000001'), 2, 'per-flower daily limit increments by selected stems');
select ok(public.track_order_by_number((current_setting('test.order_result')::jsonb->>'orderNumber')::bigint, '0771234567') is not null, 'matching order number and phone can track the order');
select set_config('test.order_replay', public.place_bouquet_order(
  '[{"flowerId":"40000000-0000-4000-8000-000000000001","quantity":2}]'::jsonb,
  '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003',
  current_setting('test.delivery_date')::date, '40000000-0000-4000-8000-000000000004',
  'Test Customer', '0771234567', 'customer@example.test', '12 Test Road, Colombo', 'All the best!',
  '40000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000006', 30000
)::text, true);
select is((current_setting('test.order_replay')::jsonb->>'orderNumber')::bigint, (current_setting('test.order_result')::jsonb->>'orderNumber')::bigint, 'idempotent checkout retry returns the original order');
select is((current_setting('test.order_replay')::jsonb->'quote'->>'grandTotalMinor')::integer, 30000, 'idempotent retry returns the saved price snapshot');
select is((public.place_bouquet_order(
  '[{"flowerId":"40000000-0000-4000-8000-000000000001","quantity":2}]'::jsonb,
  '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003',
  current_setting('test.delivery_date')::date, '40000000-0000-4000-8000-000000000004',
  'Test Customer', '0771234567', 'customer@example.test', '12 Test Road, Colombo', 'All the best!',
  '40000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000008', 30000
)->>'code'), 'FLOWER_LIMIT', 'per-flower stem limit blocks a second over-limit order');
select is((select order_count from public.daily_order_counts where delivery_date = current_setting('test.delivery_date')::date), 1, 'rejected over-limit order changes no daily counters');

select * from finish();
rollback;
