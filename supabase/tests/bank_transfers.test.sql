begin;
select plan(36);

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, created_at, updated_at) values
  ('80000000-0000-4000-8000-000000000001', 'bank-founder@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now()),
  ('80000000-0000-4000-8000-000000000002', 'bank-member@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now());
insert into public.admins (user_id, email, role, is_active)
values ('80000000-0000-4000-8000-000000000001', 'bank-founder@test.invalid', 'founder_admin', true);
insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available, max_stems_per_day)
values ('80000000-0000-4000-8000-000000000011', 'Transfer rose', 'Rose', 'Red', 'flowers/x.jpg', 10000, true, 2);
insert into public.delivery_zones (id, name, areas, fee_minor, is_active)
values ('80000000-0000-4000-8000-000000000012', 'Transfer zone', array['Test'], 2000, true);
insert into public.time_slots (id, label, start_time, end_time, is_active)
values ('80000000-0000-4000-8000-000000000013', 'Transfer slot', '10:00', '12:00', true);
insert into public.settings (singleton, daily_order_limit, day_before_cutoff, service_charge_mode, service_charge_value, timezone)
values (true, 40, '16:00', 'fixed', 50, 'Asia/Colombo')
on conflict (singleton) do update set daily_order_limit = 40, service_charge_mode = 'fixed', service_charge_value = 50;
delete from public.bank_account;
select set_config('test.day', ((now() at time zone 'Asia/Colombo')::date + 4)::text, true);

create function pg_temp.place(p_key text, p_method text, p_gift boolean) returns jsonb language sql as $$
  select public.place_bouquet_order('[{"flowerId":"80000000-0000-4000-8000-000000000011","quantity":2}]'::jsonb, null,
    '80000000-0000-4000-8000-000000000012', current_setting('test.day')::date, '80000000-0000-4000-8000-000000000013',
    'Transfer Buyer', '0771234567', 'buyer@example.test', '12 Test Road, Colombo', null,
    ('80000000-0000-4000-8000-0000000001' || p_key)::uuid, '80000000-0000-4000-8000-0000000002' || p_key, 27000,
    p_method, p_gift, case when p_gift then 'Loved One' end, case when p_gift then '0777654321' end) $$;
create function pg_temp.token(p_key text) returns text language sql as $$ select '80000000-0000-4000-8000-0000000002' || p_key $$;
create function pg_temp.receipt(p_key text, p_file text) returns text language sql as $$
  select encode(extensions.digest(convert_to(pg_temp.token(p_key), 'UTF8'), 'sha256'), 'hex') || '/80000000-0000-4000-8000-0000000003' || p_file || '.jpg' $$;
create function pg_temp.field(p_key text, p_field text) returns text language sql as $$
  select to_jsonb(o)->>p_field from public.orders o where idempotency_key = ('80000000-0000-4000-8000-0000000001' || p_key)::uuid $$;
create function pg_temp.held() returns integer language sql as $$
  select order_count from public.daily_order_counts where delivery_date = current_setting('test.day')::date $$;

-- Off until the admin adds an account
select is(pg_temp.place('01', 'bank_transfer', true)->>'code', 'PAYMENT_UNAVAILABLE', 'bank transfer is off without an account');
set local role authenticated;
select set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000002', true);
select throws_ok($$insert into public.bank_account (is_enabled, bank_name, branch, account_name, account_number) values (true, 'Evil', 'Evil', 'Evil', '99999999')$$, '42501', null, 'a non-admin cannot set the account');
select set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000001', true);
select lives_ok($$insert into public.bank_account (is_enabled, bank_name, branch, account_name, account_number) values (true, 'Test Bank', 'Colombo', 'Crelora', '0012345678')$$, 'an admin can set the account');
select set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.bank_account), 0, 'a non-admin cannot read the account');
reset role;
set local role anon;
select throws_ok('select * from public.bank_account', '42501', null, 'visitors cannot read the account directly');
reset role;

-- A gift paid by transfer
select is(pg_temp.place('01', 'bank_transfer', true)->>'ok', 'true', 'a gift can be paid by bank transfer');
select is(pg_temp.field('01', 'order_status'), 'awaiting_payment', 'it is not placed yet');
select is(pg_temp.held(), 1, 'it holds its place');
select is(public.get_bank_transfer(pg_temp.token('01'))->'account'->>'accountNumber', '0012345678', 'the buyer sees where to pay');
select is(public.get_bank_transfer(pg_temp.token('99')), null, 'a wrong token sees nothing');
select is(public.submit_transfer_receipt(pg_temp.token('01'), pg_temp.receipt('01', '01'))->>'ok', 'false', 'a receipt that was never uploaded is refused');

