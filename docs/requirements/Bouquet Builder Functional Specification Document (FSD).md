# Bouquet Builder: Functional Specification Document (FSD)

## 1. Purpose and Scope

This document describes how Bouquet Builder will be implemented, based on the Business Requirements Document. It covers the architecture, tech stack with reasoning, database design, API specifications, business rules and deployment. It is written for the two founders, who will build and run the product.

## 2. Architecture Overview

Bouquet Builder is a single application: one codebase containing the customer website, the admin area and the back-end API, backed by one PostgreSQL database and a few third-party services.

Reasoning: two people cannot maintain many separate services. One codebase is quicker to build, easier to test and simpler to fix during the graduation rush. It can be split later if the business grows.

Main parts:

- Customer web app: the bouquet builder, checkout and order tracking, designed mobile first.
- Admin area: a protected section of the same app for prices, availability, orders and the wholesaler shopping list.
- API layer: server routes inside the same app that the front end and admin area call.
- Database and storage: PostgreSQL for data, file storage for flower photos and finished bouquet photos.
- External services: a payment gateway, an SMS or WhatsApp provider, and email.

## 3. Tech Stack and Reasoning

| Layer | Choice | Reasoning |
| --- | --- | --- |
| Front end | Next.js with React and TypeScript | Fast, mobile-friendly pages. React suits the instant running total. One language across front and back end. |
| Styling | Tailwind CSS | Quick to build clean, responsive screens without a designer-heavy process. |
| Back end | Next.js server routes in TypeScript | No separate server to run. Shares code and types with the front end. |
| Database | PostgreSQL (hosted on Supabase) | Data is relational: flowers, orders, items, zones. Prices have one source of truth. |
| File storage | Supabase Storage | Holds flower photos and bouquet photos with no extra setup. |
| Authentication | Supabase Auth for admins and optional customer accounts | Avoids building login and password handling from scratch. Guest checkout stays available. |
| Hosting | Vercel for the app, Supabase for data | Low-cost starting tiers, automatic deploys, and traffic spikes handled without managing servers. |
| Payments | A local gateway such as PayHere, plus cash on delivery | Works for Sri Lankan customers. The gateway handles card details, so the app never stores them. |
| Notifications | SMS or WhatsApp through a provider such as Twilio or a local SMS service | Customers respond quickly to these channels. |
| Email | A transactional email service such as Resend | Simple order confirmations and receipts. |

## 4. Data Model

All prices are stored in Sri Lankan rupees as whole numbers of cents to avoid rounding errors.

| Table | Key fields | Purpose |
| --- | --- | --- |
| flowers | id, name, colour, photo\_url, price\_per\_stem, is\_available, max\_stems\_per\_day | The catalogue and current prices. |
| wrapping\_options | id, name, photo\_url, price | Wrapping styles with their charges. |
| delivery\_zones | id, name, areas, fee, is\_active | Zones and delivery fees. |
| time\_slots | id, label, start\_time, end\_time, is\_active | Delivery windows. |
| orders | id, order\_number, customer\_name, phone, email, address, zone\_id, delivery\_date, slot\_id, card\_message, flowers\_total, wrapping\_charge, delivery\_fee, grand\_total, payment\_method, payment\_status, order\_status, created\_at | One row per customer order. |
| order\_items | id, order\_id, flower\_id, flower\_name, quantity, unit\_price | The stems in each bouquet. Name and price are copied so old orders never change when prices change. |
| saved\_bouquets | id, customer\_id or share\_code, name, items | Saved or shared bouquet designs. |
| templates | id, name, description, items | Ready-made bouquets customers can edit. |
| settings | key, value | Daily order limit, cut-off time, service charge rule. |
| admins | id, email, role | The two founders. |

Relationships: an order has many order items; each order item refers to one flower; each order refers to one zone and one time slot.

## 5. API Specifications

All endpoints return JSON and sit under the /api path. Public endpoints need no login. Admin endpoints require an authenticated admin session. Errors return a standard shape with a code and a plain message, and use normal HTTP status codes: 400 for invalid input, 401 for not signed in, 404 for not found, 409 for conflicts such as a full day, and 500 for server errors.

### 5.1 Public endpoints

