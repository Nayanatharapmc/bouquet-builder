# Bouquet Builder — Architecture

## Goals
One maintainable app for two founders, phone-first ordering, accurate totals and capacity, low operations overhead. MVP is cash on delivery and does not handle card data.

## Proposed system
```mermaid
flowchart LR
 C[Customer browser] --> N[Next.js App Router]
 A[Founder browser] --> N
 N --> D[Domain services: quote, checkout, admin]
 D --> P[(Supabase PostgreSQL)]
 N --> S[Supabase Storage]
 D --> E[Transactional email]
 N --> H[Commercial-use-compatible host]
```

## Layers
- **UI:** Next.js App Router, React, Tailwind. Customer routes: home, catalogue/builder, checkout, confirmation, tracking. Protected admin: catalogue/settings, orders, shopping list. Builder draft stays client-side for instant feedback.
- **Server:** Route Handlers (or server actions for form mutations) validate requests and call shared domain functions. Use a small JSON API for quote, orders, tracking, and admin operations as appropriate.
- **Domain:** Pure pricing, cut-off, status, and shopping-list functions; transactional order placement; email adapter. The browser total is display-only.
- **Data:** Supabase PostgreSQL, versioned SQL migrations, development-only seed data. Checkout must use a PostgreSQL function/RPC or true single transaction; independent requests cannot guarantee atomicity.
- **Files:** Supabase Storage for catalogue photos and later finished photos. Public catalogue files; private order images via signed URLs if added.
- **Identity:** Supabase Auth for founders with a two-email allowlist and server role checks. Guest checkout; no customer account required.

## Flows
**Quote:** read active catalogue/config; client calculates display subtotal; quote endpoint validates IDs/counts and returns current database prices. Checkout recalculates.
**Checkout:** validate input and idempotency; transaction locks daily, date/slot, flower/date rows in stable order; re-reads prices/settings; checks cut-off and caps; inserts order/item snapshots; increments counters; binds idempotency key; commits. A conflict returns readable HTTP 409 and preserves the browser draft. Send email after commit; track failures for retry without undoing order. COD confirms on save. Gateway states/webhooks/expiring holds only if online payment is later added.
**Tracking:** random token at least 32 characters (store hash where practical); return only that order’s permitted fields; noindex page; rate-limited order-number/phone fallback with generic failures.
**Admin:** authorize every server mutation; bulk updates atomic with optimistic version checks; validate status transitions and cancellation rule; shopping list aggregates non-cancelled quantities per flower/date.

## Security/reliability
HTTPS, environment secrets, RLS on all tables; anonymous users read active catalogue/config only. No direct public order writes. Validate all input, rate-limit checkout/tracking, protect mutation origin, keep PII to founder workflows, never handle card details. Add logs/alerts and backup/export. Check Supabase plan inactivity/backup terms. Build accessible responsive controls.

## Environments/deployment
Local, staging, production with isolated Supabase data/secrets. Version migrations; no production samples. Configure email sender/domain, monitoring, runbook. Hosting TBD: verify commercial use and Next 16.4.6 compatibility; FSD flags Vercel Hobby restrictions.

## Repo fit
Current starter is App Router, Tailwind 4, TypeScript, Next 16.4.6, React 19.3; no Supabase/validation/mail/test dependency. Before code, read matching guides under node_modules/next/dist/docs/ as required by AGENTS.md.
