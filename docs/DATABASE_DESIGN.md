# Bouquet Builder — Database Design

## Conventions
PostgreSQL on Supabase; UUID primary keys; sequence-backed order numbers. Decide whole LKR vs fractional rupees before migrations: FSD says integer “cents of rupees” (100 units = LKR 1.00), but business material is inconclusive. Use one integer unit, never float. Use timestamptz for instants, date for delivery, time for local slots; timezone Asia/Colombo. Preserve order snapshots.

## Core tables
- **flowers:** id, name, flower_type, colour, photo_path, optional preview_image_path/preview_scale, unit_price_minor integer/bigint, is_available, nullable max_stems_per_day, version for optimistic edits, timestamps.
- **wrapping_options:** id, name, photo_path, optional preview_image_path, optional price_minor, is_active, timestamps. Whether option price and configured wrapping/service charge are both added is unresolved.
- **delivery_zones:** id, name, areas, fee_minor, is_active, timestamps. Copy zone name/fee onto order.
- **time_slots:** id, label, start_time, end_time, is_active.
- **delivery_slot_inventory:** delivery_date, slot_id, capacity, reserved_count; composite unique key and nonnegative checks. Include zone in key if capacity/windows vary by zone. A global slot count cannot represent per-date availability.
- **orders:** id UUID; sequence order_number; unique idempotency_key; unique tracking_token_hash; customer_name, phone, email (required by later tracking addendum), address; zone_id and zone snapshot; delivery_date, slot_id and slot-label snapshot; card_message, order_note; flowers_total_minor, wrapping_service_charge_minor, delivery_fee_minor, grand_total_minor; currency LKR; payment_method (COD MVP); payment_status (unpaid_on_delivery); order_status (received, flowers_bought, bouquet_made, out_for_delivery, delivered, cancelled); timestamps. Add email status/outbox for retry.
- **order_items:** id, order_id, nullable flower_id, flower_name_snapshot, optional colour/type snapshots, positive quantity, unit_price_minor, line_total_minor, timestamps. Optional unique order_id/flower_id.
- **settings:** validated values for daily order limit, day-before cut-off, service-charge mode/value, timezone. Typed settings preferred over unconstrained JSON/key-value.
- **admins:** user_id FK to Supabase Auth, email, founder_admin role, is_active, timestamps. Enforce two-account allowlist server-side/RLS.

## Operational tables
- **daily_order_counts:** delivery_date and order_count, transactionally locked.
- **flower_daily_limits:** delivery_date, flower_id, max_stems, ordered_stems. This is fulfilment capacity, not warehouse inventory; founders source after orders.
- **email_outbox:** order_id, kind, status, attempts, last_error for retry.
- **checkout_idempotency:** optional separate key/request_hash/order relation if key lifecycle needs it.
- Payment events/reservations only for later online payment.
- Optional **saved_bouquets:** unique random share_code, name, items JSONB, wrapping_id, created_at; only if approved for MVP. Store IDs/counts, never prices or personal data; re-fetch current price/availability. Browser-only saves need no table. Templates table only when scheduled.

## Integrity and transaction
Relationships: order has many items and one zone/slot; item flower references preserve snapshots; slot inventory is per date; flower limits are per date. Add FKs, unique keys, positive quantities/capacity, nonnegative totals/counters, valid status checks and useful indexes (order number, token, idempotency, delivery_date/status, slot/date).

Order placement transaction: claim idempotency key; lock daily, date/slot and flower/date rows in stable order; re-read current data and calculate; validate cut-off/caps; insert order/items snapshots; increment counters; bind idempotency key; commit all or none. Sequence ensures unique order numbers.

Decide whether cancellation restores daily/flower/slot capacity, when limits become fixed, and whether admin overrides are allowed. Decide how price/availability changes affect already placed orders.

## RLS
Enable RLS everywhere. Anonymous reads only active catalogue/options/zones. No public direct order writes. Mutations through validated server code or narrow RPC. Check founder role server-side. Tracking exposes only one permitted order. Service-role credential stays server-only.