| Method and path | Purpose | Main input | Main output |
| --- | --- | --- | --- |
| GET /api/flowers | List available flowers with prices | Optional colour and price filters | Array of flowers: id, name, colour, photo, price per stem, availability |
| GET /api/wrapping-options | List wrapping styles | None | Array of options with price |
| GET /api/delivery-zones | List active delivery zones | None | Array of zones with fee |
| GET /api/delivery-slots | Available dates and time slots | Date, zone | Slots with remaining capacity |
| GET /api/templates | Ready-made bouquet templates | None | Array of templates with items and total |
| POST /api/quote | Calculate the price of a bouquet | Items (flower id and quantity), wrapping id, zone id | Line items, flowers total, wrapping and service charge, delivery fee, grand total |
| POST /api/orders | Place an order | Quote input plus customer details, address, date, slot, card message, payment method | Order number, totals, payment link if paying online |
| GET /api/orders/{orderNumber} | Track an order | Order number and phone number | Status, items, totals, expected time, bouquet photo if ready |
| POST /api/bouquets | Save or share a bouquet design | Items, optional name | Share code |
| GET /api/bouquets/{shareCode} | Open a shared design | Share code | Items and current total |
| POST /api/payments/webhook | Receive payment results from the gateway | Gateway payload | Acknowledgement |

### 5.2 Admin endpoints

| Method and path | Purpose |
| --- | --- |
| PATCH /api/admin/flowers/{id} | Update price, availability or daily stem limit |
| POST /api/admin/flowers | Add a new flower |
| PUT /api/admin/flowers/bulk | Update many prices at once from the price table |
| GET /api/admin/orders | List orders, filter by delivery date and status |
| PATCH /api/admin/orders/{id}/status | Move an order to the next status and notify the customer |
| POST /api/admin/orders/{id}/photo | Upload the finished bouquet photo |
| GET /api/admin/shopping-list | Total stems per flower needed for a chosen delivery date |
| PUT /api/admin/settings | Change daily order limit, cut-off time and service charge rule |
| PUT /api/admin/delivery-zones/{id} | Update a zone and its fee |

### 5.3 Example: quote request and response

Request to POST /api/quote:

```json
{
  "items": [
    { "flowerId": 12, "quantity": 6 },
    { "flowerId": 4, "quantity": 3 }
  ],
  "wrappingId": 2,
  "zoneId": 1
}
```

Response:

```json
{
  "lineItems": [
    { "flowerId": 12, "name": "Red rose", "quantity": 6, "unitPrice": 15000, "lineTotal": 90000 },
    { "flowerId": 4, "name": "White lily", "quantity": 3, "unitPrice": 20000, "lineTotal": 60000 }
  ],
  "flowersTotal": 150000,
  "wrappingAndServiceCharge": 25000,
  "deliveryFee": 30000,
  "grandTotal": 205000,
  "currency": "LKR"
}
```

Amounts are in cents of rupees, so 150000 means 1,500.00 rupees. The numbers above are examples only.

## 5A. Concurrency Handling

Many customers can build bouquets at the same time without affecting each other, because the only shared resources are limited stock, delivery slots and the daily order limit, and these are protected at the moment an order is placed.

### Where concurrency is safe by design

- The bouquet in progress lives only in the customer's own browser. Two customers picking the same flowers never see or change each other's selections.
- Reading the flower catalogue, prices and zones is read-only, so any number of people can do it together.
- Quotes are calculated fresh from the database each time and change nothing, so they are safe to run in parallel.

### Where concurrency needs protection

These situations can clash when two customers check out at nearly the same moment:

- Both order stems from a flower that has a daily stem limit, and together they exceed it.
- Both take the last place under the daily order limit.
- Both take the last space in a delivery slot.
- Both receive the same order number.
- A payment notification arrives twice, or arrives before the customer returns to the site.
- The admin changes a price while a customer is checking out.

### Rules for handling each case

