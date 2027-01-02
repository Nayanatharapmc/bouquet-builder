begin;
select plan(35);

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, created_at, updated_at) values
  ('60000000-0000-4000-8000-000000000001', 'pay-founder@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now());
insert into public.admins (user_id, email, role, is_active)
values ('60000000-0000-4000-8000-000000000001', 'pay-founder@test.invalid', 'founder_admin', true);
insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available, max_stems_per_day)
values ('60000000-0000-4000-8000-000000000011', 'Payment rose', 'Rose', 'Red', 'flowers/x.jpg', 10000, true, 2);
insert into public.delivery_zones (id, name, areas, fee_minor, is_active)
values ('60000000-0000-4000-8000-000000000012', 'Payment zone', array['Test'], 2000, true);
insert into public.time_slots (id, label, start_time, end_time, is_active)
values ('60000000-0000-4000-8000-000000000013', 'Payment slot', '10:00', '12:00', true);
insert into public.settings (singleton, daily_order_limit, day_before_cutoff, service_charge_mode, service_charge_value, timezone)
values (true, 40, '16:00', 'fixed', 50, 'Asia/Colombo')
on conflict (singleton) do update set daily_order_limit = 40, service_charge_mode = 'fixed', service_charge_value = 50;
select set_config('test.day', ((now() at time zone 'Asia/Colombo')::date + 3)::text, true);

-- Two stems, so one order uses the whole daily limit. Total: 20000 + 5000 + 2000.
create function pg_temp.place(p_key text, p_method text, p_gift boolean, p_name text, p_phone text) returns jsonb language sql as $$
  select public.place_bouquet_order('[{"flowerId":"60000000-0000-4000-8000-000000000011","quantity":2}]'::jsonb, null,
    '60000000-0000-4000-8000-000000000012', current_setting('test.day')::date, '60000000-0000-4000-8000-000000000013',
    'Gift Buyer', '0771234567', 'buyer@example.test', '12 Test Road, Colombo', 'With love',
    ('60000000-0000-4000-8000-0000000001' || p_key)::uuid, '60000000-0000-4000-8000-0000000002' || p_key, 27000,
    p_method, p_gift, p_name, p_phone) $$;
create function pg_temp.field(p_key text, p_field text) returns text language sql as $$
  select to_jsonb(o)->>p_field from public.orders o where idempotency_key = ('60000000-0000-4000-8000-0000000001' || p_key)::uuid $$;
create function pg_temp.notify(p_key text, p_payment text, p_code integer, p_amount bigint) returns text language sql as $$
  select public.record_payhere_notification(pg_temp.field(p_key, 'order_number')::bigint, p_payment, p_code, p_amount, 'LKR', 'VISA', 'test') $$;
create function pg_temp.expire(p_key text) returns void language sql as $$
  update public.orders set payment_expires_at = now() - interval '1 minute' where idempotency_key = ('60000000-0000-4000-8000-0000000001' || p_key)::uuid $$;
create function pg_temp.counters() returns text language sql as $$
  select concat_ws('/', (select order_count from public.daily_order_counts where delivery_date = current_setting('test.day')::date),
    (select reserved_count from public.delivery_slot_inventory where delivery_date = current_setting('test.day')::date and slot_id = '60000000-0000-4000-8000-000000000013'),
    (select ordered_stems from public.flower_daily_limits where delivery_date = current_setting('test.day')::date and flower_id = '60000000-0000-4000-8000-000000000011')) $$;

-- Gift and payment rules
select is(pg_temp.place('01', 'cod', true, 'Loved One', '0777654321')->>'code', 'GIFT_NEEDS_ONLINE_PAYMENT', 'a gift cannot be cash on delivery');
select is(pg_temp.place('01', 'online', true, '', '0777654321')->>'code', 'INVALID_RECIPIENT', 'a gift needs a recipient name');
select is(pg_temp.place('01', 'online', true, 'Loved One', 'abc')->>'code', 'INVALID_RECIPIENT', 'a gift needs a recipient phone');
select is(pg_temp.place('01', 'card', false, null, null)->>'code', 'INVALID_PAYMENT_METHOD', 'unknown payment methods are refused');

