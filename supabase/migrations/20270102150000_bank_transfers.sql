-- Payment by bank transfer. The customer transfers the money, uploads the
-- receipt, and the order is placed only when an admin confirms the payment.
alter table public.orders drop constraint orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check
  check (payment_method in ('cod', 'online', 'bank_transfer'));
alter table public.orders drop constraint orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('unpaid_on_delivery', 'awaiting_payment', 'under_review', 'paid', 'expired', 'refund_due', 'refunded', 'chargedback'));
alter table public.orders drop constraint orders_gift_recipient_check;
alter table public.orders add constraint orders_gift_recipient_check check (
  (is_gift and recipient_name is not null and recipient_phone is not null and payment_method <> 'cod')
  or (not is_gift and recipient_name is null and recipient_phone is null));
alter table public.orders
  add column receipt_path text,
  add column receipt_uploaded_at timestamptz,
  add column payment_note text;
grant select (receipt_path, receipt_uploaded_at, payment_note) on public.orders to authenticated;
create index orders_receipts_to_check_idx on public.orders (receipt_uploaded_at) where payment_status = 'under_review';

-- The account customers pay into. They see it only on their own unpaid order.
create table public.bank_account (
  singleton boolean primary key default true check (singleton),
  is_enabled boolean not null default false,
  bank_name text not null check (length(btrim(bank_name)) between 2 and 80),
  branch text not null check (length(btrim(branch)) between 2 and 80),
  account_name text not null check (length(btrim(account_name)) between 2 and 120),
  account_number text not null check (account_number ~ '^[0-9]{5,20}$'),
  updated_at timestamptz not null default now()
);
create trigger bank_account_set_updated_at before update on public.bank_account
for each row execute function private.set_updated_at();
alter table public.bank_account enable row level security;
revoke all on public.bank_account from public, anon, authenticated;
grant select, insert, update on public.bank_account to authenticated;
create policy "Active admins can read the bank account"
  on public.bank_account for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can add the bank account"
  on public.bank_account for insert to authenticated with check ((select private.is_active_admin()));
create policy "Active admins can edit the bank account"
  on public.bank_account for update to authenticated
  using ((select private.is_active_admin())) with check ((select private.is_active_admin()));

create function public.bank_transfer_available()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_enabled from public.bank_account where singleton), false);
$$;
revoke all on function public.bank_transfer_available() from public;
grant execute on function public.bank_transfer_available() to anon, authenticated;

-- Same rule as before, now for every order that is paid for in advance.
create or replace function private.guard_order_payment()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.payment_method <> 'cod' and new.order_status is distinct from old.order_status then
    if new.order_status not in ('awaiting_payment', 'cancelled')
      and old.order_status in ('awaiting_payment', 'cancelled') and new.payment_status <> 'paid' then
      raise exception 'This order has not been paid for yet.' using errcode = 'check_violation';
    end if;
    if new.order_status = 'cancelled' and new.payment_status = 'paid' then
      new.payment_status := 'refund_due';
    end if;
  end if;
  return new;
end;
$$;

-- Receipts show bank details, so the bucket is private. A customer can only add
-- files to the folder named after the hash of their own order's secret token,
-- and can never read, replace or delete any. Only admins can open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts', 'payment-receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create function public.can_upload_receipt(p_object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_object_name ~ '^[0-9a-f]{64}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'
    and exists (select 1 from public.orders o
      where o.tracking_token_hash = split_part(p_object_name, '/', 1)
        and o.payment_method = 'bank_transfer' and o.payment_status in ('awaiting_payment', 'under_review', 'expired'))
    and (select count(*) from storage.objects s where s.bucket_id = 'payment-receipts'
      and s.name like split_part(p_object_name, '/', 1) || '/%') < 10;
$$;
revoke all on function public.can_upload_receipt(text) from public;
grant execute on function public.can_upload_receipt(text) to anon, authenticated;
create policy "Customers can upload a receipt for their own order"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'payment-receipts' and public.can_upload_receipt(name));
create policy "Active admins can open payment receipts"
  on storage.objects for select to authenticated
  using (bucket_id = 'payment-receipts' and (select private.is_active_admin()));