1. Single transaction at checkout: the final checks and the saving of the order happen together in one database transaction. Either the whole order is saved, or nothing is.
2. Row locking: inside the transaction, the rows for the affected flower limits, the day's order count and the chosen slot are locked while they are read and updated. A second customer waits a fraction of a second, then sees the updated numbers.
3. Polite failure: if a limit was reached while the customer was checking out, the server returns a 409 conflict error with a clear message, such as: Sorry, the red roses for that date have just run out. Please choose fewer stems or another date. The customer's bouquet stays in their browser so they can adjust it.
4. Database-generated order numbers: order numbers come from a database sequence, so two orders can never share a number.
5. Idempotent payment webhook: each payment notification carries a unique gateway reference. The server stores it and ignores any repeat, so an order is never paid or confirmed twice.
6. Price snapshot: at checkout the server recalculates prices once, saves them into the order items, and uses those saved values from then on. A price change a moment later affects only future orders. If the price changed since the customer last saw their total, the server shows the new total and asks them to confirm before charging.
7. Double-click protection: the Place order button is disabled after one click, and each checkout attempt carries a unique key, so a repeated request returns the same order and not a duplicate.
8. Stock reservation for online payment: when a customer goes to the payment gateway, the stems and slot are held for a short time, for example 15 minutes. If payment is not completed, the hold expires and the stock is released.
9. Admin edits: price and availability updates are written with a version number, so if both founders edit the same flower at once, the second save is told the record changed and must be reviewed before saving.

### Testing concurrency

- An automated test that places many orders for the same limited flower at the same time and confirms the limit is never exceeded.
- A test that sends the same payment notification twice and confirms only one confirmation happens.
- A test that sends the same checkout request twice and confirms only one order is created.
- A test where a price is changed during checkout and the customer sees the confirmation prompt.

### Why this is enough for the expected scale

A two-person business will receive far fewer simultaneous checkouts than a database can handle. Row locking inside a transaction is a simple, proven approach, and it needs no extra services such as queues or distributed locks.

## 6. Business Rules

1. The server always recalculates prices from the database. The browser's total is only for display, so customers cannot change prices.
2. Flowers total is the sum of quantity times current price for each stem type.
3. The wrapping and service charge is a flat amount or a percentage of the flowers total, set in settings.
4. The delivery fee comes from the selected zone.
5. Orders for a delivery date are accepted only before the cut-off time on the day before, and only while the daily order limit has not been reached.
6. A flower with a daily stem limit cannot exceed it across all orders for that date.
7. Once an order is placed, its prices are copied into the order and never change.
8. Order status moves in this order: received, flowers bought, bouquet made, out for delivery, delivered. Cancelled is allowed only before flowers are bought.
9. Every status change sends the customer an SMS or WhatsApp message.

## 7. Order Flow

1. The customer builds a bouquet. The page calls the quote endpoint as stems change, or calculates locally and confirms with the server before checkout.
2. The customer chooses wrapping, delivery zone, date and slot.
3. The server re-checks the quote, availability, cut-off and daily limit.
4. The order is saved as received. For online payment, the customer is sent to the gateway; for cash on delivery, the order is confirmed straight away.
5. The gateway calls the webhook, and the payment status is updated.
6. On the morning of delivery, the admin opens the shopping list, buys flowers, makes bouquets, uploads photos and updates statuses.

## 8. Security and Privacy

- All traffic uses HTTPS.
- Admin endpoints require sign-in, and only the two founder accounts have admin access.
- Card details never reach the app, because the payment gateway handles them.
- The server validates every input, including quantities and ids, and recalculates every price.
- Order tracking needs both the order number and the phone number, so others cannot browse orders.
- Customer phone numbers and addresses are used only for delivery and order updates, and are visible only to admins.
- Rate limits on public endpoints reduce spam orders.
- The database is backed up daily.

## 9. Performance and Reliability

- Flower, wrapping and zone lists are cached for a short time, and the cache is cleared whenever the admin changes a price.
- Flower photos are compressed and served through the hosting provider's image optimisation.
- The builder screen calculates the running total locally for instant feedback, and the server confirms the final price at checkout.
- Hosting scales automatically for the graduation rush, and the daily order limit protects the founders from taking more orders than they can fulfil.

## 10. Environments and Deployment

- Two environments: a staging site for testing and a production site for customers.
- Code is stored in a Git repository, and every change is deployed automatically after it is merged.
- Secret keys, such as payment and SMS credentials, are kept in environment settings and never in the code.
- Basic monitoring and error alerts are switched on before launch.

