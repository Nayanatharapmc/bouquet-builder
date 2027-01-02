import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { buildCheckoutFields, formatAmount, parseAmount, readPayHereConfig, verifyNotification } from "../lib/payments/payhere.ts";

const md5 = (value: string) => createHash("md5").update(value).digest("hex").toUpperCase();
const env = { PAYHERE_MERCHANT_ID: "121XXXX", PAYHERE_MERCHANT_SECRET: "test-secret", SITE_URL: "https://shop.example/", SUPABASE_SECRET_KEY: "k" };
const config = readPayHereConfig(env)!;

function notification(changes: Record<string, string> = {}) {
  const fields: Record<string, string> = { merchant_id: "121XXXX", order_id: "42", payment_id: "320", payhere_amount: "4250.00", payhere_currency: "LKR", status_code: "2", method: "VISA", status_message: "ok" };
  const md5sig = md5("121XXXX" + "42" + "4250.00" + "LKR" + "2" + md5("test-secret"));
  const form = new FormData();
  for (const [name, value] of Object.entries({ ...fields, md5sig, ...changes })) form.set(name, value);
  return form;
}

test("online payment stays off until every setting is present, and defaults to the sandbox", () => {
  for (const name of Object.keys(env)) assert.equal(readPayHereConfig({ ...env, [name]: "" }), null, name);
  assert.equal(readPayHereConfig({ ...env, PAYHERE_MODE: "typo" }), null);
  assert.equal(config.checkoutUrl, "https://sandbox.payhere.lk/pay/checkout");
  assert.equal(readPayHereConfig({ ...env, PAYHERE_MODE: "live" })?.checkoutUrl, "https://www.payhere.lk/pay/checkout");
});

test("amounts convert exactly in both directions", () => {
  assert.equal(formatAmount(425005), "4250.05");
  assert.equal(parseAmount("4250.05"), 425005);
  assert.equal(parseAmount("4250.5"), 425050);
  assert.equal(parseAmount("4250"), 425000);
  assert.equal(parseAmount("-1.00"), null);
  assert.equal(parseAmount("1,000.00"), null);
});

test("checkout fields carry PayHere's hash and never the secret", () => {
  const fields = buildCheckoutFields(config, { orderNumber: 42, amountMinor: 425000, customerName: "Nimal", phone: "0771234567", email: "n@example.test", address: "12 Road", city: "Colombo" });
  assert.equal(fields.hash, md5("121XXXX" + "42" + "4250.00" + "LKR" + md5("test-secret")));
  assert.equal(fields.notify_url, "https://shop.example/api/payments/payhere/notify");
  assert.equal(fields.last_name, "Nimal");
  assert.ok(!Object.values(fields).some((value) => value.includes("test-secret")));
});

test("only a correctly signed notification is accepted", () => {
  assert.deepEqual(verifyNotification(config, notification()), { orderNumber: 42, paymentId: "320", statusCode: 2, amountMinor: 425000, currency: "LKR", method: "VISA", statusMessage: "ok" });
  const forgeries: Record<string, string>[] = [{ order_id: "43" }, { payhere_amount: "1.00" }, { status_code: "0" }, { merchant_id: "999" }, { md5sig: "" }, { md5sig: "A".repeat(32) }];
  for (const changes of forgeries) {
    assert.equal(verifyNotification(config, notification(changes)), null, JSON.stringify(changes));
  }
});