-- A gift waits for payment while holding its place
select ok((pg_temp.place('01', 'online', true, 'Loved One', '0777654321')->>'ok')::boolean, 'an online gift order is placed');
select is(pg_temp.field('01', 'order_status'), 'awaiting_payment', 'it is not a real order before payment');
select is(pg_temp.field('01', 'recipient_name'), 'Loved One', 'the recipient is stored');
select is(pg_temp.counters(), '1/1/2', 'it holds its day, slot and stems');
select is(pg_temp.place('02', 'cod', false, null, null)->>'code', 'FLOWER_LIMIT', 'held stems cannot be sold twice');
select throws_ok($$update public.orders set order_status = 'flowers_bought' where idempotency_key = '60000000-0000-4000-8000-000000000101'$$, '23514', null, 'an unpaid order cannot be prepared');
select is((public.get_online_payment_request('60000000-0000-4000-8000-000000000201')->>'amountMinor')::integer, 27000, 'the buyer can get the amount to pay');
select is(public.get_online_payment_request('60000000-0000-4000-8000-000000000299')->>'code', 'NOT_FOUND', 'a wrong token gets nothing');

-- Notifications
select is(pg_temp.notify('01', 'P0', -2, 27000), 'not_paid', 'a declined card is recorded');
select is(pg_temp.field('01', 'payment_status'), 'awaiting_payment', 'the buyer can try again after a decline');
select is(pg_temp.notify('01', 'P1', 2, 100), 'amount_mismatch', 'a wrong amount does not pay the order');
select is(pg_temp.field('01', 'payment_status'), 'awaiting_payment', 'the order stays unpaid after a wrong amount');
select is(pg_temp.notify('01', 'P2', 2, 27000), 'paid', 'the right amount pays the order');
select is(pg_temp.field('01', 'order_status'), 'received', 'a paid order is received');
select is(pg_temp.notify('01', 'P2', 2, 27000), 'already_recorded', 'a repeated notification is ignored');
select is(pg_temp.notify('01', 'P3', 2, 27000), 'duplicate_payment', 'a second payment is flagged');
select is(pg_temp.counters(), '1/1/2', 'paying does not take a second place');

-- Cancelling a paid order flags the refund
set local role authenticated;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000001', true);
select is((select recipient_phone from public.orders where customer_name = 'Gift Buyer'), '0777654321', 'an admin can read the recipient');
select ok((public.admin_set_order_status((select id from public.orders where customer_name = 'Gift Buyer'), 'received', 'cancelled')->>'ok')::boolean, 'an admin can cancel a paid order');
select is((select payment_status from public.orders where customer_name = 'Gift Buyer'), 'refund_due', 'the cancelled order needs a refund');
select ok(public.admin_mark_order_refunded((select order_number from public.orders where customer_name = 'Gift Buyer')), 'an admin can record the refund');
reset role;
select is(pg_temp.counters(), '0/0/0', 'cancelling gives the place back');

-- An unpaid hold runs out
select ok((pg_temp.place('03', 'online', false, null, null)->>'ok')::boolean, 'an online order for the buyer is placed');
select pg_temp.expire('03');
select is(public.track_order_by_token('60000000-0000-4000-8000-000000000203')->>'paymentStatus', 'expired', 'tracking shows that the hold ran out');
select is(pg_temp.counters(), '0/0/0', 'the hold gives its place back');
select is(pg_temp.notify('03', 'P4', 2, 27000), 'paid', 'a late payment is honoured while the place is free');
select is(pg_temp.counters(), '1/1/2', 'the late payment takes the place again');

-- A late payment when somebody else has taken the stems
update public.flowers set max_stems_per_day = 4 where id = '60000000-0000-4000-8000-000000000011';
select pg_temp.place('04', 'online', false, null, null);
select pg_temp.expire('04');
select is(pg_temp.place('05', 'cod', false, null, null)->>'ok', 'true', 'checkout reuses stems from an expired hold');
select is(pg_temp.notify('04', 'P5', 2, 27000), 'refund_due', 'a late payment with no place left is flagged for refund');

set local role anon;
select throws_ok($$select public.record_payhere_notification(1, 'x', 2, 1, 'LKR', '', '')$$, '42501', null, 'visitors cannot mark orders as paid');
select throws_ok('select * from public.payment_events', '42501', null, 'visitors cannot read payment events');

select * from finish();
rollback;