-- Checkout, with bank transfer as a third way to pay. It holds the place for
-- 3 hours, and then for as long as the receipt is waiting to be checked.
create or replace function public.place_bouquet_order(
  p_items jsonb, p_wrapping_id uuid, p_zone_id uuid, p_delivery_date date, p_slot_id uuid,
  p_customer_name text, p_phone text, p_email text, p_address text, p_card_message text,
  p_idempotency_key uuid, p_tracking_token text, p_expected_total_minor bigint,
  p_payment_method text default 'cod', p_is_gift boolean default false,
  p_recipient_name text default null, p_recipient_phone text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  app_settings public.settings%rowtype;
  zone public.delivery_zones%rowtype;
  slot public.time_slots%rowtype;
  existing public.orders%rowtype;
  quote jsonb;
  line jsonb;
  flower public.flowers%rowtype;
  count_row public.daily_order_counts%rowtype;
  inventory public.delivery_slot_inventory%rowtype;
  limit_row public.flower_daily_limits%rowtype;
  order_id uuid;
  order_no bigint;
  current_total bigint;
  today_local date := (now() at time zone 'Asia/Colombo')::date;
  pays_first boolean := coalesce(p_payment_method, '') in ('online', 'bank_transfer');
begin
  if p_idempotency_key is null or p_tracking_token is null or length(p_tracking_token) < 32 or length(p_tracking_token) > 128 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_REQUEST', 'message', 'Refresh checkout and try again.');
  end if;
  select * into existing from public.orders where idempotency_key = p_idempotency_key;
  if found then
    if existing.tracking_token_hash <> encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex') then
      return jsonb_build_object('ok', false, 'code', 'DUPLICATE_KEY', 'message', 'This checkout has already been submitted.');
    end if;
    return jsonb_build_object('ok', true, 'orderNumber', existing.order_number,
      'grandTotalMinor', existing.grand_total_minor, 'deliveryDate', existing.delivery_date,
      'slotLabel', existing.slot_label_snapshot, 'paymentMethod', existing.payment_method, 'replayed', true,
      'quote', jsonb_build_object('ok', true,
        'lineItems', (select coalesce(jsonb_agg(jsonb_build_object('flowerId', oi.flower_id,
          'name', oi.flower_name_snapshot, 'colour', oi.flower_colour_snapshot,
          'flowerType', oi.flower_type_snapshot, 'quantity', oi.quantity,
          'unitPriceMinor', oi.unit_price_minor, 'lineTotalMinor', oi.line_total_minor)), '[]'::jsonb)
          from public.order_items oi where oi.order_id = existing.id),
        'flowersTotalMinor', existing.flowers_total_minor, 'wrappingPriceMinor', existing.wrapping_price_minor,
        'serviceChargeMinor', existing.service_charge_minor, 'wrappingServiceChargeMinor', existing.wrapping_service_charge_minor,
        'deliveryFeeMinor', existing.delivery_fee_minor, 'grandTotalMinor', existing.grand_total_minor,
        'zoneName', existing.zone_name_snapshot, 'wrappingName', existing.wrapping_name_snapshot));
  end if;
  if coalesce(length(btrim(p_customer_name)), 0) not between 2 and 120
    or coalesce(length(btrim(p_address)), 0) not between 8 and 500
    or coalesce(length(p_email), 0) > 254
    or coalesce(p_email, '') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    or coalesce(p_phone, '') !~ '^\+?[0-9]{9,15}$'
    or length(coalesce(p_card_message, '')) > 300
    or p_delivery_date is null or p_slot_id is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_DETAILS', 'message', 'Check your contact and delivery details.');
  end if;
  if coalesce(p_payment_method, '') not in ('cod', 'online', 'bank_transfer') or p_is_gift is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_PAYMENT_METHOD', 'message', 'Choose how you would like to pay.');
  end if;
  if p_payment_method = 'bank_transfer' and not public.bank_transfer_available() then
    return jsonb_build_object('ok', false, 'code', 'PAYMENT_UNAVAILABLE', 'message', 'Bank transfer isn’t available right now. Please choose another way to pay.');
  end if;
  if p_is_gift and not pays_first then
    return jsonb_build_object('ok', false, 'code', 'GIFT_NEEDS_ONLINE_PAYMENT', 'message', 'Gifts are paid for before delivery, so the person receiving the flowers is never asked to pay.');
  end if;
  if p_is_gift and (coalesce(length(btrim(p_recipient_name)), 0) not between 2 and 120
    or coalesce(p_recipient_phone, '') !~ '^\+?[0-9]{9,15}$') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_RECIPIENT', 'message', 'Add the name and phone number of the person receiving the flowers.');
  end if;
  select * into app_settings from public.settings where singleton = true for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'STORE_NOT_CONFIGURED', 'message', 'Ordering is not available yet. Please try again later.'); end if;
  if p_delivery_date < today_local + 1 or p_delivery_date > today_local + 60 then
    return jsonb_build_object('ok', false, 'code', 'DATE_UNAVAILABLE', 'message', 'Choose a delivery date within the next 60 days.');
  end if;
  if p_delivery_date = today_local + 1 and (now() at time zone 'Asia/Colombo')::time >= app_settings.day_before_cutoff then
    return jsonb_build_object('ok', false, 'code', 'CUTOFF_PASSED', 'message', 'The cut-off for tomorrow has passed. Choose another date.');
  end if;
  select * into slot from public.time_slots where id = p_slot_id and is_active for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'SLOT_UNAVAILABLE', 'message', 'That delivery time is no longer available.'); end if;
  select * into zone from public.delivery_zones where id = p_zone_id and is_active for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'ZONE_UNAVAILABLE', 'message', 'That delivery zone is no longer available.'); end if;
  quote := private.bouquet_quote(p_items, p_wrapping_id, p_zone_id);
  if not coalesce((quote->>'ok')::boolean, false) then return quote; end if;
  -- Re-read after the quote lock so the zone snapshot matches the fee used.
  select * into zone from public.delivery_zones where id = p_zone_id and is_active for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'ZONE_UNAVAILABLE', 'message', 'That delivery zone is no longer available.'); end if;
  current_total := (quote->>'grandTotalMinor')::bigint;
  if p_expected_total_minor is null or p_expected_total_minor <> current_total then
    return jsonb_build_object('ok', false, 'code', 'PRICE_CHANGED', 'message', 'A price changed. Review the updated total and place your order again.', 'quote', quote);
  end if;

  -- Give back the places held by customers who never finished paying.
  perform private.release_expired_holds(p_delivery_date);
  insert into public.daily_order_counts (delivery_date, order_count) values (p_delivery_date, 0)
    on conflict (delivery_date) do nothing;
  select * into count_row from public.daily_order_counts where delivery_date = p_delivery_date for update;
  if count_row.order_count >= app_settings.daily_order_limit then
    return jsonb_build_object('ok', false, 'code', 'DAILY_LIMIT', 'message', 'That delivery date has reached its order limit. Choose another date.');
  end if;
  insert into public.delivery_slot_inventory (delivery_date, slot_id, capacity, reserved_count)
    values (p_delivery_date, p_slot_id, app_settings.daily_order_limit, 0)
    on conflict (delivery_date, slot_id) do nothing;
  select * into inventory from public.delivery_slot_inventory
    where delivery_date = p_delivery_date and slot_id = p_slot_id for update;
  if inventory.reserved_count >= inventory.capacity then
    return jsonb_build_object('ok', false, 'code', 'SLOT_FULL', 'message', 'That delivery time has just filled. Choose another time.');
  end if;

  -- Lock and validate flower limits in stable order before changing any counts.
  for line in select value from jsonb_array_elements(quote->'lineItems') order by value->>'flowerId' loop
    select * into flower from public.flowers where id = (line->>'flowerId')::uuid for share;
    if flower.max_stems_per_day is not null then
      insert into public.flower_daily_limits (delivery_date, flower_id, max_stems, ordered_stems)
        values (p_delivery_date, flower.id, flower.max_stems_per_day, 0)
        on conflict (delivery_date, flower_id) do nothing;
      select * into limit_row from public.flower_daily_limits
        where delivery_date = p_delivery_date and flower_id = flower.id for update;
      if limit_row.ordered_stems > flower.max_stems_per_day
        or limit_row.ordered_stems + (line->>'quantity')::integer > flower.max_stems_per_day then
        return jsonb_build_object('ok', false, 'code', 'FLOWER_LIMIT', 'message', 'There are not enough ' || flower.name || ' stems left for that date.');
      end if;
    end if;
  end loop;

  for line in select value from jsonb_array_elements(quote->'lineItems') order by value->>'flowerId' loop
    select * into flower from public.flowers where id = (line->>'flowerId')::uuid;
    if flower.max_stems_per_day is not null then
      update public.flower_daily_limits set max_stems = flower.max_stems_per_day,
        ordered_stems = ordered_stems + (line->>'quantity')::integer
      where delivery_date = p_delivery_date and flower_id = flower.id;
    end if;
  end loop;
  update public.daily_order_counts set order_count = order_count + 1 where delivery_date = p_delivery_date;
  update public.delivery_slot_inventory set reserved_count = reserved_count + 1
    where delivery_date = p_delivery_date and slot_id = p_slot_id;

  insert into public.orders (idempotency_key, tracking_token_hash, customer_name, phone, email, address,
    zone_id, zone_name_snapshot, delivery_date, slot_id, slot_label_snapshot, card_message,
    wrapping_name_snapshot, wrapping_price_minor, service_charge_minor,
    flowers_total_minor, wrapping_service_charge_minor, delivery_fee_minor, grand_total_minor,
    payment_method, payment_status, order_status, payment_expires_at,
    is_gift, recipient_name, recipient_phone)
  values (p_idempotency_key, encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex'),
    btrim(p_customer_name), btrim(p_phone), lower(btrim(p_email)), btrim(p_address),
    zone.id, zone.name, p_delivery_date, slot.id, slot.label, nullif(btrim(coalesce(p_card_message, '')), ''), quote->>'wrappingName',
    (quote->>'wrappingPriceMinor')::integer, (quote->>'serviceChargeMinor')::integer,
    (quote->>'flowersTotalMinor')::integer, (quote->>'wrappingServiceChargeMinor')::integer,
    zone.fee_minor, current_total::integer,
    p_payment_method,
    case when pays_first then 'awaiting_payment' else 'unpaid_on_delivery' end,
    case when pays_first then 'awaiting_payment' else 'received' end,
    case p_payment_method when 'online' then now() + interval '15 minutes' when 'bank_transfer' then now() + interval '3 hours' end,
    p_is_gift,
    case when p_is_gift then btrim(p_recipient_name) end,
    case when p_is_gift then btrim(p_recipient_phone) end)
  returning id, order_number into order_id, order_no;
  insert into public.order_items (order_id, flower_id, flower_name_snapshot, flower_colour_snapshot,
    flower_type_snapshot, quantity, unit_price_minor, line_total_minor)
  select order_id, (value->>'flowerId')::uuid, value->>'name', value->>'colour', value->>'flowerType',
    (value->>'quantity')::integer, (value->>'unitPriceMinor')::integer, (value->>'lineTotalMinor')::integer
  from jsonb_array_elements(quote->'lineItems');
  return jsonb_build_object('ok', true, 'orderNumber', order_no, 'grandTotalMinor', current_total,
    'deliveryDate', p_delivery_date, 'slotLabel', slot.label, 'paymentMethod', p_payment_method, 'replayed', false, 'quote', quote);
