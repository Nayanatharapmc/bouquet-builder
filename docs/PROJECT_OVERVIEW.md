# Bouquet Builder — Project Overview

## Purpose and inputs
Bouquet Builder is a mobile-first Sri Lankan florist ordering site run by two founders. Customers choose stems with visible prices and a live total, then select wrapping and delivery. The founders buy flowers wholesale after orders arrive, arrange, and deliver. Graduation season is the first major use case.

Reviewed both complete supplied PDFs: the 6-page Business Requirements Document and 20-page Functional Specification Document (including later addenda). Inspected all three design references: homepage.png, mobile-uis.png, ui-wires.png. Images guide visual direction; they include features not consistently in MVP scope.

## Recommended MVP
- Active flower catalogue with image, type, colour, per-stem price, availability.
- Mobile bouquet builder with quantity controls, instant local total, and a helpful preview.
- Wrapping, optional card message, delivery zone/date/time slot, itemized review.
- Guest checkout, cash on delivery, customer name, phone, email, address.
- Confirmation email with order number and unguessable tracking link; read-only tracking and order-number/phone fallback.
- Protected two-founder admin: bulk flower pricing/availability/limits, wrapping, zones/fees, slots/capacity, settings, orders/status/notes, date-specific wholesale shopping list.
- Atomic checkout checks for current price, cut-off, daily order cap, flower/date cap, and slot capacity.
- Responsive accessible UI, validation, error handling, operational backup/export.

### Scope conflict
The business brief defers online payments, templates, budget helper, saved/shared designs, SMS/WhatsApp, finished photos, and Sinhala/Tamil. Later FSD addenda add email tracking to MVP and also move saved/shareable designs and detailed stem preview into MVP. This plan includes email tracking (needed for account-free tracking) and recommends deferring saved/shareable designs and the advanced preview until confirmed. Keep instant totals and a useful core preview.

## Customer workflow
Start → browse/filter → add/remove stems and see subtotal/preview → optional budget → wrapping/card → address, zone, date/slot → itemized review → COD order → email/tracking link → order status.

## Admin workflow
Founder sign-in → update catalogue/prices and operating limits → review orders → use date-specific shopping list for wholesaler purchase → record substitutions → update status: received → flowers bought → bouquet made → out for delivery → delivered. Cancellation only before flowers are bought.

## Business rules
Flower subtotal = sum(quantity × current unit price). Grand total = flower subtotal + wrapping/service charge + zone fee. FSD says the wrapping/service charge may be flat or a percentage of flower subtotal, but also assigns wrapping options their own price; charging both is unresolved. Server recalculates at checkout and stores immutable item name/price snapshots. Accept orders only before day-before cut-off and within daily, slot, and per-flower/date caps. Perform checks and writes in one PostgreSQL transaction with row locks. Use database-generated order number and idempotency key. MVP is COD. FSD says store integer “cents of rupees”; the business brief/designs do not settle decimal rupees, so confirm precision.

## Architecture direction
One Next.js App Router application for customer, admin, server APIs; Supabase PostgreSQL/Storage; Supabase Auth for founders; transactional email adapter. Keep pricing/checkout server-side and transactional; use RLS as defense in depth and never expose service credentials. Hosting is unresolved: the FSD addendum warns Vercel Hobby is restricted for commercial use. Verify current terms and Next compatibility before selection.

See [ARCHITECTURE.md](ARCHITECTURE.md), [DATABASE_DESIGN.md](DATABASE_DESIGN.md), [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
