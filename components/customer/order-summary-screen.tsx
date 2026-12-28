"use client";

import { useActionState, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getBouquetQuoteAction, placeCustomerOrderAction, type CustomerOrderState, type CustomerQuote } from "@/app/customer-actions";
import { useBouquetStore } from "@/components/customer/bouquet-store";
import type { DeliveryZoneRow, WrappingOptionRow } from "@/types/database.types";

const idle: CustomerOrderState = { status: "idle", message: "" };
function lkr(minor: number) { return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }
const attemptStorageKey = "bouquet-builder-checkout-attempt-v1";
const attemptEvent = "bouquet-builder-checkout-attempt-change";
function subscribeAttempt(callback: () => void) {
  window.addEventListener(attemptEvent, callback);
  return () => window.removeEventListener(attemptEvent, callback);
}
function getAttemptSnapshot() { return window.sessionStorage.getItem(attemptStorageKey) ?? ""; }
function getServerAttemptSnapshot() { return ""; }

function PlaceOrderButton({ confirming, disabled }: { confirming: boolean; disabled: boolean }) {
  const { pending } = useFormStatus();
  return <button className="button button--primary place-order-button" type="submit" disabled={pending || disabled}>{pending ? "Placing your order…" : confirming ? "Confirm new total & place order" : "Place order · cash on delivery"}</button>;
}

function HiddenValue({ name, value }: { name: string; value: string | number }) { return <input type="hidden" name={name} value={value} />; }

