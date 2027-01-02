-- Queue for order confirmation emails. The order is saved first, so a failed
-- email never undoes an order and can be tried again.
alter table public.email_outbox
  add column tracking_token text,
  add column next_attempt_at timestamptz not null default now(),
  add constraint email_outbox_kind_check check (kind = 'order_confirmation'),
  add constraint email_outbox_order_kind_key unique (order_id, kind);

-- Admins see whether an email went out, but never the customer's tracking token.
grant select (order_id, kind, status, attempts, last_error, updated_at) on public.email_outbox to authenticated;
create policy "Active admins can read email status"
  on public.email_outbox for select to authenticated using ((select private.is_active_admin()));

-- orders keeps only a hash of the token, so the token needed for the link is
-- held here until the email is sent.
create function public.queue_order_confirmation(p_tracking_token text)
returns void language sql security definer set search_path = '' as $$
  insert into public.email_outbox (order_id, kind, tracking_token)
  select o.id, 'order_confirmation', p_tracking_token from public.orders o
  where o.tracking_token_hash = encode(extensions.digest(convert_to(p_tracking_token, 'UTF8'), 'sha256'), 'hex')
  on conflict (order_id, kind) do nothing;
$$;

-- Hands due emails to one caller at a time. Unpaid and cancelled orders wait.
-- The two days run from payment when there is one, as it can be confirmed late.
-- An email stuck in sending for 10 minutes was interrupted, so it is due again.
create function public.claim_order_emails(p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  claimed uuid[];
begin
  with due as (
    select e.id from public.email_outbox e join public.orders o on o.id = e.order_id
    where o.order_status not in ('awaiting_payment', 'cancelled')
      and greatest(e.created_at, o.paid_at) > now() - interval '2 days' and e.attempts < 6
      and ((e.status in ('pending', 'failed') and e.next_attempt_at <= now())
        or (e.status = 'sending' and e.updated_at < now() - interval '10 minutes'))
    order by e.created_at limit least(greatest(p_limit, 1), 20)
    for update of e skip locked
  ), taken as (
    update public.email_outbox e set status = 'sending', attempts = e.attempts + 1
    from due where e.id = due.id returning e.id
  ) select array_agg(id) into claimed from taken;

  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id, 'trackingToken', e.tracking_token, 'orderNumber', o.order_number,
    'customerName', o.customer_name, 'email', o.email, 'address', o.address,
    'recipientName', o.recipient_name, 'deliveryDate', o.delivery_date,
    'slotLabel', o.slot_label_snapshot, 'zoneName', o.zone_name_snapshot,
    'wrappingName', o.wrapping_name_snapshot, 'wrappingPriceMinor', o.wrapping_price_minor,
    'serviceChargeMinor', o.service_charge_minor, 'deliveryFeeMinor', o.delivery_fee_minor,
    'grandTotalMinor', o.grand_total_minor, 'paidOnline', o.payment_method <> 'cod',
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.flower_name_snapshot,
      'quantity', i.quantity, 'lineTotalMinor', i.line_total_minor) order by i.flower_name_snapshot), '[]'::jsonb)
      from public.order_items i where i.order_id = o.id))), '[]'::jsonb)
    from public.email_outbox e join public.orders o on o.id = e.order_id where e.id = any(claimed));
end;
$$;

-- p_error is null when the email was accepted. Failures wait longer each time.
create function public.finish_order_email(p_id uuid, p_error text)
returns void language sql security definer set search_path = '' as $$
  update public.email_outbox set
    status = case when p_error is null then 'sent' else 'failed' end,
    last_error = left(p_error, 300),
    tracking_token = case when p_error is null then null else tracking_token end,
    next_attempt_at = now() + attempts * attempts * interval '2 minutes'
  where id = p_id and status = 'sending';
$$;

revoke all on function public.queue_order_confirmation(text), public.claim_order_emails(integer), public.finish_order_email(uuid, text) from public, anon, authenticated;
grant execute on function public.queue_order_confirmation(text), public.claim_order_emails(integer), public.finish_order_email(uuid, text) to service_role;
