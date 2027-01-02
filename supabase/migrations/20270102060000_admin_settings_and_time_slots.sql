-- Let active admins manage order settings and delivery time slots.
grant select on public.settings to authenticated;
create policy "Active admins can read settings"
  on public.settings for select to authenticated using ((select private.is_active_admin()));

grant insert, update, delete on public.time_slots to authenticated;
create policy "Active admins can read all time slots"
  on public.time_slots for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can add time slots"
  on public.time_slots for insert to authenticated with check ((select private.is_active_admin()));
create policy "Active admins can edit time slots"
  on public.time_slots for update to authenticated
  using ((select private.is_active_admin())) with check ((select private.is_active_admin()));
create policy "Active admins can delete time slots"
  on public.time_slots for delete to authenticated using ((select private.is_active_admin()));

-- The only way to change settings from the app. Also creates the first row.
-- p_expected_updated_at is the version the admin was looking at, or null if none.
create or replace function public.admin_save_settings(
  p_daily_order_limit integer, p_day_before_cutoff time, p_service_charge_mode text,
  p_service_charge_value numeric, p_expected_updated_at timestamptz
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  previous public.settings%rowtype;
begin
  if not private.is_active_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_daily_order_limit is null or p_daily_order_limit not between 1 and 1000
    or p_day_before_cutoff is null
    or coalesce(p_service_charge_mode, '') not in ('fixed', 'percentage')
    or p_service_charge_value is null or p_service_charge_value < 0
    or p_service_charge_value > (case when p_service_charge_mode = 'percentage' then 100 else 100000 end) then
    return jsonb_build_object('ok', false, 'code', 'INVALID', 'message', 'Check the settings and try again.');
  end if;

  select * into previous from public.settings where singleton = true for update;
  if previous.updated_at is distinct from p_expected_updated_at then
    return jsonb_build_object('ok', false, 'code', 'SETTINGS_CHANGED', 'message', 'These settings changed in another session. Reload the page before saving.');
  end if;
  insert into public.settings (singleton, daily_order_limit, day_before_cutoff, service_charge_mode, service_charge_value)
  values (true, p_daily_order_limit, p_day_before_cutoff, p_service_charge_mode, p_service_charge_value)
  on conflict (singleton) do update set daily_order_limit = excluded.daily_order_limit,
    day_before_cutoff = excluded.day_before_cutoff, service_charge_mode = excluded.service_charge_mode,
    service_charge_value = excluded.service_charge_value;

  -- Viewing a date at checkout stores the daily limit as each slot's capacity.
  -- Move those copies to the new limit, and leave custom capacities alone.
  if previous.daily_order_limit is distinct from p_daily_order_limit then
    update public.delivery_slot_inventory
      set capacity = greatest(p_daily_order_limit, reserved_count)
      where delivery_date > (now() at time zone 'Asia/Colombo')::date
        and (capacity = previous.daily_order_limit
          or (capacity = reserved_count and capacity > previous.daily_order_limit));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.admin_save_settings(integer, time, text, numeric, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_save_settings(integer, time, text, numeric, timestamptz) to authenticated;
