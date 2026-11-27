-- Initial catalogue and ordering schema. Prices use integer minor units:
-- 100 units = LKR 1.00, matching the functional specification.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;
revoke all on function private.set_updated_at() from public, anon, authenticated;

create table public.flowers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  flower_type text not null check (length(btrim(flower_type)) > 0),
  colour text not null check (length(btrim(colour)) > 0),
  photo_path text not null check (length(btrim(photo_path)) > 0),
  preview_image_path text,
  preview_scale numeric(5, 3) check (preview_scale is null or preview_scale > 0),
  unit_price_minor integer not null check (unit_price_minor > 0),
  is_available boolean not null default false,
  max_stems_per_day integer check (max_stems_per_day is null or max_stems_per_day > 0),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wrapping_options (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  photo_path text not null check (length(btrim(photo_path)) > 0),
  preview_image_path text,
  price_minor integer check (price_minor is null or price_minor >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  areas text[] not null default '{}',
  fee_minor integer not null check (fee_minor >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.time_slots (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(btrim(label)) > 0),
  start_time time not null,
  end_time time not null,
  is_active boolean not null default false,
  check (end_time > start_time),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.delivery_slot_inventory (
  delivery_date date not null,
  slot_id uuid not null references public.time_slots(id) on delete restrict,
  capacity integer not null check (capacity >= 0),
  reserved_count integer not null default 0 check (reserved_count >= 0 and reserved_count <= capacity),
  primary key (delivery_date, slot_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  idempotency_key uuid not null unique,
  tracking_token_hash text not null unique,
  customer_name text not null check (length(btrim(customer_name)) > 0),
  phone text not null check (length(btrim(phone)) > 0),
  email text not null check (length(btrim(email)) > 0),
  address text not null check (length(btrim(address)) > 0),
  zone_id uuid references public.delivery_zones(id) on delete set null,
  zone_name_snapshot text not null,
  delivery_date date not null,
  slot_id uuid references public.time_slots(id) on delete set null,
  slot_label_snapshot text not null,
  card_message text,
  order_note text,
  flowers_total_minor integer not null check (flowers_total_minor >= 0),
  wrapping_service_charge_minor integer not null check (wrapping_service_charge_minor >= 0),
  delivery_fee_minor integer not null check (delivery_fee_minor >= 0),
  grand_total_minor integer not null check (grand_total_minor >= 0),
  currency text not null default 'LKR' check (currency = 'LKR'),
  payment_method text not null default 'cod' check (payment_method = 'cod'),
  payment_status text not null default 'unpaid_on_delivery' check (payment_status in ('unpaid_on_delivery', 'paid', 'refunded')),
  order_status text not null default 'received' check (order_status in ('received', 'flowers_bought', 'bouquet_made', 'out_for_delivery', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  flower_id uuid references public.flowers(id) on delete set null,
  flower_name_snapshot text not null,
  flower_colour_snapshot text,
  flower_type_snapshot text,
  quantity integer not null check (quantity > 0),
  unit_price_minor integer not null check (unit_price_minor >= 0),
  line_total_minor integer not null check (line_total_minor >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, flower_id)
);

create index flowers_available_name_idx on public.flowers (name) where is_available;
create index delivery_zones_active_name_idx on public.delivery_zones (name) where is_active;
create index time_slots_active_start_idx on public.time_slots (start_time) where is_active;
create index orders_delivery_status_idx on public.orders (delivery_date, order_status);
create index orders_created_at_idx on public.orders (created_at desc);
create index order_items_order_id_idx on public.order_items (order_id);

create trigger flowers_set_updated_at before update on public.flowers
for each row execute function private.set_updated_at();
create trigger wrapping_options_set_updated_at before update on public.wrapping_options
for each row execute function private.set_updated_at();
create trigger delivery_zones_set_updated_at before update on public.delivery_zones
for each row execute function private.set_updated_at();
create trigger time_slots_set_updated_at before update on public.time_slots
for each row execute function private.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
for each row execute function private.set_updated_at();
create trigger order_items_set_updated_at before update on public.order_items
for each row execute function private.set_updated_at();
