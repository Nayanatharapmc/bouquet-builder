"use client";

import { useActionState, type FormEvent } from "react";
import type { AdminActionState } from "@/app/admin/actions";
import { markOrderRefundedAction, setOrderStatusAction } from "@/app/admin/order-actions";
import { ActionFeedback } from "@/components/admin/admin-actions";
import { canCancelOrder, nextOrderStatus, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/orders/status";

const idle: AdminActionState = { status: "idle", message: "" };

export function OrderStatusActions({ id, orderNumber, status, prepaidBy }: { id: string; orderNumber: number; status: OrderStatus; prepaidBy: string | null }) {
  const next = nextOrderStatus(status);
  const [advanceState, advance, advancing] = useActionState(setOrderStatusAction.bind(null, id, status, next ?? status), idle);
  const [cancelState, cancel, cancelling] = useActionState(setOrderStatusAction.bind(null, id, status, "cancelled"), idle);
  const busy = advancing || cancelling;

  function confirmCancel(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(`Cancel order #${orderNumber}? This can’t be undone.${prepaidBy ? ` It is already paid, so you will need to ${prepaidBy === "bank_transfer" ? "transfer the money back" : "refund it in PayHere"}.` : ""}`)) event.preventDefault();
  }

  return <div className="admin-order-actions">
    {next && <form action={advance}><button className="button button--primary" type="submit" disabled={busy}>{advancing ? "Saving…" : `Mark as ${ORDER_STATUS_LABELS[next].toLowerCase()}`}</button></form>}
    {canCancelOrder(status) && <form action={cancel} onSubmit={confirmCancel}><button className="admin-order-cancel" type="submit" disabled={busy}>{cancelling ? "Cancelling…" : "Cancel order"}</button></form>}
    <ActionFeedback state={cancelState.status === "idle" ? advanceState : cancelState} />
  </div>;
}

export function RefundAction({ id, orderNumber, byTransfer }: { id: string; orderNumber: number; byTransfer: boolean }) {
  const [state, markRefunded, saving] = useActionState(markOrderRefundedAction.bind(null, id, orderNumber), idle);
  return <div className="admin-refund-due"><p><strong>This customer needs a refund.</strong> {byTransfer ? "Transfer the money back to them first, then record it here." : "Refund the payment in your PayHere account first, then record it here."}</p>
    <form action={markRefunded}><button className="button button--primary" type="submit" disabled={saving}>{saving ? "Saving…" : "I’ve refunded it"}</button></form>
    <ActionFeedback state={state} />
  </div>;
}
