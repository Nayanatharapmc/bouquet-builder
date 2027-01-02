"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getPaymentStatusAction, startOnlinePaymentAction } from "@/app/payment-actions";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { useBouquetStore } from "@/components/customer/bouquet-store";
import type { CustomerQuote, PaymentMethod } from "@/app/customer-actions";

type Confirmation = { orderNumber: number; deliveryDate: string; slotLabel: string; quote: CustomerQuote | null; paymentMethod?: PaymentMethod; trackingToken?: string; openPayment?: boolean };
const confirmationKey = "bouquet-builder-last-order-v1";
const progress = [
  ["received", "Order received", "Your order is with our florists."],
  ["flowers_bought", "Flowers sourced", "We’ll find the freshest stems."],
  ["bouquet_made", "Bouquet made", "Hand-tied with care."],
  ["out_for_delivery", "Out for delivery", "On its way to their door."],
  ["delivered", "Delivered", "A little joy has arrived."],
];
function lkr(minor: number) { return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }
function subscribeConfirmation() { return () => {}; }
function getConfirmationSnapshot() { return window.sessionStorage.getItem(confirmationKey); }
function getServerConfirmationSnapshot() { return null; }

function submitToPayHere(url: string, fields: Record<string, string>) {
  const form = document.createElement("form");
  form.method = "post";
  form.action = url;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden"; input.name = name; input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}

/** Shown until PayHere confirms the payment to our server. Returning from PayHere is not proof of payment. */
function PaymentPanel({ orderNumber, details, token, status, refresh }: { orderNumber: number; details: Confirmation; token: string; status: string | null; refresh: () => void }) {
  const [opening, setOpening] = useState(Boolean(details.openPayment));
  const [message, setMessage] = useState("");

  const openPayment = useCallback(async () => {
    const result = await startOnlinePaymentAction(token).catch(() => null);
    if (result?.ok) { submitToPayHere(result.checkoutUrl, result.fields); return; }
    setOpening(false);
    setMessage(result?.message ?? "We couldn’t open the payment page. Please try again.");
    refresh();
  }, [refresh, token]);

  useEffect(() => {
    // Open PayHere by itself once, straight after checkout. The flag is cleared
    // first so that coming back here never sends the customer away again.
    const timer = window.setTimeout(() => {
      const saved = JSON.parse(window.sessionStorage.getItem(confirmationKey) ?? "{}") as Partial<Confirmation>;
      if (!saved.openPayment) return;
      window.sessionStorage.setItem(confirmationKey, JSON.stringify({ ...saved, openPayment: false }));
      void openPayment();
    });
    return () => window.clearTimeout(timer);
  }, [openPayment]);

  useEffect(() => {
    // The browser can restore this page as it was left, with the button still busy.
    const restored = (event: PageTransitionEvent) => { if (event.persisted) { setOpening(false); refresh(); } };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, [refresh]);

  const ended = status === "expired";
  const needsRefund = status === "refund_due" || status === "refunded" || status === "chargedback";
  return <section className="customer-page confirmation-page">
    <div className="confirmation-hero" aria-live="polite"><span className="confirmation-flower" aria-hidden="true">✿</span>
      <p className="eyebrow">{ended || needsRefund ? "ORDER NOT PLACED" : "ONE STEP LEFT"}</p>
      <h1>{needsRefund ? "We couldn’t keep this order." : ended ? "Your held place has run out." : opening ? "Opening secure payment…" : "Waiting for your payment."}</h1>
      <p>{needsRefund ? "Please contact us about your payment and quote the order number below."
        : ended ? "We didn’t receive a payment in time, so this order wasn’t placed. Your bouquet is still saved if you’d like to try again."
        : opening ? "You’ll pay on PayHere’s secure page, then come back here."
        : "If you’ve just paid, this page updates by itself. If not, we’re holding your delivery time for 15 minutes from checkout."}</p>
      <div className="confirmation-order-number">ORDER NUMBER <strong>#{orderNumber}</strong></div>
      {details.quote && <div className="confirmation-delivery"><span>Delivery</span><strong>{details.deliveryDate} · {details.slotLabel}</strong><span>Total</span><strong>{lkr(details.quote.grandTotalMinor)}</strong></div>}
      {message && <p className="customer-form-message customer-form-message--error" role="alert">{message}</p>}
    </div>
    <div className="confirmation-actions">{needsRefund ? <Link className="button button--outline" href="/track">Track this order</Link>
      : ended ? <Link className="button button--primary" href="/builder/summary">Order again</Link>
      : <button className="button button--primary" type="button" disabled={opening} onClick={() => { setOpening(true); setMessage(""); void openPayment(); }}>{opening ? "Opening PayHere…" : "Pay now"}</button>}</div>
  </section>;
}

export function ConfirmationScreen({ orderNumber }: { orderNumber: number }) {
  const { clearCart, hydrated } = useBouquetStore();
  const rawDetails = useSyncExternalStore(subscribeConfirmation, getConfirmationSnapshot, getServerConfirmationSnapshot);
  const details = useMemo(() => {
    try {
      const parsed = rawDetails ? JSON.parse(rawDetails) as Confirmation : null;
      return parsed?.orderNumber === orderNumber ? parsed : null;
    } catch { return null; }
  }, [orderNumber, rawDetails]);
  const token = details?.paymentMethod === "online" ? details.trackingToken ?? "" : "";
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const refresh = useCallback(() => {
    if (token) void getPaymentStatusAction(token).then((status) => { if (status) setPaymentStatus(status); }).catch(() => {});
  }, [token]);
  const waiting = Boolean(token) && (paymentStatus === null || paymentStatus === "awaiting_payment");
  const placed = Boolean(details) && (!token || paymentStatus === "paid");
  useEffect(() => {
    if (!waiting) return;
    refresh();
    const timer = window.setInterval(refresh, 4000);
    return () => window.clearInterval(timer);
  }, [refresh, waiting]);
  useEffect(() => { if (placed) clearCart(); }, [clearCart, placed]);
  if (!hydrated) return <CustomerPageLoading label="Loading your order…" />;
  if (details && token && !placed) return <PaymentPanel orderNumber={orderNumber} details={details} token={token} status={paymentStatus} refresh={refresh} />;
  if (!details) return <section className="customer-page confirmation-page">
    <div className="confirmation-hero"><span className="confirmation-flower" aria-hidden="true">✿</span><h1>Look up your order.</h1><p>Enter your order number and phone number on the tracking page to see its payment and delivery progress.</p><div className="confirmation-order-number">ORDER NUMBER <strong>#{orderNumber}</strong></div></div>
    <div className="confirmation-actions"><Link className="button button--primary" href="/track">Track this order</Link></div>
  </section>;
  return <section className="customer-page confirmation-page">
    <div className="confirmation-hero"><span className="confirmation-flower" aria-hidden="true">✿</span><p className="eyebrow">THANK YOU FOR CHOOSING US</p><h1>Your bouquet is in good hands.</h1><p>We’ve received your order and will prepare it fresh for your special moment.</p><div className="confirmation-order-number">ORDER NUMBER <strong>#{orderNumber}</strong></div>
      <div className="confirmation-delivery"><span>Delivery</span><strong>{details.deliveryDate} · {details.slotLabel}</strong><span>Total</span><strong>{details.quote ? lkr(details.quote.grandTotalMinor) : "Cash on delivery"}</strong></div>
      <p className="confirmation-cod">{token ? "Your payment is confirmed. There is nothing to pay on delivery." : "Payment is due in cash when your bouquet arrives."}</p>
    </div>
    <section className="tracking-timeline"><span className="eyebrow">THE JOURNEY</span><h2>We’ll take it from here.</h2><ol>{progress.map(([key, title, description], index) => <li className={index === 0 ? "is-current" : ""} key={key}><span className="tracking-timeline__marker">{index === 0 ? "✓" : String(index + 1).padStart(2, "0")}</span><div><strong>{title}</strong><small>{description}</small></div></li>)}</ol></section>
    <div className="confirmation-actions"><Link className="button button--primary" href={details.trackingToken ? `/track/${details.trackingToken}` : "/track"}>Track this order</Link><Link className="button button--outline" href="/builder">Build another bouquet</Link></div>
    <p className="confirmation-help">Keep your order number and the phone number used at checkout to look up delivery progress.</p>
  </section>;
}
