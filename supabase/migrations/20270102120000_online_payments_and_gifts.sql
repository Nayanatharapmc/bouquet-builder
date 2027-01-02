-- Online payment (PayHere) and gift delivery.
-- An online order holds its delivery place and stems for 15 minutes while the
-- customer pays. It becomes a real order only when PayHere confirms the payment.
alter table public.orders drop constraint orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check
  check (payment_method in ('cod', 'online'));
alter table public.orders drop constraint orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('unpaid_on_delivery', 'awaiting_payment', 'paid', 'expired', 'refund_due', 'refunded', 'chargedback'));
alter table public.orders drop constraint orders_order_status_check;
alter table public.orders add constraint orders_order_status_check
  check (order_status in ('awaiting_payment', 'received', 'flowers_bought', 'bouquet_made', 'out_for_delivery', 'delivered', 'cancelled'));

alter table public.orders
  add column is_gift boolean not null default false,
  add column recipient_name text,
  add column recipient_phone text,
  add column payment_expires_at timestamptz,
  add column paid_at timestamptz,
  add constraint orders_gift_recipient_check check (
    (is_gift and recipient_name is not null and recipient_phone is not null and payment_method = 'online')
    or (not is_gift and recipient_name is null and recipient_phone is null)),
  add constraint orders_online_hold_check check (payment_method = 'cod' or payment_expires_at is not null);

create index orders_expiring_holds_idx on public.orders (delivery_date, payment_expires_at)
  where order_status = 'awaiting_payment';

-- Row access still depends on the admin policies; these only expose the columns.
grant select (is_gift, recipient_name, recipient_phone, payment_expires_at, paid_at)
  on public.orders to authenticated;

-- One row per distinct notification, so a repeated notification changes nothing.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null default 'payhere' check (provider = 'payhere'),
  provider_payment_id text not null default '',
  status_code integer not null,
  amount_minor bigint not null,
  currency text not null,
  method text,
  status_message text,
  outcome text not null check (outcome in ('paid', 'refund_due', 'duplicate_payment', 'amount_mismatch', 'chargedback', 'pending', 'not_paid')),
  created_at timestamptz not null default now(),
  unique (provider, order_id, provider_payment_id, status_code)
);
alter table public.payment_events enable row level security;
revoke all on public.payment_events from public, anon, authenticated;
grant select on public.payment_events to authenticated;
create policy "Active admins can read payment events"
  on public.payment_events for select to authenticated using ((select private.is_active_admin()));

-- Whatever changes an order's status, an unpaid online order can never be
-- prepared, and cancelling a paid one flags the money that has to go back.
create function private.guard_order_payment()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.payment_method = 'online' and new.order_status is distinct from old.order_status then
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
revoke all on function private.guard_order_payment() from public, anon, authenticated;
create trigger orders_guard_payment before update of order_status on public.orders
for each row execute function private.guard_order_payment();

