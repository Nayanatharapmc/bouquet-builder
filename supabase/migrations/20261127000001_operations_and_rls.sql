create table public.settings (
  singleton boolean primary key default true check (singleton),
  daily_order_limit integer not null check (daily_order_limit > 0),
  day_before_cutoff time not null,
  service_charge_mode text not null check (service_charge_mode in ('fixed', 'percentage')),
  service_charge_value numeric(12, 2) not null check (service_charge_value >= 0),
  timezone text not null default 'Asia/Colombo' check (timezone = 'Asia/Colombo'),
  updated_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'founder_admin' check (role = 'founder_admin'),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.daily_order_counts (
  delivery_date date primary key,
  order_count integer not null default 0 check (order_count >= 0),
  updated_at timestamptz not null default now()
);

create table public.flower_daily_limits (
  delivery_date date not null,
  flower_id uuid not null references public.flowers(id) on delete restrict,
  max_stems integer not null check (max_stems > 0),
  ordered_stems integer not null default 0 check (ordered_stems >= 0 and ordered_stems <= max_stems),
  primary key (delivery_date, flower_id)
);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index flower_daily_limits_flower_date_idx on public.flower_daily_limits (flower_id, delivery_date);
create index email_outbox_pending_idx on public.email_outbox (created_at) where status in ('pending', 'failed');

create trigger admins_set_updated_at before update on public.admins
for each row execute function private.set_updated_at();
create trigger settings_set_updated_at before update on public.settings
for each row execute function private.set_updated_at();
create trigger daily_order_counts_set_updated_at before update on public.daily_order_counts
for each row execute function private.set_updated_at();
create trigger email_outbox_set_updated_at before update on public.email_outbox
for each row execute function private.set_updated_at();

-- RLS is enabled on every public table. Browser roles can only read active
-- catalogue rows. Orders, settings, admin and capacity tables have no client grants.
alter table public.flowers enable row level security;
alter table public.wrapping_options enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.time_slots enable row level security;
alter table public.delivery_slot_inventory enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.settings enable row level security;
alter table public.admins enable row level security;
alter table public.daily_order_counts enable row level security;
alter table public.flower_daily_limits enable row level security;
alter table public.email_outbox enable row level security;

revoke all on table public.flowers, public.wrapping_options, public.delivery_zones,
  public.time_slots, public.delivery_slot_inventory, public.orders, public.order_items,
  public.settings, public.admins, public.daily_order_counts, public.flower_daily_limits,
  public.email_outbox from anon, authenticated;

grant select (id, name, flower_type, colour, photo_path, preview_image_path,
  preview_scale, unit_price_minor, is_available)
  on table public.flowers to anon, authenticated;
grant select on table public.wrapping_options, public.delivery_zones,
  public.time_slots to anon, authenticated;
revoke all on sequence public.orders_order_number_seq from public, anon, authenticated;
grant usage, select on sequence public.orders_order_number_seq to service_role;

create policy "Public can read available flowers"
  on public.flowers for select to anon, authenticated using (is_available);
create policy "Public can read active wrapping options"
  on public.wrapping_options for select to anon, authenticated using (is_active);
create policy "Public can read active delivery zones"
  on public.delivery_zones for select to anon, authenticated using (is_active);
create policy "Public can read active time slots"
  on public.time_slots for select to anon, authenticated using (is_active);

-- Catalogue photos are public product assets. This bucket is read-only for
-- browser roles; uploads must be performed by trusted admin/server tooling.
insert into storage.buckets (id, name, public)
values ('flower-photos', 'flower-photos', true)
on conflict (id) do nothing;

create policy "Public can read flower catalogue photos"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'flower-photos');