select set_config('test.mine', pg_temp.receipt('01', '01'), true), set_config('test.newer', pg_temp.receipt('01', '02'), true), set_config('test.other', pg_temp.receipt('99', '01'), true);
set local role anon;
select throws_ok($$insert into storage.objects (bucket_id, name) values ('payment-receipts', current_setting('test.other'))$$, '42501', null, 'nobody can upload without a matching order');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('payment-receipts', 'loose.jpg')$$, '42501', null, 'files outside an order folder are refused');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('payment-receipts', current_setting('test.mine'))$$, 'the buyer can upload a receipt');
select is((select count(*)::integer from storage.objects where bucket_id = 'payment-receipts'), 0, 'visitors cannot list receipts');
reset role;
select is(public.submit_transfer_receipt(pg_temp.token('01'), current_setting('test.mine'))->>'ok', 'true', 'the receipt is handed in');
select is(pg_temp.field('01', 'payment_status'), 'under_review', 'it waits for the admin');
select ok(public.get_bank_transfer(pg_temp.token('01'))->'account' = 'null'::jsonb, 'bank details are hidden once a receipt is in');
select throws_ok($$update public.orders set order_status = 'received' where idempotency_key = '80000000-0000-4000-8000-000000000101'$$, '23514', null, 'an unconfirmed order cannot be prepared');
select set_config('test.id', pg_temp.field('01', 'id'), true);

set local role authenticated;
select is((select count(*)::integer from storage.objects where bucket_id = 'payment-receipts'), 0, 'a non-admin cannot open receipts');
select throws_ok($$select public.admin_review_bank_transfer(current_setting('test.id')::uuid, current_setting('test.mine'), true, null)$$, '42501', null, 'a non-admin cannot confirm a payment');
select set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from storage.objects where bucket_id = 'payment-receipts'), 1, 'an admin can open receipts');
select is(public.admin_review_bank_transfer(current_setting('test.id')::uuid, current_setting('test.newer'), true, null)->>'ok', 'false', 'a receipt the admin has not seen is not confirmed');
select is(public.admin_review_bank_transfer(current_setting('test.id')::uuid, current_setting('test.mine'), false, '')->>'ok', 'false', 'turning a receipt down needs a reason');
select is(public.admin_review_bank_transfer(current_setting('test.id')::uuid, current_setting('test.mine'), false, 'The amount is wrong')->>'ok', 'true', 'an admin can ask for another receipt');
reset role;
select is(public.get_bank_transfer(pg_temp.token('01'))->>'note', 'The amount is wrong', 'the buyer sees the reason');
insert into storage.objects (bucket_id, name) values ('payment-receipts', current_setting('test.newer'));
select public.submit_transfer_receipt(pg_temp.token('01'), current_setting('test.newer'));
set local role authenticated;
select is(public.admin_review_bank_transfer(current_setting('test.id')::uuid, current_setting('test.newer'), true, null)->>'ok', 'true', 'an admin confirms the payment');
reset role;
select is(pg_temp.field('01', 'order_status') || '/' || pg_temp.field('01', 'payment_status'), 'received/paid', 'the order is now placed');
select is(pg_temp.held(), 1, 'its place is counted once');
set local role authenticated;
select public.admin_set_order_status(current_setting('test.id')::uuid, 'received', 'cancelled');
reset role;
select is(pg_temp.field('01', 'payment_status'), 'refund_due', 'cancelling a confirmed transfer needs a refund');

-- Running out of time
select is(pg_temp.place('02', 'bank_transfer', false)->>'ok', 'true', 'a normal order can be paid by transfer');
update public.orders set payment_expires_at = now() - interval '1 minute' where idempotency_key = '80000000-0000-4000-8000-000000000102';
select is(public.get_bank_transfer(pg_temp.token('02'))->>'paymentStatus', 'expired', 'an unpaid order runs out');
insert into storage.objects (bucket_id, name) values ('payment-receipts', pg_temp.receipt('02', '01'));
select is(public.submit_transfer_receipt(pg_temp.token('02'), pg_temp.receipt('02', '01'))->>'ok', 'true', 'a late receipt is accepted while the place is free');
select is(pg_temp.held(), 1, 'the late receipt takes the place again');
select is(pg_temp.place('03', 'cod', false)->>'code', 'FLOWER_LIMIT', 'an order being checked keeps its stems');
select is(pg_temp.place('04', 'cod', true)->>'code', 'GIFT_NEEDS_ONLINE_PAYMENT', 'gifts still cannot be cash on delivery');

select * from finish();
rollback;