-- Cancels online orders whose payment time ran out and gives back their places.
-- It skips orders another transaction has locked, so it never waits for an order
-- while holding the daily counter and cannot deadlock with checkout or the admin.
create function private.release_expired_holds(p_delivery_date date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  hold public.orders%rowtype;
begin
  if not exists (select 1 from public.orders where delivery_date = p_delivery_date
    and order_status = 'awaiting_payment' and payment_expires_at <= now()) then return; end if;
  perform 1 from public.daily_order_counts where delivery_date = p_delivery_date for update;
  for hold in select * from public.orders where delivery_date = p_delivery_date
    and order_status = 'awaiting_payment' and payment_expires_at <= now()
    order by id for update skip locked loop
    update public.orders set order_status = 'cancelled', payment_status = 'expired' where id = hold.id;
    perform private.release_order_capacity(hold.id);
  end loop;
end;
$$;
revoke all on function private.release_expired_holds(date) from public, anon, authenticated;

-- Used when a payment arrives after its hold ran out: take the place again if
-- it is still free. Returns false, changing nothing, when it is not.
create function private.reclaim_capacity(p_order public.orders)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  daily_limit integer;
begin
  if p_order.delivery_date <= (now() at time zone 'Asia/Colombo')::date or p_order.slot_id is null then return false; end if;
  select daily_order_limit into daily_limit from public.settings where singleton = true;
  perform 1 from public.daily_order_counts
    where delivery_date = p_order.delivery_date and order_count < daily_limit for update;
  if not found then return false; end if;
  perform 1 from public.delivery_slot_inventory
    where delivery_date = p_order.delivery_date and slot_id = p_order.slot_id and reserved_count < capacity for update;
  if not found then return false; end if;
  perform 1 from public.flower_daily_limits where delivery_date = p_order.delivery_date
    and flower_id in (select flower_id from public.order_items where order_id = p_order.id)
    order by flower_id for update;
  if exists (select 1 from public.order_items i join public.flower_daily_limits l
    on l.flower_id = i.flower_id and l.delivery_date = p_order.delivery_date
    where i.order_id = p_order.id and l.ordered_stems + i.quantity > l.max_stems) then return false; end if;
  update public.flower_daily_limits l set ordered_stems = l.ordered_stems + i.quantity
    from public.order_items i
    where i.order_id = p_order.id and l.delivery_date = p_order.delivery_date and l.flower_id = i.flower_id;
  update public.daily_order_counts set order_count = order_count + 1 where delivery_date = p_order.delivery_date;
  update public.delivery_slot_inventory set reserved_count = reserved_count + 1
    where delivery_date = p_order.delivery_date and slot_id = p_order.slot_id;
  return true;
end;
$$;
revoke all on function private.reclaim_capacity(public.orders) from public, anon, authenticated;

-- Checkout: same checks as before, plus the payment choice and gift details.
-- The new arguments have defaults, so a cash order can still be placed without them.
drop function public.place_bouquet_order(jsonb, uuid, uuid, date, uuid, text, text, text, text, text, uuid, text, bigint);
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
  pays_online boolean := coalesce(p_payment_method, '') = 'online';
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
  if coalesce(p_payment_method, '') not in ('cod', 'online') or p_is_gift is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_PAYMENT_METHOD', 'message', 'Choose how you would like to pay.');
  end if;
  if p_is_gift and not pays_online then
    return jsonb_build_object('ok', false, 'code', 'GIFT_NEEDS_ONLINE_PAYMENT', 'message', 'Gifts are paid online, so the person receiving the flowers is never asked to pay.');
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
    case when pays_online then 'awaiting_payment' else 'unpaid_on_delivery' end,
    case when pays_online then 'awaiting_payment' else 'received' end,
    case when pays_online then now() + interval '15 minutes' end,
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
revoke all on function public.place_bouquet_order(jsonb, uuid, uuid, date, uuid, text, text, text, text, text, uuid, text, bigint, text, boolean, text, text) from public;
grant execute on function public.place_bouquet_order(jsonb, uuid, uuid, date, uuid, text, text, text, text, text, uuid, text, bigint, text, boolean, text, text) to anon, authenticated;

create or replace function public.get_available_delivery_slots(p_delivery_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  app_settings public.settings%rowtype;
  today_local date := (now() at time zone 'Asia/Colombo')::date;
  slots jsonb;
begin
  select * into app_settings from public.settings where singleton = true;
  if not found then return jsonb_build_object('ok', false, 'message', 'Delivery dates are not configured yet.'); end if;
  if p_delivery_date is null or p_delivery_date < today_local + 1 or p_delivery_date > today_local + 60 then
    return jsonb_build_object('ok', false, 'message', 'Choose a delivery date within the next 60 days.');
  end if;
  if p_delivery_date = today_local + 1 and (now() at time zone 'Asia/Colombo')::time >= app_settings.day_before_cutoff then
    return jsonb_build_object('ok', true, 'slots', '[]'::jsonb, 'cutoff', to_char(app_settings.day_before_cutoff, 'HH12:MI AM'), 'message', 'The order cut-off for tomorrow has passed.');
  end if;
  perform private.release_expired_holds(p_delivery_date);
  -- An unconfigured slot/date uses the daily order cap as its initial capacity.
  insert into public.delivery_slot_inventory (delivery_date, slot_id, capacity, reserved_count)
  select p_delivery_date, s.id, app_settings.daily_order_limit, 0 from public.time_slots s where s.is_active
  on conflict (delivery_date, slot_id) do nothing;
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label,
    'startTime', s.start_time, 'endTime', s.end_time, 'remaining', i.capacity-i.reserved_count) order by s.start_time), '[]'::jsonb)
  into slots from public.delivery_slot_inventory i
  join public.time_slots s on s.id = i.slot_id and s.is_active
  where i.delivery_date = p_delivery_date and i.reserved_count < i.capacity;
  return jsonb_build_object('ok', true, 'slots', slots, 'cutoff', to_char(app_settings.day_before_cutoff, 'HH12:MI AM'));
