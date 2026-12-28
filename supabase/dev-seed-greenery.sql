-- Development-only additive seed for an existing local database.
-- Run in the local Supabase Studio SQL Editor to add the demo greenery without
-- resetting existing local orders or settings.
insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available)
values
  ('10000000-0000-4000-8000-000000000010', 'Silver dollar eucalyptus', 'Greenery', 'Sage green', '/flowers/stem-eucalyptus.webp', 18000, true),
  ('10000000-0000-4000-8000-000000000014', 'Leatherleaf fern', 'Greenery', 'Fresh green', '/flowers/stem-fern.webp', 12000, true),
  ('10000000-0000-4000-8000-000000000015', 'Baby''s breath', 'Greenery', 'White and green', '/flowers/stem-babys-breath.webp', 16000, true)
on conflict (id) do update set
  name = excluded.name,
  flower_type = excluded.flower_type,
  colour = excluded.colour,
  photo_path = excluded.photo_path,
  unit_price_minor = excluded.unit_price_minor,
  is_available = excluded.is_available;
