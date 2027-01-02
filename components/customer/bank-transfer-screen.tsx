"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { getBankTransferAction, submitReceiptAction, type BankTransfer } from "@/app/payment-actions";
import { useBouquetStore } from "@/components/customer/bouquet-store";
import { RECEIPT_BUCKET, RECEIPT_TYPES, receiptProblem } from "@/lib/payments/receipts";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function lkr(minor: number) { return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }
const deadline = new Intl.DateTimeFormat("en-LK", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Colombo" });

function CopyRow({ label, value, copy }: { label: string; value: string; copy?: string }) {
  const [copied, setCopied] = useState(false);
  return <div><dt>{label}</dt><dd><strong>{value}</strong>{copy && <button type="button" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => { void navigator.clipboard?.writeText(copy).then(() => setCopied(true), () => {}); }}>{copied ? "Copied" : "Copy"}</button>}</dd></div>;
}

/** Puts the file straight into the private receipts folder that belongs to this order. */
async function uploadReceipt(token: string, file: File) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const folder = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const path = `${folder}/${crypto.randomUUID()}.${RECEIPT_TYPES[file.type]}`;
  const { error } = await createSupabaseBrowserClient().storage.from(RECEIPT_BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

export function BankTransferScreen({ token, initial }: { token: string; initial: BankTransfer }) {
  const { clearCart } = useBouquetStore();
  const [transfer, setTransfer] = useState(initial);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const status = transfer.paymentStatus;
  const settled = status === "under_review" || status === "paid";

  useEffect(() => { if (settled) clearCart(); }, [clearCart, settled]);
  useEffect(() => {
    if (status !== "awaiting_payment" && status !== "under_review") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void getBankTransferAction(token).then((latest) => { if (latest && latest !== "unavailable") setTransfer(latest); }).catch(() => {});
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [status, token]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("receipt");
    if (!(file instanceof File)) return;
    const problem = receiptProblem(file);
    if (problem) { setMessage(problem); return; }
    setMessage("");
    setSending(true);
    try {
      const result = await submitReceiptAction(token, await uploadReceipt(token, file));
      if (!result.ok) setMessage(result.message ?? "We couldn’t save your receipt. Please try again.");
      const latest = await getBankTransferAction(token);
      if (latest && latest !== "unavailable") setTransfer(latest);
    } catch (error) {
      console.error("Receipt upload failed", error);
      setMessage("Your receipt didn’t upload. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  const heading = status === "paid" ? ["ORDER PLACED", "Your bouquet is in good hands.", "We’ve confirmed your payment, so your order is placed. There is nothing to pay on delivery."]
    : status === "under_review" ? ["RECEIPT RECEIVED", "We’re checking your payment.", "We’ll place your order as soon as we see the money in our account. Your delivery time is kept for you until then."]
    : status === "awaiting_payment" ? ["ONE STEP LEFT", "Transfer, then send your receipt.", `We’re keeping your delivery time until ${transfer.expiresAt ? deadline.format(new Date(transfer.expiresAt)) : "your receipt arrives"}.`]
    : status === "expired" ? ["ORDER NOT PLACED", "Your held time has run out.", "If you haven’t paid, please don’t transfer now. Order again instead. If you have already paid, send your receipt below and we’ll try to keep your order."]
    : ["ORDER CANCELLED", "This order was cancelled.", status === "refunded" ? "Your payment has been refunded." : "Please contact us about your refund and quote the order number below."];

  return <section className="customer-page confirmation-page">
    <div className="confirmation-hero" aria-live="polite"><span className="confirmation-flower" aria-hidden="true">✿</span>
      <p className="eyebrow">{heading[0]}</p><h1>{heading[1]}</h1><p>{heading[2]}</p>
      <div className="confirmation-order-number">ORDER NUMBER <strong>#{transfer.orderNumber}</strong></div>
      <div className="confirmation-delivery"><span>Delivery</span><strong>{transfer.deliveryDate} · {transfer.slotLabel}</strong><span>Total</span><strong>{lkr(transfer.amountMinor)}</strong></div>
    </div>
    {transfer.note && <div className="customer-notice" role="alert"><strong>We need another receipt.</strong><p>{transfer.note}</p></div>}
    {status === "awaiting_payment" && (transfer.account ? <section className="summary-card bank-transfer-card"><h2>1. Transfer the exact amount</h2><dl>
      <CopyRow label="Amount" value={lkr(transfer.amountMinor)} copy={(transfer.amountMinor / 100).toFixed(2)} />
      <CopyRow label="Account number" value={transfer.account.accountNumber} copy={transfer.account.accountNumber} />
      <CopyRow label="Account name" value={transfer.account.accountName} />
      <CopyRow label="Bank" value={`${transfer.account.bankName}, ${transfer.account.branch}`} />
      <CopyRow label="Reference" value={`Order ${transfer.orderNumber}`} copy={`Order ${transfer.orderNumber}`} />
    </dl></section> : <div className="customer-notice" role="alert"><p>Our bank details aren’t available right now. Please contact us before paying.</p></div>)}
    {(status === "awaiting_payment" || status === "expired") && <form className="summary-card bank-transfer-card" onSubmit={send}>
      <h2>{status === "expired" ? "Already paid?" : "2. Send your receipt"}</h2>
      <label>Photo, screenshot or PDF, up to 5 MB<input className="field" type="file" name="receipt" required accept={Object.keys(RECEIPT_TYPES).join(",")} /></label>
      <p className="bank-transfer-hint">Only our team can open it. Save this page’s link if you need to come back later.</p>
      {message && <p className="customer-form-message customer-form-message--error" role="alert">{message}</p>}
      <button className="button button--primary" type="submit" disabled={sending}>{sending ? "Sending…" : "Send receipt"}</button>
    </form>}
    <div className="confirmation-actions">{status === "expired" ? <Link className="button button--outline" href="/builder/summary">Order again</Link> : status === "paid" ? <Link className="button button--primary" href="/track">Track this order</Link> : null}</div>
  </section>;
}
