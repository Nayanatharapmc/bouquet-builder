import assert from "node:assert/strict";
import { test } from "node:test";
import { receiptProblem, whatsAppLink } from "../lib/payments/receipts.ts";

test("only small photos and PDFs are accepted as receipts", () => {
  assert.equal(receiptProblem({ type: "image/jpeg", size: 200_000 }), null);
  assert.equal(receiptProblem({ type: "application/pdf", size: 200_000 }), null);
  assert.ok(receiptProblem({ type: "text/html", size: 10 }));
  assert.ok(receiptProblem({ type: "image/png", size: 6 * 1024 * 1024 }));
  assert.ok(receiptProblem({ type: "image/png", size: 0 }));
});

test("local phone numbers become international WhatsApp links", () => {
  for (const phone of ["0771234567", "+94771234567", "771234567"]) assert.equal(whatsAppLink(phone, "Hi & thanks"), "https://wa.me/94771234567?text=Hi%20%26%20thanks");
  assert.equal(whatsAppLink("123", "Hi"), null);
});