end;
$$;

create or replace function public.track_order_by_number(p_order_number bigint, p_phone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  attempts_in_window integer;
  normalized_phone text;
  hashed_phone bytea;
begin
  if p_order_number is null or p_order_number < 1 or coalesce(p_phone, '') !~ '^\+?[0-9]{9,15}$' then return null; end if;
  normalized_phone := regexp_replace(p_phone, '[^0-9]', '', 'g');
  hashed_phone := extensions.digest(convert_to(normalized_phone, 'UTF8'), 'sha256');
  insert into private.order_tracking_attempts (order_number, phone_hash, window_started_at, attempts)
    values (p_order_number, hashed_phone, now(), 1)
    on conflict (order_number, phone_hash) do update set
      window_started_at = case when private.order_tracking_attempts.window_started_at < now() - interval '1 hour' then now() else private.order_tracking_attempts.window_started_at end,
      attempts = case when private.order_tracking_attempts.window_started_at < now() - interval '1 hour' then 1 else private.order_tracking_attempts.attempts + 1 end
    returning attempts into attempts_in_window;
  if attempts_in_window > 5 then return null; end if;
  perform private.release_expired_holds(o.delivery_date) from public.orders o
    where o.order_number = p_order_number and o.order_status = 'awaiting_payment' and o.payment_expires_at <= now();
  select jsonb_build_object(
    'orderNumber', o.order_number, 'status', o.order_status, 'paymentStatus', o.payment_status, 'paymentMethod', o.payment_method,
    'isGift', o.is_gift, 'recipientName', o.recipient_name,
    'deliveryDate', o.delivery_date, 'slotLabel', o.slot_label_snapshot, 'zoneName', o.zone_name_snapshot, 'wrappingName', o.wrapping_name_snapshot,
    'flowersTotalMinor', o.flowers_total_minor, 'wrappingServiceChargeMinor', o.wrapping_service_charge_minor,
    'wrappingPriceMinor', o.wrapping_price_minor, 'serviceChargeMinor', o.service_charge_minor,
    'deliveryFeeMinor', o.delivery_fee_minor, 'grandTotalMinor', o.grand_total_minor,
    'createdAt', o.created_at,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.flower_name_snapshot,
      'colour', i.flower_colour_snapshot, 'quantity', i.quantity,
      'unitPriceMinor', i.unit_price_minor, 'lineTotalMinor', i.line_total_minor)), '[]'::jsonb)
      from public.order_items i where i.order_id = o.id)
  ) into result from public.orders o
  where o.order_number = p_order_number
    and regexp_replace(o.phone, '[^0-9]', '', 'g') = normalized_phone;
  return result;
end;
$$;

create or replace function public.track_order_by_token(p_tracking_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if p_tracking_token is null or length(p_tracking_token) < 32 or length(p_tracking_token) > 128 then return null; end if;
  perform private.release_expired_holds(o.delivery_date) from public.orders o
    where o.tracking_token_hash = encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex') and o.order_status = 'awaiting_payment' and o.payment_expires_at <= now();
  select jsonb_build_object(
    'orderNumber', o.order_number, 'status', o.order_status, 'paymentStatus', o.payment_status, 'paymentMethod', o.payment_method,
    'isGift', o.is_gift, 'recipientName', o.recipient_name,
    'deliveryDate', o.delivery_date, 'slotLabel', o.slot_label_snapshot, 'zoneName', o.zone_name_snapshot, 'wrappingName', o.wrapping_name_snapshot,
    'flowersTotalMinor', o.flowers_total_minor, 'wrappingServiceChargeMinor', o.wrapping_service_charge_minor,
    'wrappingPriceMinor', o.wrapping_price_minor, 'serviceChargeMinor', o.service_charge_minor,
    'deliveryFeeMinor', o.delivery_fee_minor, 'grandTotalMinor', o.grand_total_minor,
    'createdAt', o.created_at,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.flower_name_snapshot,
      'colour', i.flower_colour_snapshot, 'quantity', i.quantity,
      'unitPriceMinor', i.unit_price_minor, 'lineTotalMinor', i.line_total_minor)), '[]'::jsonb)
      from public.order_items i where i.order_id = o.id)
  ) into result from public.orders o
  where o.tracking_token_hash = encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex');
  return result;
