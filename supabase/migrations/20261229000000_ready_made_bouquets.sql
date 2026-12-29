create table public.ready_made_bouquets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  description text not null check (length(btrim(description)) between 1 and 500),
  photo_path text not null check (length(btrim(photo_path)) > 0),
  wrapping_option_id uuid not null references public.wrapping_options(id) on delete restrict,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ready_made_bouquet_items (
  id uuid primary key default gen_random_uuid(),
  bouquet_id uuid not null references public.ready_made_bouquets(id) on delete cascade,
  flower_id uuid not null references public.flowers(id) on delete restrict,
  quantity integer not null check (quantity between 1 and 50),
  unique (bouquet_id, flower_id)
);

create index ready_made_bouquets_active_name_idx on public.ready_made_bouquets (name) where is_active;
create index ready_made_bouquet_items_bouquet_id_idx on public.ready_made_bouquet_items (bouquet_id);

create trigger ready_made_bouquets_set_updated_at before update on public.ready_made_bouquets
for each row execute function private.set_updated_at();

alter table public.ready_made_bouquets enable row level security;
alter table public.ready_made_bouquet_items enable row level security;
revoke all on table public.ready_made_bouquets, public.ready_made_bouquet_items from anon, authenticated;

grant select (id, name, description, photo_path, wrapping_option_id, is_active, created_at, updated_at)
  on public.ready_made_bouquets to anon, authenticated;
grant select (id, bouquet_id, flower_id, quantity)
  on public.ready_made_bouquet_items to anon, authenticated;
grant select, insert, update, delete on public.ready_made_bouquets, public.ready_made_bouquet_items to authenticated;

create policy "Visitors can read active ready-made bouquets"
  on public.ready_made_bouquets for select to anon, authenticated using (is_active);
create policy "Active admins can read all ready-made bouquets"
  on public.ready_made_bouquets for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can add ready-made bouquets"
  on public.ready_made_bouquets for insert to authenticated with check ((select private.is_active_admin()));
create policy "Active admins can edit ready-made bouquets"
  on public.ready_made_bouquets for update to authenticated
  using ((select private.is_active_admin())) with check ((select private.is_active_admin()));
create policy "Active admins can delete ready-made bouquets"
  on public.ready_made_bouquets for delete to authenticated using ((select private.is_active_admin()));

create policy "Visitors can read ingredients of active ready-made bouquets"
  on public.ready_made_bouquet_items for select to anon, authenticated
  using (exists (select 1 from public.ready_made_bouquets b where b.id = bouquet_id and b.is_active));
create policy "Active admins can read all ready-made bouquet ingredients"
  on public.ready_made_bouquet_items for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can add ready-made bouquet ingredients"
  on public.ready_made_bouquet_items for insert to authenticated with check ((select private.is_active_admin()));
create policy "Active admins can edit ready-made bouquet ingredients"
  on public.ready_made_bouquet_items for update to authenticated
  using ((select private.is_active_admin())) with check ((select private.is_active_admin()));
create policy "Active admins can delete ready-made bouquet ingredients"
  on public.ready_made_bouquet_items for delete to authenticated using ((select private.is_active_admin()));

-- Bring the three existing storefront presets into the database when their
-- seeded flowers and wrapping options are present. Prices stay live: the
-- storefront calculates them from current flower and wrapping rows.
with recipes(name, description, photo_path, wrapping_name) as (
  values
    ('Blush Garden', 'Soft pink roses, lavender lisianthus, and delicate baby''s breath, finished in blush tissue.', '/flowers/ready-blush-garden.png', 'Soft blush tissue'),
    ('Sunlit Celebration', 'Golden gerberas and peach alstroemeria with fresh eucalyptus in natural kraft wrap.', '/flowers/ready-sunlit-celebration.png', 'Natural kraft wrap'),
    ('Classic Romance', 'Velvet red roses and ivory lilies, framed with eucalyptus and sage wrapping.', '/flowers/ready-classic-romance.png', 'Muted sage wrap')
), ingredients(bouquet_name, flower_name, quantity) as (
  values
    ('Blush Garden', 'Garden rose', 3), ('Blush Garden', 'Lavender lisianthus', 2), ('Blush Garden', 'Baby''s breath', 2),
    ('Sunlit Celebration', 'Sunshine gerbera', 3), ('Sunlit Celebration', 'Peach alstroemeria', 2), ('Sunlit Celebration', 'Silver dollar eucalyptus', 2),
    ('Classic Romance', 'Velvet red rose', 3), ('Classic Romance', 'White lily', 2), ('Classic Romance', 'Silver dollar eucalyptus', 2)
)
insert into public.ready_made_bouquets (name, description, photo_path, wrapping_option_id, is_active)
select r.name, r.description, r.photo_path, w.id, true
from recipes r
join public.wrapping_options w on lower(w.name) = lower(r.wrapping_name) and w.is_active
where not exists (select 1 from public.ready_made_bouquets existing where existing.name = r.name)
  and (select count(*) from ingredients i join public.flowers f
       on regexp_replace(lower(f.name), '[^a-z0-9]', '', 'g') = regexp_replace(lower(i.flower_name), '[^a-z0-9]', '', 'g')
       where i.bouquet_name = r.name and f.is_available) =
      (select count(*) from ingredients i where i.bouquet_name = r.name);

with ingredients(bouquet_name, flower_name, quantity) as (
  values
    ('Blush Garden', 'Garden rose', 3), ('Blush Garden', 'Lavender lisianthus', 2), ('Blush Garden', 'Baby''s breath', 2),
    ('Sunlit Celebration', 'Sunshine gerbera', 3), ('Sunlit Celebration', 'Peach alstroemeria', 2), ('Sunlit Celebration', 'Silver dollar eucalyptus', 2),
    ('Classic Romance', 'Velvet red rose', 3), ('Classic Romance', 'White lily', 2), ('Classic Romance', 'Silver dollar eucalyptus', 2)
)
insert into public.ready_made_bouquet_items (bouquet_id, flower_id, quantity)
select b.id, f.id, i.quantity
from ingredients i
join public.ready_made_bouquets b on b.name = i.bouquet_name
join public.flowers f on regexp_replace(lower(f.name), '[^a-z0-9]', '', 'g') = regexp_replace(lower(i.flower_name), '[^a-z0-9]', '', 'g')
on conflict (bouquet_id, flower_id) do nothing;
