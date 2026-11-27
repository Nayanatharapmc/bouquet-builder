# Bouquet Builder: Business Requirements Document

## 1. Overview

Bouquet Builder is a website and mobile-friendly application that lets customers in Sri Lanka design their own flower bouquet, stem by stem, while seeing the exact price update at every step. It is aimed first at the graduation season, when demand for bouquets is highest and customers often feel they are overcharged.

The business is run by two founders. Flowers are bought from wholesale dealers only after customers place orders, so there is no unsold stock. The founders wrap the bouquets and deliver them.

## 2. Problem Statement

Customers who buy ready-made bouquets cannot see what each flower costs, so they cannot tell whether the total is fair. Sellers can raise prices, especially in peak seasons such as graduation. Customers also have little say in the colours and flowers in the bouquet.

## 3. Goals and Objectives

- Give customers full price transparency for every flower in their bouquet.
- Let customers create a bouquet that fits their own colours and budget.
- Keep operations simple enough for a two-person team.
- Launch in time for a graduation season.

## 4. Target Users

- Students, family members and friends buying bouquets for graduations.
- Gift buyers for birthdays, anniversaries and other occasions.
- Admin users: the two founders, who manage prices, stock and orders.

## 5. Competitor Overview

The Sri Lankan market already has many online florists, including Kapruka, WishQue, Lassana, Shirohana and Bloom House. Most sell ready-made bouquets. Serendib Petals offers a custom bouquet builder, but it works by sending preferred colours and stem counts and receiving a confirmed quote, not a live running price. Bouquet Builder's difference is the live, per-stem price shown at every step.

## 6. Pricing Model

The customer pays the sum of the selected flowers' prices, plus a fixed wrapping and service charge, plus a delivery fee based on the delivery zone. The wrapping and service charge can be a flat amount or a percentage, to be decided once wholesale costs are known.

## 7. Functional Requirements

### 7.1 Customer features

- FR1: Browse a catalogue of flowers with photo, colour, price per stem and availability.
- FR2: Filter flowers by colour, type and price.
- FR3: Add or remove stems and see a bouquet preview and running total update instantly.
- FR4: Set an optional budget at the start, with a visual warning as the total nears or passes it.
- FR5: Choose wrapping style and add a card message.
- FR6: Choose a delivery zone, date and time slot, and see the delivery fee.
- FR7: Review an itemised price breakdown: each flower, wrapping and service charge, delivery, and total.
- FR8: Check out as a guest or with an account, and pay online or on delivery.
- FR9: Receive order confirmation and status updates by SMS, WhatsApp or email.
- FR10: Save a bouquet design and reorder it later.

### 7.2 Suggested extras

- Ready-made templates that customers can edit stem by stem.
- A build-me-a-bouquet-for-my-budget button.
- A graduation section, including matching flowers to gown or faculty colours.
- A photo of the finished bouquet sent before dispatch.
- Shareable bouquet links so a friend can see or split the cost.

### 7.3 Admin features

- FR11: Update flower prices and availability quickly, ideally in one table.
- FR12: Set a daily order limit and an order cut-off time.
- FR13: View incoming orders and a consolidated shopping list of flowers to buy from wholesalers.
- FR14: Update order status and upload the finished bouquet photo.
- FR15: Manage delivery zones and fees.

## 8. Non-Functional Requirements

- Performance: pages load in under 3 seconds on a typical mobile connection, and the running total updates instantly as stems are added.
- Mobile first: most customers will use phones, so every screen must work well on small screens.
- Availability: the site must stay reliable during peak graduation weeks.
- Security: customer details are stored securely, payments go through a trusted payment gateway, and card details are never stored by the app.
- Usability: a first-time customer should be able to build a bouquet and check out without help.
- Languages: English at launch, with Sinhala and Tamil planned.
- Accuracy: prices shown must always match the latest prices entered by the admin.
- Maintainability: the admin can update prices in minutes without a developer.
- Scalability: the system should handle a sudden rise in orders during graduation season.
- Privacy: customer phone numbers and addresses are used only for order delivery and updates.

