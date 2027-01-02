# Supabase local setup

## Configuration

The app reads only these public client values:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-local-publishable-or-anon-key
```

If `.env.local` does not exist, copy `.env.example` to create it; if it already exists, keep it and edit only the two Supabase values:

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

For a hosted project, use the Project URL and publishable key from the Supabase dashboard. For local development, `npx supabase status` shows the API URL and local anon key; the legacy local anon key is accepted in the publishable-key variable. Restart Next.js after changing `.env.local`.

These are public client credentials. Do not put a Supabase service-role/secret key in a `NEXT_PUBLIC_` variable or in the browser client. Only online payments and order emails need a secret key, kept on the server.

## Run the local database

Install Docker Desktop and the Supabase CLI if they are not already available. The supported npm install is a project dev dependency:

```powershell
npm install supabase --save-dev
npx supabase start
npx supabase status
```

Copy the local API URL and anon/publishable key reported by `supabase status` into `.env.local`. The first `supabase start` downloads the local Supabase services.

Apply the migrations and load the development-only flower rows:

```powershell
npx supabase db reset
```

This resets the **local** database, applies `supabase/migrations`, then runs `supabase/seed.sql`. The development seed contains nine flower choices and three greenery choices across colours and price bands, three wrapping choices, three Colombo-area delivery zones, three example time slots, and sample order settings. The catalogue demo photos are photorealistic generated images in `public/flowers`; replace them with your own product photos before launch. These are local demo data; replace them with your real catalogue and delivery setup before accepting hosted orders. Prices use minor LKR units (for example, `65000` means LKR 650.00).

If the local database already contains the original demo catalogue and you want to keep its orders, run `supabase/dev-seed-greenery.sql` in the local Studio SQL Editor (`http://localhost:54323`). It upserts only the three greenery examples and does not reset the database.

Run the app and database authorization tests:

```powershell
npm run dev
npx supabase test db
```

Open `http://localhost:3000`; the homepage, `/flowers`, and `/builder` read current database flowers and prices. Complete the customer flow at `/builder/wrapping`, `/builder/delivery`, and `/builder/summary`; place a local cash-on-delivery order, then use `/track` with its order number and phone. To stop the local Supabase stack, run `npx supabase stop`.

The migration creates a public-read `flower-photos` Storage bucket with admin-only uploads, updates, and deletes. `photo_path` can hold a full image URL, an app-relative path such as `/flowers/hero-bouquet.png`, or an object key in that bucket such as `flowers/rose.jpg`. Browser roles receive read access to available flowers and active delivery reference data only. They receive no access to orders, settings, or fulfilment capacity.

## Create the first admin account

There is no public admin sign-up. Create each founder account in Supabase Authentication (or invite them), then grant admin access. To use the helper, replace `replace-with-founder-email@example.com` in `supabase/seed_admin_membership.sql` with the exact Auth email, then run the file in the local Supabase Studio SQL Editor at `http://127.0.0.1:54323`. It creates or reactivates the founder membership row; the password is managed separately by Supabase Auth.

You can also add the membership row directly after copying the Auth user UUID and email:

```sql
insert into public.admins (user_id, email, role, is_active)
values ('AUTH_USER_UUID', 'founder@example.com', 'founder_admin', true);
```

Use the exact email on the Auth account. Repeat for the second founder. Open `/admin/login` and sign in with that account. To revoke access, set `is_active = false` in the trusted SQL editor. Signed-in users cannot add or edit admin rows themselves. The app verifies the Supabase session and admin membership on protected routes; RLS separately gates every catalogue write and photo upload. No service-role key is used for admin access.

## Verify admin CRUD and access policies

Run the local database authorization suite after `npx supabase db reset`:

```powershell
npx supabase test db
```

`supabase/tests/admin_crud_rls.test.sql` checks create, update (including price and availability), delete, and non-admin denial for flowers, zones, and wrapping options. The test fixtures roll back at the end. You can also sign in locally and use the dashboard to exercise the same forms against the seeded catalogue.

