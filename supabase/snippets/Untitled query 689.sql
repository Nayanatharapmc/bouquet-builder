-- Local setup helper: grant founder access to an account already created in
-- Supabase Auth. Replace the email below, then run this in local Studio.
-- This file never stores or sets a password.
do $$
declare
  founder_email constant text := 'xxxxxx@gmail.com';
  founder_user_id uuid;
begin
  select id into founder_user_id
  from auth.users
  where lower(email) = lower(founder_email);

  if founder_user_id is null then
    raise exception 'No Supabase Auth user exists for %. Create or invite that user first.', founder_email;
  end if;

  insert into public.admins (user_id, email, role, is_active)
  values (founder_user_id, founder_email, 'founder_admin', true)
  on conflict (user_id) do update
  set email = excluded.email,
      role = excluded.role,
      is_active = true;
end;
$$;