## 11. Testing Plan

- Automated tests for the price calculation, the cut-off rule and the daily limits, since these are the heart of the business.
- A manual walkthrough of the full order flow on a phone before launch.
- A test payment through the gateway's sandbox.
- A small trial with friends and family before the graduation season.

## 12. Suggested Build Phases

1. Phase 1, core: flower catalogue, bouquet builder with live total, checkout with cash on delivery, and a simple admin price table and order list.
2. Phase 2, launch ready: online payments, delivery slots and zones, SMS or WhatsApp updates, and the wholesaler shopping list.
3. Phase 3, nice to have: templates, budget helper, save and share bouquets, bouquet photos before dispatch, and Sinhala and Tamil languages.

## 13. Open Technical Questions

- Which payment gateway will be used, and what are its fees and onboarding steps?
- Which SMS or WhatsApp provider is cheapest for the expected volume?
- Will the service charge be flat or a percentage?
- Should customers need accounts, or is guest checkout enough for launch?
- Will a mobile app be needed, or is the mobile-friendly website enough?

Note for developers: all money values are stored and sent as whole numbers in cents of rupees, and only formatted as rupees on screen.

## 14. MVP Scope and Known Risks

The first release is an MVP with the basic requirements only. The risks found during planning are recorded here, and the full risk table is in the Business Requirements Document. They will be handled one by one after the MVP is released.

### Built in the MVP

- Flower catalogue, bouquet builder with live total, and server-side price quote.
- Wrapping choice and card message.
- Delivery zones, dates, time slots and fees.
- Checkout with cash on delivery, including the checkout transaction, row locking and database-generated order numbers from the concurrency section.
- Admin price table, order list, order status updates, shopping list, daily order limit, cut-off time and per-flower stem limits.
- Manual status updates, with the founders messaging customers themselves if needed.

### Left for after the MVP

- Online payment gateway, the payment webhook and the stock reservation during payment.
- Automatic SMS or WhatsApp and email notifications.
- Templates, budget helper, and saved or shared bouquets.
- Bouquet photo upload before dispatch.
- Customer accounts, reviews, and Sinhala and Tamil languages.
- A flower substitution policy shown at checkout.

### Risks to keep in mind while building

- Wholesale price changes: build the bulk price update screen early, so daily price updates take minutes.
- Capacity and delivery: make the daily order limit, cut-off time and delivery slots simple to change in settings, because they will need tuning in the first season.
- Shortages: store an order note field now, so the founders can record agreed substitutions even before an automatic policy exists.
- Trust: keep the order confirmation page clear and professional, with the founders' contact number.

## 15. MVP Build Plan (AI Agent Assisted)

The MVP can be built and hosted in a few hours by giving AI coding agents small, ordered jobs, with this document as their instruction sheet. The code is the quick part. Real wholesaler prices, delivery zones and test orders from friends will take longer than the code itself.

### Working rules for every round

- Give the agent this FSD, and only one round's job at a time.
- Review and run the result before starting the next round, because mistakes compound.
- Ask for tests on price calculation and limits before the code that uses them.
- Keep every secret key in environment settings, never in the code.
- Money is always stored as whole numbers in cents of rupees.

### Round overview

| Round | Job | Approx. time | You check |
| --- | --- | --- | --- |
| 1 | Accounts, project setup, database tables | 20 minutes | The app opens locally and the tables exist |
| 2 | Admin area | 1 hour | You can sign in and edit flower prices |
| 3 | Bouquet builder and price quote | 1 hour | Totals match a hand calculation |
| 4 | Checkout, orders and shopping list | 1 hour | A test order saves and limits hold |
| 5 | Tests, deployment, test orders | 30 to 45 minutes | Live site works on both phones |

### Round 1: Setup (about 20 minutes)

Your tasks: create a hosting account (Vercel), a database account (Supabase) and a code repository.

Agent instruction:

```text
Create a Next.js project with TypeScript and Tailwind CSS. Connect it to a Supabase PostgreSQL database using environment variables. Create the tables from section 4 of the FSD: flowers, wrapping_options, delivery_zones, time_slots, orders, order_items, settings and admins. Store all money as integer cents of rupees. Add a seed script with 8 sample flowers, 2 wrapping options, 3 delivery zones and 3 time slots. Confirm the app runs locally.
```

