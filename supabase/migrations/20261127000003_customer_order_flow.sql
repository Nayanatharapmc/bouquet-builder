-- All public order operations go through narrow SECURITY DEFINER functions.
-- No direct anonymous or authenticated order-table writes are granted.
create extension if not exists pgcrypto with schema extensions;
alter table public.orders add column if not exists wrapping_name_snapshot text;
alter table public.orders add column if not exists wrapping_price_minor integer not null default 0;
alter table public.orders add column if not exists service_charge_minor integer not null default 0;

create or replace function private.bouquet_quote(p_items jsonb, p_wrapping_id uuid, p_zone_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  flower public.flowers%rowtype;
  zone public.delivery_zones%rowtype;
  wrapping public.wrapping_options%rowtype;
  app_settings public.settings%rowtype;
  quantity integer;
  flowers_total bigint := 0;
  wrapping_total bigint := 0;
  service_minor bigint := 0;
  lines jsonb := '[]'::jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ITEMS', 'message', 'Flower selections are invalid.');
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 40 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ITEMS', 'message', 'Choose between 1 and 40 flower types.');
  end if;
  if p_zone_id is null then return jsonb_build_object('ok', false, 'code', 'ZONE_REQUIRED', 'message', 'Choose a delivery zone.'); end if;
  for item in select value from jsonb_array_elements(p_items) order by value->>'flowerId' loop
    if item->>'flowerId' is null or coalesce(item->>'quantity', '') !~ '^[0-9]{1,2}$' then
      return jsonb_build_object('ok', false, 'code', 'INVALID_ITEMS', 'message', 'Flower selections are invalid.');
    end if;
    quantity := (item->>'quantity')::integer;
    if quantity < 1 or quantity > 50 then return jsonb_build_object('ok', false, 'code', 'INVALID_ITEMS', 'message', 'Choose between 1 and 50 stems of each flower.'); end if;
    if (select count(*) from jsonb_array_elements(p_items) as duplicate(value)
      where duplicate.value->>'flowerId' = item->>'flowerId') > 1 then
      return jsonb_build_object('ok', false, 'code', 'INVALID_ITEMS', 'message', 'Each flower can appear once in your selection.');
    end if;
    select * into flower from public.flowers f where f.id = (item->>'flowerId')::uuid and f.is_available for share;
    if not found then return jsonb_build_object('ok', false, 'code', 'FLOWER_UNAVAILABLE', 'message', 'A selected flower is no longer available. Please update your bouquet.'); end if;
    flowers_total := flowers_total + flower.unit_price_minor::bigint * quantity;
    lines := lines || jsonb_build_array(jsonb_build_object(
      'flowerId', flower.id, 'name', flower.name, 'colour', flower.colour,
      'flowerType', flower.flower_type, 'quantity', quantity,
      'unitPriceMinor', flower.unit_price_minor, 'lineTotalMinor', flower.unit_price_minor::bigint * quantity));
  end loop;
  select * into zone from public.delivery_zones z where z.id = p_zone_id and z.is_active for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'ZONE_UNAVAILABLE', 'message', 'That delivery zone is no longer available.'); end if;
  if p_wrapping_id is not null then
    select * into wrapping from public.wrapping_options w where w.id = p_wrapping_id and w.is_active for share;
    if not found then return jsonb_build_object('ok', false, 'code', 'WRAPPING_UNAVAILABLE', 'message', 'That wrapping option is no longer available.'); end if;
    wrapping_total := coalesce(wrapping.price_minor, 0);
  end if;
  select * into app_settings from public.settings s where s.singleton = true for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'STORE_NOT_CONFIGURED', 'message', 'Ordering is not available yet. Please try again later.'); end if;
  if app_settings.service_charge_mode = 'fixed' then
    service_minor := round(app_settings.service_charge_value * 100)::bigint;
  else
    service_minor := round(flowers_total * app_settings.service_charge_value / 100)::bigint;
  end if;
  if flowers_total + wrapping_total + service_minor + zone.fee_minor > 2147483647 then
    return jsonb_build_object('ok', false, 'code', 'TOTAL_TOO_LARGE', 'message', 'This bouquet total is outside the supported range.');
  end if;
  return jsonb_build_object('ok', true, 'lineItems', lines, 'flowersTotalMinor', flowers_total,
    'wrappingPriceMinor', wrapping_total, 'serviceChargeMinor', service_minor,
    'wrappingServiceChargeMinor', wrapping_total + service_minor,
    'deliveryFeeMinor', zone.fee_minor, 'grandTotalMinor', flowers_total + wrapping_total + service_minor + zone.fee_minor,
    'zoneName', zone.name, 'zoneId', zone.id,
    'wrappingName', case when p_wrapping_id is null then null else wrapping.name end);
