import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOrderConfirmation, readEmailConfig, sendOrderConfirmation, type OrderEmail } from "../lib/email/order-confirmation.ts";

const env = { RESEND_API_KEY: "re_test", EMAIL_FROM: "CRELORA <orders@shop.example>", SITE_URL: "https://shop.example/", SUPABASE_SECRET_KEY: "k" };
const config = readEmailConfig(env)!;
const order: OrderEmail = {
  id: "11111111-1111-4111-8111-111111111111", trackingToken: "a".repeat(36), orderNumber: 42, customerName: "<b>Ann</b>", email: "ann@example.test",
  address: "1 Road", recipientName: null, deliveryDate: "2027-02-14", slotLabel: "Morning", zoneName: "Colombo", wrappingName: null,
  wrappingPriceMinor: 0, serviceChargeMinor: 0, deliveryFeeMinor: 35000, grandTotalMinor: 125050, paidOnline: false, items: [{ name: "Rose", quantity: 3, lineTotalMinor: 90050 }],
};

test("emails stay off until every required setting is present", () => {
  for (const name of Object.keys(env)) assert.equal(readEmailConfig({ ...env, [name]: " " }), null, name);
});

test("the email has the tracking link, total and payment wording, with customer text escaped", () => {
  const cash = buildOrderConfirmation(order, config.siteUrl);
  for (const body of [cash.html, cash.text]) {
    assert.ok(body.includes(`https://shop.example/track/${"a".repeat(36)}`));
    assert.ok(body.includes("LKR 1,250.50") && body.includes("cash"));
    assert.ok(body.includes("Sun, 14 Feb 2027"));
  }
  assert.ok(!cash.html.includes("<b>Ann"));
  const gift = buildOrderConfirmation({ ...order, paidOnline: true, recipientName: "Bea" }, config.siteUrl);
  assert.ok(gift.text.includes("Gift for: Bea") && gift.text.includes("nothing to pay") && !gift.text.includes("cash"));
});

test("a retry uses the same idempotency key, and failures return a reason", async () => {
  const keys: Array<string | null> = [];
  const reply = (status: number, body: unknown) => (async (_url: unknown, init?: RequestInit) => {
    keys.push(new Headers(init?.headers).get("Idempotency-Key"));
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  assert.equal(await sendOrderConfirmation(config, order, reply(429, { name: "daily_quota_exceeded" })), "429 daily_quota_exceeded");
  assert.equal(await sendOrderConfirmation(config, order, reply(200, { id: "x" })), null);
  assert.ok(keys[0] && keys[0] === keys[1]);
  assert.equal(await sendOrderConfirmation(config, order, (async () => { throw new TypeError("offline"); }) as typeof fetch), "TypeError");
});