### Round 2: Admin area (about 1 hour)

Agent instruction:

```text
Build a protected admin area using Supabase Auth, allowing only the email addresses of the two founders. Add a price table where all flowers show in one editable grid with price per stem, availability and daily stem limit, saved in one bulk action. Add screens to manage delivery zones, time slots, wrapping options, and settings: daily order limit, cut-off time, and wrapping and service charge (flat amount or percentage). Add a version number to flowers so a second simultaneous edit is rejected with a clear message.
```

### Round 3: Bouquet builder and quote (about 1 hour)

Agent instruction:

```text
Build the mobile-first customer builder screen: a bouquet preview at the top, a flower gallery with colour filters in the middle, plus and minus buttons per flower, and a sticky bottom bar showing the running total. Add an optional budget slider at the start, with the bar turning amber near the budget and red above it. Calculate the total locally for instant feedback. Build POST /api/quote exactly as described in section 5 of the FSD, recalculating every price from the database on the server. Write automated tests for the quote calculation first.
```

### Round 4: Checkout, orders and shopping list (about 1 hour)

Agent instruction:

```text
Build the wrapping and card message step, the delivery step with zone, date and time slot, and the order summary with cash on delivery. Build POST /api/orders so the final checks and the saving of the order happen in one database transaction with row locking, following section 5A of the FSD: recalculate prices, check the cut-off time, daily order limit, slot capacity and per-flower stem limits, copy flower names and prices into order_items, and use a database sequence for order numbers. Return a 409 error with a clear message if a limit was reached. Disable the place order button after one click and accept a unique key per attempt so repeats do not create duplicate orders. Build the confirmation page with order number and the founders' contact number. In the admin area, add an order list filtered by delivery date, status updates in the order set out in section 6, an order note field, and a shopping list page totalling stems per flower for a chosen delivery date.
```

### Round 5: Tests, deployment and test orders (30 to 45 minutes)

Agent instruction:

```text
Add automated tests for: the price calculation, the cut-off rule, the daily order limit, per-flower stem limits, and many simultaneous orders for the same limited flower never exceeding the limit. Deploy to Vercel with the environment variables set. Run the full flow on a mobile viewport and fix any layout problems.
```

Your tasks: place two or three test orders on your own phones, check the shopping list matches, then delete the test orders.

### Before sharing with real customers

- Replace sample flowers with real wholesale prices and set a small buffer in the service charge.
- Set realistic delivery zones, fees, slots, daily limit and cut-off time.
- Check business registration and tax basics with a local accountant.
- Start with friends and family, and keep the daily limit low.
- Keep a way to contact customers directly, since automatic messages are not in the MVP.

## 16. Order Tracking Without an Account

Customers do not need an account to follow their order. After checkout, the server sends a confirmation email containing a personal tracking link. One tap on the link opens that customer's order page, so nobody has to remember an order number.

### How it works

1. Email address becomes a required field at checkout, alongside name, phone and address.
2. When the order is saved, the server creates a long random tracking token (at least 32 random characters) and stores it on the order.
3. The confirmation page and the confirmation email both show the tracking link, which looks like the site address followed by /track/ and the token.
4. The tracking page shows the current status, items, totals, delivery date and slot, and the founders' contact number.
5. Backup route: a Track my order page where the customer enters the order number and phone number.

### Rules

- The token is random and unguessable, so it cannot be used to browse other orders.
- The tracking page is read-only and shows only that one order.
- Tracking pages are not indexed by search engines.
- Rate limits apply to the order number and phone number lookup, to stop guessing.
- In the MVP, the founders update statuses by hand. Sending an email on every status change is a small later addition, since the email service is already in place.

### Data model change

Add to the orders table: tracking\_token (unique, indexed) and email (required).

### API change

GET /api/orders/by-token/{token}: public, returns the same order details as the order number lookup.

## 17. Free-Tier Plan for the MVP

The MVP should cost close to nothing, so a slow start or a failed business loses very little. Free plans change often, so check each provider's current terms before relying on them.

