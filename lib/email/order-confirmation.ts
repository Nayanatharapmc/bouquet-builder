import { formatDeliveryDate } from "../orders/dates.ts";

export type OrderEmail = {
  id: string; trackingToken: string; orderNumber: number; customerName: string; email: string; address: string;
  recipientName: string | null; deliveryDate: string; slotLabel: string; zoneName: string; wrappingName: string | null;
  wrappingPriceMinor: number; serviceChargeMinor: number; deliveryFeeMinor: number; grandTotalMinor: number;
  paidOnline: boolean; items: Array<{ name: string; quantity: number; lineTotalMinor: number }>;
};

export type EmailConfig = { apiKey: string; from: string; replyTo: string | null; siteUrl: string };

/** Returns null until every required setting is present, which keeps emails switched off. */
export function readEmailConfig(env: Record<string, string | undefined>): EmailConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  const siteUrl = env.SITE_URL?.trim().replace(/\/+$/, "");
  if (!apiKey || !from || !siteUrl || !env.SUPABASE_SECRET_KEY?.trim()) return null;
  return { apiKey, from, replyTo: env.EMAIL_REPLY_TO?.trim() || null, siteUrl };
}

const lkr = (minor: number) => `LKR ${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export function buildOrderConfirmation(order: OrderEmail, siteUrl: string) {
  const link = `${siteUrl}/track/${encodeURIComponent(order.trackingToken)}`;
  const payment = order.paidOnline
    ? "Your payment is confirmed. There is nothing to pay on delivery."
    : `Please have ${lkr(order.grandTotalMinor)} ready in cash when your bouquet arrives.`;
  const details: Array<[string, string]> = [
    ...(order.recipientName ? [["Gift for", order.recipientName] as [string, string]] : []),
    ["Delivery", `${formatDeliveryDate(order.deliveryDate)}, ${order.slotLabel}`],
    ["Address", `${order.address} (${order.zoneName})`],
  ];
  const lines: Array<[string, string]> = [
    ...order.items.map((item): [string, string] => [`${item.quantity} × ${item.name}`, lkr(item.lineTotalMinor)]),
    [`Wrapping: ${order.wrappingName ?? "Simple & natural"}`, lkr(order.wrappingPriceMinor)],
    ...(order.serviceChargeMinor ? [["Service charge", lkr(order.serviceChargeMinor)] as [string, string]] : []),
    ["Delivery fee", lkr(order.deliveryFeeMinor)],
  ];
  const intro = `Thank you, ${order.customerName}. We’ve received your order and will prepare it fresh.`;
  const privacy = "Anyone with this link can see the order, so share it with care.";

  const row = ([name, value]: [string, string], style = "") => `<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #eadfd5;vertical-align:top;${style}">${escapeHtml(name)}</td><td style="padding:8px 0;border-bottom:1px solid #eadfd5;text-align:right;${style}">${escapeHtml(value)}</td></tr>`;
  const table = (rows: string) => `<table role="presentation" width="100%" style="border-collapse:collapse;font-size:15px;margin:0 0 24px">${rows}</table>`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#fdf7f1;color:#332c2b;font-family:Arial,Helvetica,sans-serif;line-height:1.5"><div style="max-width:560px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid #eadfd5;border-radius:12px">
<p style="margin:0 0 18px;color:#96455a;font-family:Georgia,serif;font-size:22px;letter-spacing:2px">CRELORA</p>
<h1 style="margin:0 0 10px;font-family:Georgia,serif;font-weight:400;font-size:26px">Your order #${order.orderNumber} is confirmed</h1>
<p style="margin:0 0 20px">${escapeHtml(intro)}</p>
<p style="margin:0 0 8px"><a href="${escapeHtml(link)}" style="display:inline-block;padding:13px 24px;border-radius:24px;background:#96455a;color:#ffffff;text-decoration:none;font-weight:bold">Track your bouquet</a></p>
<p style="margin:0 0 24px;color:#6f6663;font-size:13px">${privacy}</p>
${table(details.map((detail) => row(detail)).join(""))}
${table(lines.map((line) => row(line)).join("") + row(["Total", lkr(order.grandTotalMinor)], "font-weight:bold;"))}
<p style="margin:0">${escapeHtml(payment)}</p>
</div></body></html>`;
  const text = [intro, "", `Track your bouquet: ${link}`, privacy, "", ...details.map(([name, value]) => `${name}: ${value}`), "",
    ...lines.map(([name, value]) => `${name}: ${value}`), `Total: ${lkr(order.grandTotalMinor)}`, "", payment].join("\n");
  return { subject: `Your CRELORA order #${order.orderNumber} is confirmed`, html, text };
}

/** Sends through Resend. Returns null when accepted, or a short reason. */
export async function sendOrderConfirmation(config: EmailConfig, order: OrderEmail, request: typeof fetch = fetch): Promise<string | null> {
  try {
    const response = await request("https://api.resend.com/emails", {
      method: "POST",
      // The same key on a retry stops Resend from delivering the email twice.
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `order-confirmation/${order.id}` },
      body: JSON.stringify({ from: config.from, to: [order.email], ...(config.replyTo ? { reply_to: config.replyTo } : {}), ...buildOrderConfirmation(order, config.siteUrl) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return null;
    const body = await response.json().catch(() => null) as { name?: unknown } | null;
    return `${response.status} ${typeof body?.name === "string" ? body.name : "error"}`;
  } catch (error) {
    return error instanceof Error ? error.name : "Request failed";
  }
}
