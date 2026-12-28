"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { useEffect } from "react";
import { useBouquetStore } from "@/components/customer/bouquet-store";
import type { CustomerQuote } from "@/app/customer-actions";

type Confirmation = { orderNumber: number; deliveryDate: string; slotLabel: string; quote: CustomerQuote | null };
const progress = [
  ["received", "Order received", "Your order is with our florists."],
  ["flowers_bought", "Flowers sourced", "We’ll find the freshest stems."],
  ["bouquet_made", "Bouquet made", "Hand-tied with care."],
  ["out_for_delivery", "Out for delivery", "On its way to their door."],
  ["delivered", "Delivered", "A little joy has arrived."],
];
function lkr(minor: number) { return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }
function subscribeConfirmation() { return () => {}; }
function getConfirmationSnapshot() { return window.sessionStorage.getItem("bouquet-builder-last-order-v1"); }
function getServerConfirmationSnapshot() { return null; }

export function ConfirmationScreen({ orderNumber }: { orderNumber: number }) {
  const { clearCart } = useBouquetStore();
  const rawDetails = useSyncExternalStore(subscribeConfirmation, getConfirmationSnapshot, getServerConfirmationSnapshot);
  const details = useMemo(() => {
    try {
      const parsed = rawDetails ? JSON.parse(rawDetails) as Confirmation : null;
      return parsed?.orderNumber === orderNumber ? parsed : null;
    } catch { return null; }
  }, [orderNumber, rawDetails]);
  useEffect(() => { if (details) clearCart(); }, [clearCart, details]);
  return <section className="customer-page confirmation-page">
    <div className="confirmation-hero"><span className="confirmation-flower" aria-hidden="true">✿</span><p className="eyebrow">THANK YOU FOR CHOOSING US</p><h1>Your bouquet is in good hands.</h1><p>We’ve received your order and will prepare it fresh for your special moment.</p><div className="confirmation-order-number">ORDER NUMBER <strong>#{orderNumber}</strong></div>
      {details && <div className="confirmation-delivery"><span>Delivery</span><strong>{details.deliveryDate} · {details.slotLabel}</strong><span>Total</span><strong>{details.quote ? lkr(details.quote.grandTotalMinor) : "Cash on delivery"}</strong></div>}
      <p className="confirmation-cod">Payment is due in cash when your bouquet arrives.</p>
    </div>
    <section className="tracking-timeline"><span className="eyebrow">THE JOURNEY</span><h2>We’ll take it from here.</h2><ol>{progress.map(([key, title, description], index) => <li className={index === 0 ? "is-current" : ""} key={key}><span className="tracking-timeline__marker">{index === 0 ? "✓" : String(index + 1).padStart(2, "0")}</span><div><strong>{title}</strong><small>{description}</small></div></li>)}</ol></section>
    <div className="confirmation-actions"><Link className="button button--primary" href="/track">Track this order</Link><Link className="button button--outline" href="/builder">Build another bouquet</Link></div>
    <p className="confirmation-help">Keep your order number and the phone number used at checkout to look up delivery progress.</p>
  </section>;
}