| Need | Free choice | Limits and cautions |
| --- | --- | --- |
| Confirmation emails | Resend free plan | 3,000 emails a month, capped at 100 a day, no card needed. One email per order covers roughly 100 orders a day. |
| Database, login, photo storage | Supabase free plan | Free projects pause after a week of inactivity, and there are no automatic backups. Add a small daily scheduled task that reads from the database so it never goes idle, and export orders by hand every week. |
| App hosting | A free host that allows commercial use, for example Cloudflare Pages or Netlify | Vercel's free Hobby plan is restricted to non-commercial use, and a shop that takes orders is commercial, so the site could be paused. Confirm the chosen host's terms before launch. |
| Code repository | GitHub free | Enough for two people. |
| Payments | Cash on delivery only | No gateway fees. Online payment is added after the MVP. |
| Customer notifications | Email only | SMS and WhatsApp have per-message costs, so they wait until after the MVP. |
| Domain name | Paid, a small yearly cost | The only unavoidable cost. A free subdomain from the host can be used while testing. |
| Error monitoring | Free tier of a monitoring service, or the host's logs | Enough to spot problems at this scale. |

### Cost-saving rules

- Compress flower photos before uploading to stay within storage and bandwidth limits.
- Do not add paid services until real orders justify them.
- Review usage after the first two weeks, and upgrade only a service that is actually near its limit.
- Export all orders and flower data weekly to a spreadsheet, since the free database has no automatic backups.

### Changes to earlier sections

- Section 3, hosting: replace Vercel with a free host that allows commercial use. The Next.js app can run on Cloudflare Pages or Netlify, but confirm compatibility during setup.
- Section 3, notifications: for the MVP, email replaces SMS and WhatsApp.
- Section 14 and section 15: confirmation email with tracking link moves into the MVP, and Round 4 gains the email step below.

### Added instruction for Round 4

```text
Make email a required checkout field. When an order is saved, generate a random tracking token of at least 32 characters, store it on the order, and send a confirmation email through Resend containing the order summary and a tracking link. Build the read-only tracking page at /track/{token}, set it to be excluded from search engines, and add a Track my order page that accepts an order number and phone number, with rate limiting. Add a GET /api/orders/by-token/{token} endpoint.
```

## 18. Saving Favourite Bouquets Without an Account

Customers can save a bouquet and come back to edit it or order it again, without creating an account. The MVP uses two routes that work together: saving in the customer's own browser, and a share link. A third route, reordering from the confirmation email, is added with almost no extra work.

### Route 1: Saved in the browser

- When the customer taps Save, the bouquet (flower ids, quantities, wrapping choice and a name) is stored in the browser's local storage on their device.
- A My saved bouquets list on the site reads from local storage, so the bouquets are there the next time they visit on the same phone.
- Only flower ids and quantities are saved, never prices. Prices are fetched fresh each time the bouquet is opened, so the customer always sees today's total.
- Limitation: saved bouquets are lost if the customer clears browser data or switches device. The Save screen should say this in one short line and offer the share link as a backup.

### Route 2: Share link

- When the customer taps Save or Share, the server stores the bouquet in the saved\_bouquets table and returns a short random code, giving a link of the site address followed by /b/ and the code.
- Opening the link loads the bouquet into the builder, ready to edit or order, with current prices.
- The customer can keep the link in their messages, email it to themselves, or send it to a friend.
- If a flower in the saved bouquet is no longer available, the builder shows which stem is unavailable and suggests a similar flower in the same colour, and the customer decides.
- Saved bouquet codes do not expire in the MVP. The founders can delete old ones from the database later if storage grows.

### Route 3: Order this bouquet again (email link)

- The order confirmation email includes an Order this bouquet again link. It opens the builder with that order's flowers, using current prices.
- This uses the same mechanism as the share link: at checkout, the server also creates a saved bouquet for the order and links to it in the email.

### Data model and API

The saved\_bouquets table already exists. Update it to: id, share\_code (unique, random, at least 10 characters), name (optional), items (flower id and quantity pairs), wrapping\_id (optional), created\_at. No customer reference is needed in the MVP.

Endpoints, already listed in section 5, apply as follows:

- POST /api/bouquets: saves a bouquet and returns the share code.
- GET /api/bouquets/{shareCode}: returns the items, with current prices and availability.

