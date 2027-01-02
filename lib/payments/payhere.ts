import { createHash, timingSafeEqual } from "node:crypto";

// PayHere Checkout API: https://support.payhere.lk/api-&-mobile-sdk/checkout-api
export type PayHereConfig = { merchantId: string; merchantSecret: string; checkoutUrl: string; siteUrl: string };
export type PaymentRequest = {
  orderNumber: number; amountMinor: number; customerName: string;
  phone: string; email: string; address: string; city: string;
};
export type PayHereNotification = {
  orderNumber: number; paymentId: string; statusCode: number; amountMinor: number;
  currency: string; method: string; statusMessage: string;
};

const CHECKOUT_URLS: Record<string, string> = {
  sandbox: "https://sandbox.payhere.lk/pay/checkout",
  live: "https://www.payhere.lk/pay/checkout",
};

/** Returns null until every PayHere setting is present, which keeps online payment switched off. */
export function readPayHereConfig(env: Record<string, string | undefined>): PayHereConfig | null {
  const merchantId = env.PAYHERE_MERCHANT_ID?.trim();
  const merchantSecret = env.PAYHERE_MERCHANT_SECRET?.trim();
  const siteUrl = env.SITE_URL?.trim().replace(/\/+$/, "");
  const checkoutUrl = CHECKOUT_URLS[env.PAYHERE_MODE?.trim() || "sandbox"];
  // Without the database key a payment could be taken but never recorded.
  if (!merchantId || !merchantSecret || !siteUrl || !checkoutUrl || !env.SUPABASE_SECRET_KEY) return null;
  return { merchantId, merchantSecret, siteUrl, checkoutUrl };
}

function md5Upper(value: string) { return createHash("md5").update(value).digest("hex").toUpperCase(); }

export function formatAmount(amountMinor: number) {
  return `${Math.floor(amountMinor / 100)}.${String(amountMinor % 100).padStart(2, "0")}`;
}

export function parseAmount(value: string): number | null {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(value);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

export function buildCheckoutFields(config: PayHereConfig, order: PaymentRequest): Record<string, string> {
  const orderId = String(order.orderNumber);
  const amount = formatAmount(order.amountMinor);
  const [firstName, ...rest] = order.customerName.trim().split(/\s+/);
  const orderPage = `${config.siteUrl}/order/confirmation/${orderId}`;
  return {
    merchant_id: config.merchantId,
    return_url: orderPage,
    cancel_url: orderPage,
    notify_url: `${config.siteUrl}/api/payments/payhere/notify`,
    first_name: firstName,
    last_name: rest.join(" ") || firstName,
    email: order.email,
    phone: order.phone,
    address: order.address,
    city: order.city,
    country: "Sri Lanka",
    order_id: orderId,
    items: `CRELORA bouquet, order ${orderId}`,
    currency: "LKR",
    amount,
    hash: md5Upper(config.merchantId + orderId + amount + "LKR" + md5Upper(config.merchantSecret)),
  };
}

/** Returns null unless PayHere's signature matches, so a forged notification is never acted on. */
export function verifyNotification(config: PayHereConfig, form: FormData): PayHereNotification | null {
  const read = (name: string) => { const value = form.get(name); return typeof value === "string" ? value : ""; };
  const merchantId = read("merchant_id");
  const orderId = read("order_id");
  const amount = read("payhere_amount");
  const currency = read("payhere_currency");
  const statusCode = read("status_code");
  const expected = Buffer.from(md5Upper(merchantId + orderId + amount + currency + statusCode + md5Upper(config.merchantSecret)));
  const received = Buffer.from(read("md5sig").toUpperCase());
  if (merchantId !== config.merchantId || expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  const amountMinor = parseAmount(amount);
  if (amountMinor === null || !/^\d{1,15}$/.test(orderId) || !/^-?\d{1,2}$/.test(statusCode)) return null;
  return {
    orderNumber: Number(orderId), paymentId: read("payment_id"), statusCode: Number(statusCode),
    amountMinor, currency, method: read("method"), statusMessage: read("status_message"),
  };
}
