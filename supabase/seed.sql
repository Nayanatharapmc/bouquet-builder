-- Development-only sample catalogue. `supabase db reset` runs this seed locally.
insert into public.flowers (id, name, flower_type, colour, photo_path, unit_price_minor, is_available)
values
  ('10000000-0000-4000-8000-000000000001', 'Garden rose', 'Rose', 'Blush pink', '/flowers/stem-rose.webp', 65000, true),
  ('10000000-0000-4000-8000-000000000002', 'White lily', 'Lily', 'Ivory', '/flowers/stem-lily.webp', 48000, true),
  ('10000000-0000-4000-8000-000000000003', 'Pink carnation', 'Carnation', 'Dusty pink', '/flowers/stem-carnation.webp', 22000, true),
  ('10000000-0000-4000-8000-000000000004', 'Sunshine gerbera', 'Gerbera', 'Sunshine yellow', '/flowers/stem-gerbera.webp', 38000, true),
  ('10000000-0000-4000-8000-000000000005', 'Lavender lisianthus', 'Lisianthus', 'Lavender', '/flowers/stem-lisianthus.webp', 42000, true),
  ('10000000-0000-4000-8000-000000000006', 'Ivory chrysanthemum', 'Chrysanthemum', 'Ivory', '/flowers/stem-chrysanthemum.webp', 28000, true),
  ('10000000-0000-4000-8000-000000000007', 'Coral rose', 'Rose', 'Coral', '/flowers/stem-coral-rose.webp', 55000, true),
  ('10000000-0000-4000-8000-000000000008', 'Velvet red rose', 'Rose', 'Deep red', '/flowers/stem-red-rose.webp', 58000, true),
  ('10000000-0000-4000-8000-000000000009', 'Peach alstroemeria', 'Alstroemeria', 'Peach', '/flowers/stem-alstroemeria.webp', 34000, true),
  ('10000000-0000-4000-8000-000000000010', 'Silver dollar eucalyptus', 'Greenery', 'Sage green', '/flowers/stem-eucalyptus.webp', 18000, true),
  ('10000000-0000-4000-8000-000000000014', 'Leatherleaf fern', 'Greenery', 'Fresh green', '/flowers/stem-fern.webp', 12000, true),
  ('10000000-0000-4000-8000-000000000015', 'Baby’s breath', 'Greenery', 'White and green', '/flowers/stem-babys-breath.webp', 16000, true)
on conflict (id) do update set name = excluded.name, flower_type = excluded.flower_type,
  colour = excluded.colour, photo_path = excluded.photo_path,
  unit_price_minor = excluded.unit_price_minor, is_available = excluded.is_available;

-- Example operating settings for local development only. Replace these before
-- accepting real orders in a hosted project.
insert into public.wrapping_options (id, name, photo_path, price_minor, is_active)
values
  ('10000000-0000-4000-8000-000000000011', 'Soft blush tissue', '/flowers/romantic-bouquet.png', 25000, true),
  ('10000000-0000-4000-8000-000000000012', 'Natural kraft wrap', '/flowers/graduation-bouquet.png', 15000, true),
  ('10000000-0000-4000-8000-000000000013', 'Muted sage wrap', '/flowers/celebration-bouquet.png', 20000, true)
on conflict (id) do update set name = excluded.name, price_minor = excluded.price_minor, is_active = excluded.is_active;

-- Ready-made storefront products. Bouquet prices are derived from the current
-- flower and wrapping catalogue prices, so no duplicate price is stored here.
insert into public.ready_made_bouquets (id, name, description, photo_path, wrapping_option_id, is_active)
values
  ('20000000-0000-4000-8000-000000000001', 'Blush Garden', 'Soft pink roses, lavender lisianthus, and delicate baby''s breath, finished in blush tissue.', '/flowers/ready-blush-garden.png', '10000000-0000-4000-8000-000000000011', true),
  ('20000000-0000-4000-8000-000000000002', 'Sunlit Celebration', 'Golden gerberas and peach alstroemeria with fresh eucalyptus in natural kraft wrap.', '/flowers/ready-sunlit-celebration.png', '10000000-0000-4000-8000-000000000012', true),
  ('20000000-0000-4000-8000-000000000003', 'Classic Romance', 'Velvet red roses and ivory lilies, framed with eucalyptus and sage wrapping.', '/flowers/ready-classic-romance.png', '10000000-0000-4000-8000-000000000013', true)
on conflict (id) do update set name = excluded.name, description = excluded.description,
  photo_path = excluded.photo_path, wrapping_option_id = excluded.wrapping_option_id, is_active = excluded.is_active;

insert into public.ready_made_bouquet_items (bouquet_id, flower_id, quantity)
values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 3),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', 2),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000015', 2),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 3),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000009', 2),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000010', 2),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000008', 3),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 2),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000010', 2)
on conflict (bouquet_id, flower_id) do update set quantity = excluded.quantity;

insert into public.delivery_zones (id, name, areas, fee_minor, is_active)
values
  ('10000000-0000-4000-8000-000000000021', 'Colombo city', array['Colombo 01-15'], 35000, true),
  ('10000000-0000-4000-8000-000000000022', 'Dehiwala and Mount Lavinia', array['Dehiwala', 'Mount Lavinia'], 45000, true),
  ('10000000-0000-4000-8000-000000000023', 'Sri Jayawardenepura', array['Nugegoda', 'Kotte', 'Rajagiriya'], 50000, true)
on conflict (id) do update set name = excluded.name, areas = excluded.areas,
  fee_minor = excluded.fee_minor, is_active = excluded.is_active;

insert into public.time_slots (id, label, start_time, end_time, is_active)
values
  ('10000000-0000-4000-8000-000000000031', 'Morning · 9:00 am–12:00 pm', '09:00', '12:00', true),
  ('10000000-0000-4000-8000-000000000032', 'Afternoon · 1:00 pm–5:00 pm', '13:00', '17:00', true),
  ('10000000-0000-4000-8000-000000000033', 'Early evening · 5:00 pm–7:00 pm', '17:00', '19:00', true)
on conflict (id) do update set label = excluded.label, start_time = excluded.start_time, end_time = excluded.end_time, is_active = excluded.is_active;

insert into public.settings (singleton, daily_order_limit, day_before_cutoff, service_charge_mode, service_charge_value, timezone)
values (true, 40, '16:00', 'fixed', 0, 'Asia/Colombo')
on conflict (singleton) do update set daily_order_limit = excluded.daily_order_limit,
  day_before_cutoff = excluded.day_before_cutoff, service_charge_mode = excluded.service_charge_mode,
  service_charge_value = excluded.service_charge_value, timezone = excluded.timezone;
