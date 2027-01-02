-- Order management for active admins. Customers still have no direct access to
-- these tables. Secrets (idempotency key, tracking token hash) stay ungranted.
grant select (id, order_number, customer_name, phone, email, address, zone_name_snapshot,
  delivery_date, slot_label_snapshot, card_message, order_note, wrapping_name_snapshot,
  wrapping_price_minor, service_charge_minor, flowers_total_minor,
  wrapping_service_charge_minor, delivery_fee_minor, grand_total_minor, currency,
  payment_method, payment_status, order_status, created_at, updated_at)
  on public.orders to authenticated;
grant select on public.order_items to authenticated;

create policy "Active admins can read all orders"
  on public.orders for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can read all order items"
  on public.order_items for select to authenticated using ((select private.is_active_admin()));

-- Give back an order's daily place, slot place, and flower stems. Call it once,
-- in the transaction that sets the order to cancelled, after that update. The
-- counters are locked in the same order as checkout.
create or replace function private.release_order_capacity(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  released public.orders%rowtype;
  item record;
begin
  select * into strict released from public.orders where id = p_order_id for update;
  if released.order_status <> 'cancelled' then
    raise exception 'Only a cancelled order can release capacity';
  end if;
  update public.daily_order_counts set order_count = greatest(order_count - 1, 0)
    where delivery_date = released.delivery_date;
  update public.delivery_slot_inventory set reserved_count = greatest(reserved_count - 1, 0)
    where delivery_date = released.delivery_date and slot_id = released.slot_id;
  for item in select flower_id from public.order_items
    where order_id = p_order_id and flower_id is not null order by flower_id::text loop
    perform 1 from public.flower_daily_limits
      where delivery_date = released.delivery_date and flower_id = item.flower_id for update;
    -- Recount rather than subtract: orders placed before a flower had a limit
    -- were never added to this counter.
    update public.flower_daily_limits l set ordered_stems = least(l.max_stems, (
      select coalesce(sum(oi.quantity), 0) from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where oi.flower_id = item.flower_id and o.delivery_date = released.delivery_date
        and o.order_status <> 'cancelled'))
    where l.delivery_date = released.delivery_date and l.flower_id = item.flower_id;
  end loop;
end;
$$;
revoke all on function private.release_order_capacity(uuid) from public, anon, authenticated;

-- The only way to change an order from the app. Orders move one step at a time;
-- cancelling is allowed only before flowers are bought.
create or replace function public.admin_set_order_status(
  p_order_id uuid, p_expected_status text, p_new_status text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_order public.orders%rowtype;
begin
  if not private.is_active_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select * into current_order from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'That order no longer exists.');
  end if;
  if current_order.order_status is distinct from p_expected_status then
    return jsonb_build_object('ok', false, 'code', 'STATUS_CHANGED', 'message', 'This order was updated in another session. Reload it and try again.');
  end if;
  if (current_order.order_status, p_new_status) not in (
    ('received', 'flowers_bought'), ('flowers_bought', 'bouquet_made'),
    ('bouquet_made', 'out_for_delivery'), ('out_for_delivery', 'delivered'),
    ('received', 'cancelled')
  ) or p_new_status is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_TRANSITION', 'message', 'That status change is not allowed for this order.');
  end if;

  update public.orders set order_status = p_new_status where id = p_order_id;

  if p_new_status = 'cancelled' then
    perform private.release_order_capacity(p_order_id);
  end if;
  return jsonb_build_object('ok', true, 'status', p_new_status);
end;
$$;
revoke all on function public.admin_set_order_status(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_set_order_status(uuid, text, text) to authenticated;

-- Stems per flower for one delivery date. Runs with the caller's permissions,
-- so the admin-only row policies above apply. Cancelled orders are left out.
create or replace function public.admin_shopping_list(p_delivery_date date)
returns table (flower_name text, flower_colour text, flower_type text,
  total_stems bigint, stems_to_buy bigint, order_count bigint)
language sql stable security invoker set search_path = '' as $$
  select oi.flower_name_snapshot, oi.flower_colour_snapshot, oi.flower_type_snapshot,
    sum(oi.quantity),
    coalesce(sum(oi.quantity) filter (where o.order_status = 'received'), 0),
    count(distinct o.id)
  from public.orders o join public.order_items oi on oi.order_id = o.id
  where o.delivery_date = p_delivery_date
    and o.order_status in ('received', 'flowers_bought', 'bouquet_made', 'out_for_delivery', 'delivered')
  group by 1, 2, 3
  order by 1, 2, 3;
$$;
revoke all on function public.admin_shopping_list(date) from public, anon, authenticated;
grant execute on function public.admin_shopping_list(date) to authenticated;
