-- Development-only sample catalogue. `supabase db reset` runs this seed locally.
insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available)
values
  ('10000000-0000-4000-8000-000000000001', 'Garden rose', 'Garden rose', 'Blush pink', '/flowers/romantic-bouquet.png', 65000, true),
  ('10000000-0000-4000-8000-000000000002', 'White lily', 'Lily', 'Ivory', '/flowers/hero-bouquet.png', 48000, true),
  ('10000000-0000-4000-8000-000000000003', 'Pink carnation', 'Carnation', 'Dusty pink', '/flowers/celebration-bouquet.png', 22000, true);