exception when invalid_text_representation then
  return jsonb_build_object('ok', false, 'code', 'INVALID_ITEMS', 'message', 'Flower selections are invalid.');
end;
$$;
revoke all on function private.bouquet_quote(jsonb, uuid, uuid) from public, anon, authenticated;

create or replace function public.quote_bouquet(p_items jsonb, p_wrapping_id uuid, p_zone_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select private.bouquet_quote(p_items, p_wrapping_id, p_zone_id);
$$;
revoke all on function public.quote_bouquet(jsonb, uuid, uuid) from public;
grant execute on function public.quote_bouquet(jsonb, uuid, uuid) to anon, authenticated;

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
revoke all on function public.get_available_delivery_slots(date) from public;
grant execute on function public.get_available_delivery_slots(date) to anon, authenticated;

create or replace function public.place_bouquet_order(
  p_items jsonb, p_wrapping_id uuid, p_zone_id uuid, p_delivery_date date, p_slot_id uuid,
  p_customer_name text, p_phone text, p_email text, p_address text, p_card_message text,
  p_idempotency_key uuid, p_tracking_token text, p_expected_total_minor bigint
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
      'slotLabel', existing.slot_label_snapshot, 'replayed', true,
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
    flowers_total_minor, wrapping_service_charge_minor, delivery_fee_minor, grand_total_minor)
  values (p_idempotency_key, encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex'),
    btrim(p_customer_name), btrim(p_phone), lower(btrim(p_email)), btrim(p_address),
    zone.id, zone.name, p_delivery_date, slot.id, slot.label, nullif(btrim(coalesce(p_card_message, '')), ''), quote->>'wrappingName',
    (quote->>'wrappingPriceMinor')::integer, (quote->>'serviceChargeMinor')::integer,
    (quote->>'flowersTotalMinor')::integer, (quote->>'wrappingServiceChargeMinor')::integer,
    zone.fee_minor, current_total::integer)
  returning id, order_number into order_id, order_no;
  insert into public.order_items (order_id, flower_id, flower_name_snapshot, flower_colour_snapshot,
    flower_type_snapshot, quantity, unit_price_minor, line_total_minor)
  select order_id, (value->>'flowerId')::uuid, value->>'name', value->>'colour', value->>'flowerType',
    (value->>'quantity')::integer, (value->>'unitPriceMinor')::integer, (value->>'lineTotalMinor')::integer
  from jsonb_array_elements(quote->'lineItems');
  return jsonb_build_object('ok', true, 'orderNumber', order_no, 'grandTotalMinor', current_total,
    'deliveryDate', p_delivery_date, 'slotLabel', slot.label, 'replayed', false, 'quote', quote);
end;
$$;
revoke all on function public.place_bouquet_order(jsonb, uuid, uuid, date, uuid, text, text, text, text, text, uuid, text, bigint) from public;
grant execute on function public.place_bouquet_order(jsonb, uuid, uuid, date, uuid, text, text, text, text, text, uuid, text, bigint) to anon, authenticated;

create table private.order_tracking_attempts (
  order_number bigint not null,
  phone_hash bytea not null,
  window_started_at timestamptz not null,
  attempts integer not null,
  primary key (order_number, phone_hash)
);
revoke all on table private.order_tracking_attempts from public, anon, authenticated;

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
  select jsonb_build_object(
    'orderNumber', o.order_number, 'status', o.order_status, 'paymentStatus', o.payment_status,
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
revoke all on function public.track_order_by_number(bigint, text) from public;
grant execute on function public.track_order_by_number(bigint, text) to anon, authenticated;

create or replace function public.track_order_by_token(p_tracking_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if p_tracking_token is null or length(p_tracking_token) < 32 or length(p_tracking_token) > 128 then return null; end if;
  select jsonb_build_object(
    'orderNumber', o.order_number, 'status', o.order_status, 'paymentStatus', o.payment_status,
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
revoke all on function public.track_order_by_token(text) from public;
grant execute on function public.track_order_by_token(text) to anon, authenticated;