end;
$$;

create function public.get_bank_transfer(p_tracking_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  account public.bank_account%rowtype;
  token_hash text;
begin
  if p_tracking_token is null or length(p_tracking_token) not between 32 and 128 then return null; end if;
  token_hash := encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex');
  perform private.release_expired_holds(x.delivery_date) from public.orders x
    where x.tracking_token_hash = token_hash and x.order_status = 'awaiting_payment' and x.payment_expires_at <= now();
  select * into o from public.orders where tracking_token_hash = token_hash and payment_method = 'bank_transfer';
  if not found then return null; end if;
  if o.payment_status = 'awaiting_payment' then select * into account from public.bank_account where singleton; end if;
  return jsonb_build_object('orderNumber', o.order_number, 'amountMinor', o.grand_total_minor,
    'paymentStatus', o.payment_status, 'orderStatus', o.order_status, 'note', o.payment_note,
    'deliveryDate', o.delivery_date, 'slotLabel', o.slot_label_snapshot,
    'expiresAt', case when o.payment_status = 'awaiting_payment' then o.payment_expires_at end,
    'account', case when account.singleton then jsonb_build_object('bankName', account.bank_name, 'branch', account.branch,
      'accountName', account.account_name, 'accountNumber', account.account_number) end);
end;
$$;
revoke all on function public.get_bank_transfer(text) from public;
grant execute on function public.get_bank_transfer(text) to anon, authenticated;

create function public.submit_transfer_receipt(p_tracking_token text, p_receipt_path text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  token_hash text;
begin
  if p_tracking_token is null or length(p_tracking_token) not between 32 and 128 then
    return jsonb_build_object('ok', false, 'message', 'We couldn’t find that order.');
  end if;
  token_hash := encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex');
  select * into o from public.orders where tracking_token_hash = token_hash and payment_method = 'bank_transfer' for update;
  if not found then return jsonb_build_object('ok', false, 'message', 'We couldn’t find that order.'); end if;
  if o.payment_status not in ('awaiting_payment', 'under_review', 'expired') then
    return jsonb_build_object('ok', false, 'message', 'This order is no longer waiting for a receipt.');
  end if;
  if p_receipt_path is null or split_part(p_receipt_path, '/', 1) <> token_hash
    or not exists (select 1 from storage.objects where bucket_id = 'payment-receipts' and name = p_receipt_path) then
    return jsonb_build_object('ok', false, 'message', 'The receipt didn’t upload. Please try again.');
  end if;
  -- The customer may have paid in time but sent the receipt late.
  if o.payment_status = 'expired' and not private.reclaim_capacity(o) then
    return jsonb_build_object('ok', false, 'message', 'That delivery time is no longer free. If you have already paid, please contact us and quote your order number.');
  end if;
  update public.orders set payment_status = 'under_review', order_status = 'awaiting_payment', payment_expires_at = 'infinity',
    receipt_path = p_receipt_path, receipt_uploaded_at = now(), payment_note = null where id = o.id;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.submit_transfer_receipt(text, text) from public;
grant execute on function public.submit_transfer_receipt(text, text) to anon, authenticated;

-- p_receipt_path is the receipt the admin was looking at, so a newer upload is
-- never confirmed or turned down unseen.
create function public.admin_review_bank_transfer(p_order_id uuid, p_receipt_path text, p_approve boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
begin
  if not private.is_active_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.payment_status <> 'under_review' or o.receipt_path is distinct from p_receipt_path then
    return jsonb_build_object('ok', false, 'message', 'This receipt changed or was already checked. Reload the page and try again.');
  end if;
  if p_approve is true then
    update public.orders set payment_status = 'paid', order_status = 'received', paid_at = now(), payment_note = null where id = o.id;
  elsif p_approve is false and length(btrim(coalesce(p_note, ''))) between 3 and 300 then
    update public.orders set payment_status = 'awaiting_payment', payment_expires_at = now() + interval '3 hours',
      payment_note = btrim(p_note) where id = o.id;
  else
    return jsonb_build_object('ok', false, 'message', 'Tell the customer what is wrong with the receipt, in up to 300 characters.');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.admin_review_bank_transfer(uuid, text, boolean, text) from public, anon;
grant execute on function public.admin_review_bank_transfer(uuid, text, boolean, text) to authenticated;