end;
$$;
-- What the server needs to send a customer to PayHere. Only the holder of the
-- order's tracking token (the buyer's browser) can ask for it.
create function public.get_online_payment_request(p_tracking_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  token_hash text;
begin
  if p_tracking_token is null or length(p_tracking_token) not between 32 and 128 then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  token_hash := encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex');
  perform private.release_expired_holds(x.delivery_date) from public.orders x
    where x.tracking_token_hash = token_hash and x.order_status = 'awaiting_payment' and x.payment_expires_at <= now();
  select * into o from public.orders where tracking_token_hash = token_hash;
  if not found or o.payment_method <> 'online' then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if o.order_status <> 'awaiting_payment' then
    return jsonb_build_object('ok', false, 'code', 'NOT_PAYABLE', 'paymentStatus', o.payment_status);
  end if;
  return jsonb_build_object('ok', true, 'orderNumber', o.order_number, 'amountMinor', o.grand_total_minor,
    'customerName', o.customer_name, 'phone', o.phone, 'email', o.email, 'address', o.address, 'city', o.zone_name_snapshot);
end;
$$;
revoke all on function public.get_online_payment_request(text) from public;
grant execute on function public.get_online_payment_request(text) to anon, authenticated;

-- Called only by our server, after it has checked PayHere's signature.
create function public.record_payhere_notification(
  p_order_number bigint, p_payment_id text, p_status_code integer, p_amount_minor bigint,
  p_currency text, p_method text, p_status_message text
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  result text;
begin
  select * into o from public.orders where order_number = p_order_number and payment_method = 'online' for update;
  if not found then return 'unknown_order'; end if;
  if exists (select 1 from public.payment_events where provider = 'payhere' and order_id = o.id
    and provider_payment_id = coalesce(p_payment_id, '') and status_code = p_status_code) then return 'already_recorded'; end if;

  if p_status_code = 2 then
    if p_amount_minor <> o.grand_total_minor or p_currency <> o.currency then
      result := 'amount_mismatch';
    elsif o.payment_status = 'awaiting_payment' then
      update public.orders set payment_status = 'paid', order_status = 'received', paid_at = now() where id = o.id;
      result := 'paid';
    elsif o.payment_status = 'expired' then
      if private.reclaim_capacity(o) then
        update public.orders set payment_status = 'paid', order_status = 'received', paid_at = now() where id = o.id;
        result := 'paid';
      else
        update public.orders set payment_status = 'refund_due', paid_at = now() where id = o.id;
        result := 'refund_due';
      end if;
    else
      result := 'duplicate_payment';
    end if;
  elsif p_status_code = -3 then
    update public.orders set payment_status = 'chargedback' where id = o.id;
    result := 'chargedback';
  elsif p_status_code = 0 then
    result := 'pending';
  else
    -- A cancelled or declined attempt can be retried until the hold runs out.
    result := 'not_paid';
  end if;

  insert into public.payment_events (order_id, provider_payment_id, status_code, amount_minor, currency, method, status_message, outcome)
    values (o.id, coalesce(p_payment_id, ''), p_status_code, p_amount_minor, p_currency, left(p_method, 40), left(p_status_message, 300), result);
  return result;
end;
$$;
revoke all on function public.record_payhere_notification(bigint, text, integer, bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.record_payhere_notification(bigint, text, integer, bigint, text, text, text) to service_role;

-- Refunds are made in the PayHere portal; this records that it was done.
create function public.admin_mark_order_refunded(p_order_number bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active_admin() then raise exception 'Admin access required.' using errcode = 'insufficient_privilege'; end if;
  update public.orders set payment_status = 'refunded'
    where order_number = p_order_number and payment_status = 'refund_due';
  return found;
end;
$$;
revoke all on function public.admin_mark_order_refunded(bigint) from public, anon;
grant execute on function public.admin_mark_order_refunded(bigint) to authenticated;