### Rules

- Quantities and flower ids are validated on the server before saving, and a bouquet is limited to a sensible maximum number of stems.
- Rate limits apply to POST /api/bouquets to stop spam.
- Share codes are random and unguessable, and a saved bouquet contains no personal details.
- Saved bouquets are never treated as an order. Stock, limits and prices are checked only at checkout, as described in section 5A.

### After the MVP

Optional customer accounts, so saved bouquets follow the customer across devices. A one-time email login link is a good fit, because it needs no passwords.

### Instruction for the build agent (add to Round 3)

```text
Add a Save bouquet button to the builder. Store the bouquet (flower ids, quantities, wrapping id and name, but no prices) in the browser's local storage, and add a My saved bouquets page that lists them and reopens them in the builder with current prices. Also build POST /api/bouquets and GET /api/bouquets/{shareCode} as in sections 5 and 18 of the FSD, with a random share code of at least 10 characters, validation, and rate limiting. Add a /b/{shareCode} page that loads the bouquet into the builder and flags any flower that is no longer available. In the order confirmation email, include an Order this bouquet again link that uses the same mechanism.
```

## 19. Live Bouquet Preview

The bouquet preview at the top of the builder screen grows as flowers are added. The MVP uses layered flower pictures: each stem type has a transparent image, and the preview draws one picture per stem on a bouquet canvas. A separate decision document for the founders compares this approach with the alternatives.

### How it works

1. For each flower type, the founders prepare one transparent image of a single bloom with its stem, in PNG or WebP format, about 300 pixels wide and under 40 kilobytes.
2. The preview area is one canvas, or a stack of positioned image elements, in the shape of a bouquet.
3. A fixed layout pattern gives each stem position a place, an angle and a size. Position 1 is the centre, and later stems fan outward and slightly back in a dome shape. The pattern is a list of coordinates stored in the code.
4. When the customer taps plus on a flower, the next free position receives that flower's picture, with a short fade-in. When they tap minus, the most recently added stem of that type is removed.
5. A small random rotation and offset, seeded by the stem position so it is the same every time, makes the bouquet look natural and not mechanical.
6. Above a set number of stems, for example 30, the preview stops adding pictures, shows the full count in text, and the layout shrinks stems slightly to fit.
7. A wrapping picture is drawn over the lower part of the stems, and changes when the customer chooses a different wrapping style.

### Step-by-step history

- After each plus or minus tap, the builder stores a lightweight snapshot: the list of stems at that moment, not an image.
- A timeline strip under the preview shows the steps. Tapping a step redraws the bouquet as it was at that point, so the customer can see how it grew and go back.
- Snapshots exist only in the browser during the session, and the final bouquet is saved as flower ids and quantities, as described in section 18.

### Performance rules

- Every flower image is compressed and kept under 40 kilobytes, and all are loaded once and reused.
- Images for the flowers in the catalogue are preloaded when the builder opens.
- Drawing runs in the browser, so no server call or image generation is needed per tap.
- The preview must stay smooth on low-cost phones, which means redrawing only the stem that changed where possible.

### Honesty note

The preview is an illustration. A line beneath it states that the final bouquet may look slightly different, because real flowers vary in size and arrangement. The finished bouquet photo before dispatch comes after the MVP.

### Data model change

Add to the flowers table: preview\_image\_url, and optional preview\_scale for flowers that are larger or smaller than average. Add to wrapping\_options: preview\_image\_url.

### Instruction for the build agent (add to Round 3)

```text
Build the bouquet preview as described in section 19 of the FSD. Add preview_image_url and preview_scale to flowers, and preview_image_url to wrapping_options. Draw one transparent image per stem on a canvas using a fixed dome layout of 30 position slots, each with x, y, angle and scale, and a deterministic small random variation per slot. Add a fade-in on adding a stem, removal of the latest stem of a type on minus, a smaller layout above 30 stems with the full count shown as text, and a wrapping image drawn over the lower stems. Keep a history of stem lists per tap, and show a timeline strip under the preview where tapping a step redraws that state. Preload all flower images, and keep the preview smooth on low-end phones. Show the line: The final bouquet may look slightly different from this illustration.
```
