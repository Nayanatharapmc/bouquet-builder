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

These are public client credentials. Do not put a Supabase service-role/secret key in a `NEXT_PUBLIC_` variable or in the browser client. This implementation does not need a service-role key.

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

This resets the **local** database, applies `supabase/migrations`, then runs `supabase/seed.sql`. The seed contains three sample flowers and uses their `unit_price_minor` values in cents of rupees (for example, `65000` means LKR 650.00).

Run the app and database authorization tests:

```powershell
npm run dev
npx supabase test db
```

Open `http://localhost:3000/flowers`; the three locally seeded flowers should appear with current database prices and availability. The home page uses the same live catalogue section. To stop the local Supabase stack, run `npx supabase stop`.

The migration creates a public, read-only `flower-photos` Storage bucket. `photo_path` can hold a full image URL, an app-relative path such as `/flowers/hero-bouquet.png`, or an object key in that bucket such as `rose.jpg`. Browser roles receive read access to available flowers and active delivery reference data only. They receive no write grants or access to orders, settings, admin records, or fulfilment capacity.

## Hosted project

Use a separate development/staging Supabase project. Review the migration target carefully before applying migrations; do not use `supabase db reset --linked` on production because remote reset is destructive. Apply versioned migrations to a non-production project with the Supabase migration workflow, then use its URL and publishable key in that environment's `.env.local`/deployment settings.

Type definitions in `types/database.types.ts` mirror the checked-in migrations. After changing the schema, regenerate and review them against the local stack:

```powershell
npx supabase gen types typescript --local > types/database.types.ts
```