## 9. Screen Descriptions (Wireframe Guide)

### 9.1 Home screen

A short headline such as Build your own bouquet, see every price. One main button, Start building. Below it, a row of ready-made templates and a graduation section.

### 9.2 Budget screen (optional step)

A slider where the customer sets a budget in rupees, with a Skip option.

### 9.3 Bouquet builder screen (main screen)

- Top: a bouquet preview that fills up as flowers are added.
- Middle: a scrollable flower gallery with colour filter chips. Each card shows a photo, name, price per stem, and plus and minus buttons.
- Bottom: a sticky bar with the running total and a Next button. The bar turns amber near the budget and red above it.

### 9.4 Wrapping and message screen

Choose the wrapping style, add a card message, and see the wrapping and service charge.

### 9.5 Delivery screen

Enter the address, pick a delivery zone, date and time slot, and see the delivery fee.

### 9.6 Order summary and payment screen

An itemised list: each flower with quantity and price, wrapping and service charge, delivery fee, and total. Below it, contact details and payment options.

### 9.7 Confirmation and tracking screen

Order number, expected delivery time, and status steps: received, flowers bought, bouquet made, out for delivery, delivered.

### 9.8 Admin dashboard

A price and availability table, a list of today's orders, a consolidated shopping list for the wholesaler, the daily order limit setting, and a button to upload the bouquet photo.

## 10. Assumptions and Open Questions

- Which wholesalers will supply flowers, and what are their minimum quantities?
- Will the wrapping and service charge be a flat amount or a percentage?
- Which cities will be covered at launch, and what are the delivery zones and fees?
- What is the order cut-off time, for example the evening before delivery?
- Which payment methods will be offered at launch?
- What are the launch date and target graduation season?

## 11. MVP Scope

The first release is a Minimum Viable Product (MVP) with only the basic requirements, so the founders can launch quickly and learn from real customers. The risks in the next section are noted now and handled one by one after release.

### In the MVP

- Flower catalogue with photos, colours and live prices.
- Bouquet builder with a running total and an itemised breakdown.
- Wrapping choice and card message.
- Delivery zone, date and time slot selection with delivery fee.
- Checkout with cash on delivery.
- Admin price table, order list and a shopping list for the wholesaler.
- Daily order limit and order cut-off time.
- Order confirmation and manual status updates.

### After the MVP

- Online card payments.
- Automatic SMS or WhatsApp updates.
- Ready-made templates and the budget helper.
- Saving and sharing bouquet designs.
- Bouquet photo before dispatch.
- Sinhala and Tamil languages.
- Customer accounts and reviews.

## 12. Risks and Challenges

| Risk | Why it matters | How to handle it | When |
| --- | --- | --- | --- |
| Wholesale price changes | Prices can rise between publishing a price and buying the flowers, especially in graduation season, which cuts the margin. | Update prices daily, keep a small buffer in the service charge, and set a short order cut-off. | Basic routine in the MVP, refine later |
| Flower shortages and substitutions | A wholesaler may run out of a flower overnight. | Agree a substitution policy, such as a similar flower in the same colour, and show it at checkout. | After the MVP |
| Limited fulfilment capacity | Custom bouquets take longer to make, and orders bunch around graduation days. | Daily order limit, cut-off time and per-flower stem limits. | MVP |
| Delivery problems | Flowers are fragile, and a late bouquet misses the event. | Fixed delivery zones, clear time slots, a trusted rider, and confirming the phone number at checkout. | MVP basics, improve later |
| Customer trust | A new site asking for payment in advance may worry people. | Cash on delivery first, photos of past bouquets, and later reviews. | MVP with cash on delivery, reviews later |
| Too many choices | Customers may not know which flowers look good together. | Ready-made templates and a budget helper. | After the MVP |
| Concurrency at checkout | Two customers could take the last stems or slot. | Database transactions and row locking, as described in the functional specification. | MVP |
| Legal and tax | Business registration, tax and payment gateway requirements. | Check with a local accountant before launch. | Before launch |