export function OrderSummaryScreen({ zones, wrapping }: { zones: DeliveryZoneRow[]; wrapping: WrappingOptionRow[] }) {
  const router = useRouter();
  const { state, hydrated, setDetails } = useBouquetStore();
  const [quoteResult, setQuoteResult] = useState<{ key: string; quote?: CustomerQuote; message?: string } | null>(null);
  const attemptSnapshot = useSyncExternalStore(subscribeAttempt, getAttemptSnapshot, getServerAttemptSnapshot);
  const [orderState, formAction] = useActionState(placeCustomerOrderAction, idle);
  const itemsJson = useMemo(() => JSON.stringify(state.items), [state.items]);
  const requestKey = `${itemsJson}|${state.wrappingId ?? ""}|${state.zoneId}`;
  const quote = orderState.status === "price_changed" ? orderState.quote ?? null : quoteResult?.key === requestKey ? quoteResult.quote ?? null : null;
  const quoteMessage = quoteResult?.key === requestKey ? quoteResult.message ?? "" : "";
  const checkoutAttempt = useMemo(() => {
    try { return attemptSnapshot ? JSON.parse(attemptSnapshot) as { idempotencyKey: string; trackingToken: string } : { idempotencyKey: "", trackingToken: "" }; }
    catch { return { idempotencyKey: "", trackingToken: "" }; }
  }, [attemptSnapshot]);

  useEffect(() => {
    if (!hydrated) return;
    if (state.items.length === 0 || !state.zoneId || !state.deliveryDate || !state.slotId) {
      router.replace("/builder");
      return;
    }
    let active = true;
    getBouquetQuoteAction(state.items, state.wrappingId, state.zoneId).then((result) => {
      if (!active) return;
      if (result.ok) setQuoteResult({ key: requestKey, quote: result.quote });
      else setQuoteResult({ key: requestKey, message: result.message });
    });
    return () => { active = false; };
  }, [hydrated, itemsJson, requestKey, router, state.deliveryDate, state.items, state.slotId, state.wrappingId, state.zoneId]);

  useEffect(() => {
    if (orderState.status === "success" && orderState.orderNumber) {
      const confirmation = { orderNumber: orderState.orderNumber, deliveryDate: orderState.deliveryDate, slotLabel: orderState.slotLabel, quote: orderState.quote ?? quote };
      window.sessionStorage.setItem("bouquet-builder-last-order-v1", JSON.stringify(confirmation));
      router.replace(`/order/confirmation/${orderState.orderNumber}`);
    }
  }, [orderState, quote, router]);

  useEffect(() => {
    if (attemptSnapshot) return;
    const attempt = { idempotencyKey: crypto.randomUUID(), trackingToken: crypto.randomUUID() };
    window.sessionStorage.setItem(attemptStorageKey, JSON.stringify(attempt));
    window.dispatchEvent(new Event(attemptEvent));
  }, [attemptSnapshot]);

  const chosenZone = zones.find((zone) => zone.id === state.zoneId);
  const chosenWrap = wrapping.find((option) => option.id === state.wrappingId);
  const currentDetails = state.details ?? { name: "", phone: "", email: "", address: "" };
  function updateDetail(key: keyof typeof currentDetails, value: string) {
    setDetails({ ...currentDetails, [key]: value });
  }

  return <section className="customer-page checkout-page order-summary-page">
    <div className="checkout-progress"><span className="is-done">01 <small>Flowers</small></span><i /><span className="is-done">02 <small>Wrapping &amp; card</small></span><i /><span className="is-done">03 <small>Delivery</small></span><i /><span className="is-current">04 <small>Summary</small></span></div>
    <div className="customer-page-heading"><p className="eyebrow">ONE LAST LOOK</p><h1>Made with you in mind.</h1><p>Check the details below before sending your bouquet on its way.</p></div>
    {quoteMessage ? <div className="customer-notice" role="alert"><p>{quoteMessage}</p><Link className="button button--outline" href="/builder">Review bouquet</Link></div> : !quote ? <div className="catalogue-loading" role="status"><span className="state-card__spinner" /><span>Checking the latest flower prices…</span></div> : <div className="order-summary-layout">
      <div className="order-summary-main">
        <section className="summary-card"><div className="summary-card__heading"><span>01</span><div><h2>Your flowers</h2><Link href="/builder">Edit bouquet</Link></div></div>
          {quote.lineItems.map((item) => <div className="summary-line" key={item.flowerId}><div><strong>{item.name}</strong><small>{item.colour} · {item.quantity} stems × {lkr(item.unitPriceMinor)}</small></div><strong>{lkr(item.lineTotalMinor)}</strong></div>)}
        </section>
        <section className="summary-card"><div className="summary-card__heading"><span>02</span><div><h2>Wrapping &amp; card</h2><Link href="/builder/wrapping">Edit wrapping</Link></div></div>
          <div className="summary-line"><div><strong>{chosenWrap?.name ?? "Simple & natural"}</strong><small>{chosenWrap ? "Hand-tied wrapping style" : "No extra wrapping"}</small></div><strong>{lkr(quote.wrappingPriceMinor)}</strong></div>
          {quote.serviceChargeMinor > 0 && <div className="summary-line"><div><strong>Service charge</strong><small>Configured for Bouquet Builder</small></div><strong>{lkr(quote.serviceChargeMinor)}</strong></div>}
          {state.cardMessage && <div className="summary-message"><span>Card message</span><p>“{state.cardMessage}”</p></div>}
        </section>
        <section className="summary-card"><div className="summary-card__heading"><span>03</span><div><h2>Delivery</h2><Link href="/builder/delivery">Edit delivery</Link></div></div>
          <div className="summary-line"><div><strong>{chosenZone?.name ?? quote.zoneName}</strong><small>{state.deliveryDate} · {orderState.slotLabel ?? "Selected delivery time"}</small><small>{currentDetails.address}</small></div><strong>{lkr(quote.deliveryFeeMinor)}</strong></div>
        </section>
        <form className="summary-card customer-details-form" action={formAction}>
          <div className="summary-card__heading"><span>04</span><div><h2>Your contact details</h2><p>We’ll use these details to arrange delivery and help you track your order.</p></div></div>
          <div className="customer-details-grid">
            <label>Full name<input className="field" name="customer_name" autoComplete="name" required minLength={2} maxLength={120} value={currentDetails.name} onChange={(event) => updateDetail("name", event.target.value)} /></label>
            <label>Phone number<input className="field" name="phone" autoComplete="tel" type="tel" inputMode="tel" required maxLength={20} placeholder="077 123 4567" value={currentDetails.phone} onChange={(event) => updateDetail("phone", event.target.value)} /></label>
            <label>Email address<input className="field" name="email" autoComplete="email" type="email" required maxLength={254} value={currentDetails.email} onChange={(event) => updateDetail("email", event.target.value)} /></label>
            <label className="summary-card-span">Delivery address<textarea className="field" name="address" autoComplete="street-address" required minLength={8} maxLength={500} rows={3} value={currentDetails.address} onChange={(event) => updateDetail("address", event.target.value)} /></label>
          </div>
          <div className="cod-note"><span aria-hidden="true">✓</span><div><strong>Cash on delivery</strong><small>Pay when your fresh bouquet arrives.</small></div></div>
          <HiddenValue name="items" value={itemsJson} /><HiddenValue name="wrapping_id" value={state.wrappingId ?? ""} /><HiddenValue name="zone_id" value={state.zoneId} /><HiddenValue name="delivery_date" value={state.deliveryDate} /><HiddenValue name="slot_id" value={state.slotId} /><HiddenValue name="card_message" value={state.cardMessage} /><HiddenValue name="idempotency_key" value={checkoutAttempt.idempotencyKey} /><HiddenValue name="tracking_token" value={checkoutAttempt.trackingToken} /><HiddenValue name="expected_total_minor" value={quote.grandTotalMinor} />
          {orderState.status !== "idle" && <p className={`customer-form-message customer-form-message--${orderState.status === "success" ? "success" : orderState.status === "price_changed" ? "warning" : "error"}`} role={orderState.status === "error" ? "alert" : "status"}>{orderState.message}</p>}
          <div className="order-total-block"><span>Your total</span><strong>{lkr(quote.grandTotalMinor)}</strong><small>Includes flowers, wrapping and service, and delivery.</small></div>
          <PlaceOrderButton confirming={orderState.status === "price_changed"} disabled={!checkoutAttempt.idempotencyKey || !checkoutAttempt.trackingToken} />
          <p className="checkout-privacy-note">Your contact details are used to deliver this order and help you track it.</p>
        </form>
      </div>
      <aside className="order-summary-aside"><span className="eyebrow">A FRESH BOUQUET, MADE TO ORDER</span><h2>Every stem, picked just for them.</h2><p>Your order total is checked against current database prices when you place the order.</p><div className="summary-aside-total"><span>Order total</span><strong>{lkr(quote.grandTotalMinor)}</strong></div><Link className="text-link" href="/builder">Keep arranging <span>→</span></Link></aside>
    </div>}
  </section>;
}
