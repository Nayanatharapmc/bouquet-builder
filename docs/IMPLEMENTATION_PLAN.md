# Bouquet Builder — Implementation Plan

## Scope baseline
Business brief defers online payment, templates, budget helper, saved/shared designs, automatic SMS/WhatsApp, finished photos, and additional languages. Later FSD addenda move email tracking, saved/shareable bouquets, and detailed preview into MVP. Include email tracking because it supports account-free links; recommend deferring saves/shares and advanced preview pending founder decision. Retain useful preview and live total.

## Phases

### 0. Decisions and foundation
Confirm scope, delivery, charge/currency rules, checkout fields, cancellation/capacity behavior. Before coding, read Next 16.4.6 docs under node_modules/next/dist/docs/ per AGENTS.md. Set up isolated Supabase staging/production, secrets, migrations, dev seeds, founder allowlist. Select commercial-use-compatible host after checking current terms and Next support.
**Exit:** reproducible non-production schema and no committed secrets.

### 1. Admin and catalogue
Founder auth; bulk price/availability/date-limit editor with optimistic conflict detection; wrapping, zones/fees, slots/capacity, daily limit, cut-off, charge config; flower photos and public active catalogue.
**Exit:** founders update operational data; customers see current prices.

### 2. Builder and quote
Mobile catalogue filters, quantity controls, immediate local subtotal, optional budget warning, useful preview, server quote/pure price function, wrapping/card step, itemized total. Defer detailed 30-stem canvas/history until approved and assets exist.
**Exit:** examples match founder-approved calculations; server ignores client prices.

### 3. Delivery, checkout, tracking
Zone/date/slot selection; atomic current-price/cut-off/daily/flower/date/slot checks, snapshots, sequence number, idempotency; guest COD; confirmation; name/phone/email/address; random tracking token, email, noindex read-only tracking and rate-limited order-number/phone fallback. Retry email failures without rolling back order.
**Exit:** end-to-end orders/tracking work and concurrent attempts respect caps.

### 4. Fulfilment and launch
Admin order filters/status transitions, cancellation rule, notes, date shopping list, exports; logs/alerts, backups, privacy/accessibility review, production email/runbook, realistic staging orders.
**Exit:** phone flow and founder fulfilment walkthrough succeed; provider terms/secrets checked.

### 5. Later
Browser saves/share links/order-again, templates/graduation discovery, advanced preview/history, gateway/webhooks/expiring holds, status notifications, finished photos, accounts/reviews, Sinhala/Tamil.

## Quality gates
When implementation starts, check pricing/rounding, charge formula, cut-off, capacity restoration and status transitions. Integration/concurrency checks cover all caps, duplicate checkout, admin edit conflict. Manually walk phone flow: catalogue → build → wrapping → delivery → review → COD → email → tracking. This planning task does not run tests.

## Founder decisions
1. Launch cities/areas, zone definitions/fees, time windows, per-date capacities, zone-specific capacity?
2. Whole LKR or decimal rupees? FSD says integer “cents”; what display/rounding?
3. Does wrapping option have own price? Is a separate flat/percentage service charge applied? Percentage base/rounding?
4. Confirm COD-only and required email. Are saved/shareable bouquets and advanced preview/history MVP or later?
5. Which email provider/account/sender? Tracking fallback if email unavailable?
6. Daily cap, cut-off, slot and flower/date limits. Do cancellations restore capacity? Can founders override?
7. Meaning of flower “available” when sourcing after orders; per-order min/max? What if wholesale supply fails after order?
8. Who supplies initial flower/wrapping names, prices, photos, founder contact and customer policies?