`supabase/tests/customer_order_flow.test.sql` checks current-price quoting, date-slot availability, price-change confirmation, anonymous checkout through the restricted function, order item price snapshots, capacity counters, and phone-verified tracking. Order writes run in one database transaction; the app does not get direct table access. A wrapping option price is added to the configured service charge. For a fixed service charge, `settings.service_charge_value` is in LKR; for percentage mode it is a percentage of the flower subtotal. Missing settings prevent checkout.

The local seed configures the time slots and order rules. In a hosted project, save the order settings at `/admin/settings` and add active time slots at `/admin/time-slots` before accepting orders. Changing the daily limit also updates future slot capacities that were copied from the old limit. The slot availability function creates per-date capacity rows on demand, using the daily order limit as the default; an existing `delivery_slot_inventory` row is respected as a custom capacity override.

`supabase/tests/admin_orders.test.sql` checks that only active admins can read orders and the shopping list, that statuses move one step at a time, that cancelling is allowed only before flowers are bought, and that cancelling frees the daily, slot, and flower-stem capacity.

## Bank transfers

Add the account under **Admin → Order settings → Bank transfer**. No environment settings are needed. The order holds its slot for 3 hours while the customer transfers the money and uploads a receipt, then for as long as the receipt waits for an admin. The order becomes `received` only when an admin confirms it. Receipts are in the private `payment-receipts` storage bucket; customers can add files for their own order but can never read them back.

## Online payments and gifts

PayHere stays hidden until all of these server-only values are set: `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `SUPABASE_SECRET_KEY` and `SITE_URL`. `PAYHERE_MODE` is `sandbox` unless set to `live`. The secret key is the one exception to the no-service-role rule above: it is used only to record payments and to send order emails.

1. Create a [PayHere sandbox account](https://sandbox.payhere.lk/merchant/sign-up), add your site's domain under Integrations, and copy the Merchant ID and that domain's Merchant Secret.
2. PayHere must be able to reach `SITE_URL/api/payments/payhere/notify`, so test payments on a public staging site. On `localhost` an order stays at "Waiting for your payment".
3. Pay with a card from PayHere's [sandbox test cards](https://support.payhere.lk/sandbox-and-testing).

An online order holds its slot and stems for 15 minutes and becomes `received` only after a correctly signed notification. Cancelling a paid order marks it `refund_due`; refund it in the PayHere portal, then record that on the order page. `payment_events` keeps every notification, including second payments and wrong amounts that need checking by hand.

Run `npm test` for the signature and amount checks, and `npx supabase test db` for the payment rules.

## Order confirmation emails

Emails stay off until `RESEND_API_KEY`, `EMAIL_FROM`, `SUPABASE_SECRET_KEY` and `SITE_URL` are all set. Orders placed while emails are off never get one later.

1. Create a [Resend](https://resend.com) account and [verify your domain](https://resend.com/domains). Until then, `onboarding@resend.dev` can send only to your own Resend account address.
2. The free plan allows [100 emails a day and 3,000 a month](https://resend.com/docs/knowledge-base/account-quotas-and-limits).

A cash order is emailed when it is placed, and an online order when its payment is confirmed. A failed email is tried up to six times over two days, whenever another order arrives or an admin opens the orders page. The order page shows whether the email was sent.

## Hosted project

Use a separate development/staging Supabase project. Review the migration target carefully before applying migrations; do not use `supabase db reset --linked` on production because remote reset is destructive. Apply versioned migrations to a non-production project with the Supabase migration workflow, then use its URL and publishable key in that environment's `.env.local`/deployment settings.

Type definitions in `types/database.types.ts` mirror the checked-in migrations. After changing the schema, regenerate and review them against the local stack:

```powershell
npx supabase gen types typescript --local > types/database.types.ts
```
