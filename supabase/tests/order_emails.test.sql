begin;
select plan(25);
insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, created_at, updated_at) values
  ('70000000-0000-4000-8000-000000000001', 'email-founder@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now()),
  ('70000000-0000-4000-8000-000000000002', 'email-member@test.invalid', 'authenticated', 'authenticated', '', now(), now(), now());
insert into public.admins (user_id, email, role, is_active) values ('70000000-0000-4000-8000-000000000001', 'email-founder@test.invalid', 'founder_admin', true);
delete from public.email_outbox;
insert into public.orders (id, idempotency_key, tracking_token_hash, customer_name, phone, email, address, zone_name_snapshot, delivery_date,
  slot_label_snapshot, flowers_total_minor, wrapping_service_charge_minor, delivery_fee_minor, grand_total_minor, payment_method, payment_status, order_status, payment_expires_at)
select ('70000000-0000-4000-8000-00000000001' || n)::uuid, gen_random_uuid(), encode(extensions.digest(repeat(n::text, 36), 'sha256'), 'hex'),
  'Customer', '0771234567', 'c@example.test', 'Road', 'Zone', '2099-03-01', 'Slot', 1000, 0, 0, 1000,
  case n when 1 then 'cod' else 'online' end, case n when 1 then 'unpaid_on_delivery' else 'awaiting_payment' end,
  case n when 1 then 'received' else 'awaiting_payment' end, case n when 2 then now() + interval '15 minutes' end
from generate_series(1, 2) n;

set local role authenticated;
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', true);
select throws_ok('select public.claim_order_emails(5)', '42501', null, 'admins cannot claim emails');
select throws_ok('select tracking_token from public.email_outbox', '42501', null, 'admins cannot read tracking tokens');
set local role anon;
select throws_ok($$select public.queue_order_confirmation('x')$$, '42501', null, 'visitors cannot queue emails');
select throws_ok('select status from public.email_outbox', '42501', null, 'visitors cannot read email status');

set local role service_role;
select lives_ok($$select public.queue_order_confirmation(repeat('1', 36)), public.queue_order_confirmation(repeat('2', 36))$$, 'server queues emails');
select lives_ok($$select public.queue_order_confirmation(repeat('1', 36)), public.queue_order_confirmation('unknown')$$, 'repeat and unknown requests are harmless');
reset role;
select is((select count(*)::integer from public.email_outbox), 2, 'one email per order');
set local role service_role;
select set_config('test.claim', public.claim_order_emails(5)::text, true);
select is(jsonb_array_length(current_setting('test.claim')::jsonb), 1, 'an unpaid online order is not emailed');
select is(current_setting('test.claim')::jsonb->0->>'trackingToken', repeat('1', 36), 'the claimed email carries its tracking token');
select is(public.claim_order_emails(5), '[]'::jsonb, 'an email being sent is not claimed twice');
select public.finish_order_email((current_setting('test.claim')::jsonb->0->>'id')::uuid, 'daily quota');
select is(public.claim_order_emails(5), '[]'::jsonb, 'a failed email waits before its next try');
reset role;
update public.email_outbox set next_attempt_at = now();
update public.orders set payment_status = 'paid', order_status = 'received' where id = '70000000-0000-4000-8000-000000000012';
set local role service_role;
select set_config('test.claim', public.claim_order_emails(5)::text, true);
select is(jsonb_array_length(current_setting('test.claim')::jsonb), 2, 'the failed email and the newly paid order are both due');
select public.finish_order_email((value->>'id')::uuid, null) from jsonb_array_elements(current_setting('test.claim')::jsonb);
reset role;
select is((select count(*)::integer from public.email_outbox where status = 'sent' and tracking_token is null and last_error is null), 2, 'sent emails drop their token');

set local role authenticated;
select is((select count(status)::integer from public.email_outbox), 2, 'admin sees email status');
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000002', true);
select is((select count(status)::integer from public.email_outbox), 0, 'non-admin sees no email status');
reset role;
update public.email_outbox set status = 'failed', next_attempt_at = now(), attempts = 6;
select is(public.claim_order_emails(5), '[]'::jsonb, 'sending stops after six tries');
update public.email_outbox set attempts = 1, created_at = now() - interval '3 days';
select is(public.claim_order_emails(5), '[]'::jsonb, 'old emails are not sent late');
update public.orders set paid_at = now() where id = '70000000-0000-4000-8000-000000000012';
select set_config('test.claim', public.claim_order_emails(5)::text, true);
select is(jsonb_array_length(current_setting('test.claim')::jsonb), 1, 'an order paid late still gets its email');
select is(current_setting('test.claim')::jsonb->0->>'paidOnline', 'true', 'an order paid in advance is not asked for cash');

-- A bank transfer is emailed only once an admin confirms it
delete from public.email_outbox;
insert into public.orders (id, idempotency_key, tracking_token_hash, customer_name, phone, email, address, zone_name_snapshot, delivery_date,
  slot_label_snapshot, flowers_total_minor, wrapping_service_charge_minor, delivery_fee_minor, grand_total_minor, payment_method, payment_status, order_status, payment_expires_at)
values ('70000000-0000-4000-8000-000000000013', gen_random_uuid(), encode(extensions.digest(repeat('3', 36), 'sha256'), 'hex'),
  'Customer', '0771234567', 'c@example.test', 'Road', 'Zone', '2099-03-01', 'Slot', 1000, 0, 0, 1000, 'bank_transfer', 'awaiting_payment', 'awaiting_payment', now() + interval '3 hours');
select public.queue_order_confirmation(repeat('3', 36));
select is(public.claim_order_emails(5), '[]'::jsonb, 'a transfer without a receipt is not emailed');
update public.orders set payment_status = 'under_review', receipt_path = 'a/b.jpg', receipt_uploaded_at = now(), payment_expires_at = 'infinity' where id = '70000000-0000-4000-8000-000000000013';
select is(public.claim_order_emails(5), '[]'::jsonb, 'a receipt waiting for an admin is not emailed');
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', true);
select public.admin_review_bank_transfer('70000000-0000-4000-8000-000000000013', 'a/b.jpg', false, 'Wrong amount');
select is(public.claim_order_emails(5), '[]'::jsonb, 'a refused receipt is not emailed');
update public.orders set payment_status = 'under_review', payment_expires_at = 'infinity' where id = '70000000-0000-4000-8000-000000000013';
update public.email_outbox set created_at = now() - interval '3 days';
select is(public.admin_review_bank_transfer('70000000-0000-4000-8000-000000000013', 'a/b.jpg', true, null)->>'ok', 'true', 'an admin confirms the transfer');
select set_config('test.claim', public.claim_order_emails(5)::text, true);
select is(jsonb_array_length(current_setting('test.claim')::jsonb), 1, 'a confirmed transfer is emailed, even days after the order');
select is(current_setting('test.claim')::jsonb->0->>'paidOnline', 'true', 'its email asks for no cash');
select * from finish();
rollback;
