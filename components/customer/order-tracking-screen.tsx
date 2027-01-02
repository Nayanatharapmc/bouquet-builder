"use client";

import Link from "next/link";
import { useActionState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { trackOrderAction, type TrackingActionState } from "@/app/customer-actions";
import type { TrackedOrder } from "@/app/customer-actions";

const initial: TrackingActionState = { order: null, searched: false, message: "" };
const steps = ["received", "flowers_bought", "bouquet_made", "out_for_delivery", "delivered"] as const;
const titles: Record<string, string> = { awaiting_payment: "Waiting for payment", received: "Order received", flowers_bought: "Flowers sourced", bouquet_made: "Bouquet made", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
function lkr(minor: number) { return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }

function totalLabel(order: TrackedOrder) {
  if (order.paymentStatus === "paid") return "Paid";
  if (order.paymentStatus === "refund_due") return "Refund on its way";
  if (order.paymentStatus === "refunded") return "Refunded";
  if (order.paymentStatus === "under_review") return "Payment being checked";
  return order.paymentMethod === "cod" ? "Cash due on delivery" : "Not paid";
}

function PaymentPending({ order }: { order: TrackedOrder }) {
  const saved = useSyncExternalStore(() => () => {}, () => window.localStorage.getItem("bouquet-builder-transfer-v1"), () => null);
  if (order.paymentMethod !== "bank_transfer") return <p>We’ll start on this order once your payment is confirmed.</p>;
  let link = "";
  try {
    const transfer = JSON.parse(saved ?? "null") as { orderNumber?: number; trackingToken?: string } | null;
    if (transfer?.orderNumber === order.orderNumber && transfer.trackingToken) link = `/order/pay/${transfer.trackingToken}`;
  } catch { /* An unreadable note only hides the shortcut. */ }
  if (order.paymentStatus === "under_review") return <p>We have your receipt and will place your order once we’ve checked the payment.</p>;
  return <>
    <p>We’re waiting for your transfer receipt.{link ? "" : " Open the payment page on the device you ordered from, or contact us."}</p>
    {link && <Link className="button button--primary" href={link}>Pay or send your receipt</Link>}
  </>;
}

function TrackButton() { const { pending } = useFormStatus(); return <button className="button button--primary" type="submit" disabled={pending}>{pending ? "Looking up order…" : "Find my order"}</button>; }

export function OrderDetails({ order }: { order: TrackedOrder }) {
  const currentIndex = steps.indexOf(order.status as typeof steps[number]);
  return <section className="tracked-order" aria-live="polite">
    <div className="tracked-order__heading"><div><span className="eyebrow">ORDER #{order.orderNumber}</span><h2>{titles[order.status] ?? "Order update"}</h2></div><span className="tracked-order__status">{titles[order.status] ?? order.status}</span></div>
    {order.status === "cancelled" ? <p>{order.paymentStatus === "expired" ? "This order wasn’t paid for in time, so it was not placed." : "This order was cancelled. Please contact us if you need help."}</p> : order.status === "awaiting_payment" ? <PaymentPending order={order} /> : <ol className="tracking-timeline__compact">{steps.map((step, index) => <li className={index < currentIndex ? "is-done" : index === currentIndex ? "is-current" : ""} key={step}><span>{index < currentIndex ? "✓" : String(index + 1).padStart(2, "0")}</span><strong>{titles[step]}</strong></li>)}</ol>}
    <div className="tracked-order__delivery"><span>Delivery date</span><strong>{order.deliveryDate} · {order.slotLabel}</strong>{order.isGift && <><span>For</span><strong>{order.recipientName}</strong></>}<span>Delivery area</span><strong>{order.zoneName}</strong><span>Wrapping</span><strong>{order.wrappingName ?? "Simple & natural"}</strong></div>
    <div className="tracked-order__items">{order.items.map((item, index) => <div className="summary-line" key={`${item.name}-${index}`}><div><strong>{item.name}</strong><small>{item.colour} · {item.quantity} stems</small></div><strong>{lkr(item.lineTotalMinor)}</strong></div>)}</div>
    <div className="tracked-order__total"><span>{totalLabel(order)}</span><strong>{lkr(order.grandTotalMinor)}</strong></div>
  </section>;
}

export function OrderTrackingScreen() {
  const [state, formAction] = useActionState(trackOrderAction, initial);
  return <section className="customer-page tracking-page">
    <div className="customer-page-heading"><p className="eyebrow">A LITTLE UPDATE</p><h1>Track your bouquet.</h1><p>Enter the order number and phone number used at checkout.</p></div>
    <form className="tracking-form" action={formAction}><label>Order number<input className="field" name="order_number" inputMode="numeric" pattern="[0-9]+" required /></label><label>Phone number<input className="field" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="077 123 4567" required /></label><TrackButton />{state.message && <p className="customer-form-message customer-form-message--error" role="alert">{state.message}</p>}</form>
    {state.order && <OrderDetails order={state.order} />}
    <p className="tracking-privacy-note">Your order details are shown only when the order number and matching phone number are entered.</p>
  </section>;
}
