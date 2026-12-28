-- Authorize admins through a trusted database allowlist row. There are no
-- client policies that let users add, activate, or edit their own admin row.
create or replace function private.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.admins as a
    where a.user_id = (select auth.uid())
      and a.role = 'founder_admin'
      and a.is_active = true
  );
$$;

revoke all on function private.is_active_admin() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_active_admin() to authenticated;

-- Admins can read their own active allowlist row, but cannot edit the allowlist.
grant select (user_id, email, role, is_active) on public.admins to authenticated;
create policy "Admins can read their own active profile"
  on public.admins for select to authenticated
  using (user_id = (select auth.uid()) and is_active and role = 'founder_admin');

-- Keep every mutation authenticated and administrator-only at the database
-- boundary as well as in the Next.js Server Actions.
grant select, insert, update, delete on public.flowers to authenticated;
grant select, insert, update, delete on public.delivery_zones to authenticated;
grant select, insert, update, delete on public.wrapping_options to authenticated;

-- The flower table contains the internal daily stem limit and row version.
-- Public catalogue reads stay anonymous; authenticated users must be active
-- admins to read any flower rows or those internal columns.
drop policy "Public can read available flowers" on public.flowers;
create policy "Anonymous visitors can read available flowers"
  on public.flowers for select to anon using (is_available);
drop policy "Public can read active delivery zones" on public.delivery_zones;
create policy "Anonymous visitors can read active delivery zones"
  on public.delivery_zones for select to anon using (is_active);
drop policy "Public can read active wrapping options" on public.wrapping_options;
create policy "Anonymous visitors can read active wrapping options"
  on public.wrapping_options for select to anon using (is_active);

create policy "Active admins can read all flowers"
  on public.flowers for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can add flowers"
  on public.flowers for insert to authenticated with check ((select private.is_active_admin()));
create policy "Active admins can edit flowers"
  on public.flowers for update to authenticated
  using ((select private.is_active_admin())) with check ((select private.is_active_admin()));
create policy "Active admins can delete flowers"
  on public.flowers for delete to authenticated using ((select private.is_active_admin()));

create policy "Active admins can read all delivery zones"
  on public.delivery_zones for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can add delivery zones"
  on public.delivery_zones for insert to authenticated with check ((select private.is_active_admin()));
create policy "Active admins can edit delivery zones"
  on public.delivery_zones for update to authenticated
  using ((select private.is_active_admin())) with check ((select private.is_active_admin()));
create policy "Active admins can delete delivery zones"
  on public.delivery_zones for delete to authenticated using ((select private.is_active_admin()));

create policy "Active admins can read all wrapping options"
  on public.wrapping_options for select to authenticated using ((select private.is_active_admin()));
create policy "Active admins can add wrapping options"
  on public.wrapping_options for insert to authenticated with check ((select private.is_active_admin()));
create policy "Active admins can edit wrapping options"
  on public.wrapping_options for update to authenticated
  using ((select private.is_active_admin())) with check ((select private.is_active_admin()));
create policy "Active admins can delete wrapping options"
  on public.wrapping_options for delete to authenticated using ((select private.is_active_admin()));

-- Uploaded product photos have public reads but admin-only writes.
update storage.buckets
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'flower-photos';

create policy "Active admins can upload flower photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'flower-photos' and (select private.is_active_admin()));
create policy "Active admins can update flower photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'flower-photos' and (select private.is_active_admin()))
  with check (bucket_id = 'flower-photos' and (select private.is_active_admin()));
create policy "Active admins can delete flower photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'flower-photos' and (select private.is_active_admin()));
