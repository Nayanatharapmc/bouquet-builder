"use client";

import { useActionState } from "react";
import type { AdminActionState } from "@/app/admin/actions";
import { reviewBankTransferAction } from "@/app/admin/order-actions";
import { ActionFeedback } from "@/components/admin/admin-actions";

const idle: AdminActionState = { status: "idle", message: "" };

export function ReceiptReview({ id, receiptPath, receiptUrl, orderNumber, total, uploadedAt }: { id: string; receiptPath: string; receiptUrl: string | null; orderNumber: number; total: string; uploadedAt: string }) {
  const [approveState, approve, approving] = useActionState(reviewBankTransferAction.bind(null, id, receiptPath, true), idle);
  const [rejectState, reject, rejecting] = useActionState(reviewBankTransferAction.bind(null, id, receiptPath, false), idle);
  const busy = approving || rejecting;
  return <section className="admin-receipt-review"><h2>Check this payment</h2>
    <p>Look for <strong>{total}</strong> with reference “Order {orderNumber}” in your bank account before you confirm. A receipt can be edited, so don’t rely on it alone.</p>
    {receiptUrl ? <a className="admin-receipt-file" href={receiptUrl} target="_blank" rel="noreferrer">
      {/* A short-lived private link, so the image optimiser must not fetch or cache it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {receiptPath.endsWith(".pdf") ? "Open the PDF receipt" : <img src={receiptUrl} alt={`Transfer receipt for order ${orderNumber}`} />}</a> : <p role="alert">The receipt couldn’t be opened. Reload this page to try again.</p>}
    <small>Sent {uploadedAt}</small>
    <form action={approve}><button className="button button--primary" type="submit" disabled={busy}>{approving ? "Confirming…" : "Money received, place the order"}</button></form>
    <form action={reject} className="admin-receipt-reject"><label>Something wrong? Tell the customer what to fix<input className="field" name="note" required minLength={3} maxLength={300} placeholder="The amount doesn’t match the total" /></label><button className="admin-order-cancel" type="submit" disabled={busy}>{rejecting ? "Sending…" : "Ask for another receipt"}</button></form>
    <ActionFeedback state={rejectState.status === "idle" ? approveState : rejectState} />
  </section>;
}
