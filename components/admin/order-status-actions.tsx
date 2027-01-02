"use client";

import { useActionState, type FormEvent } from "react";
import type { AdminActionState } from "@/app/admin/actions";
import { setOrderStatusAction } from "@/app/admin/order-actions";
import { ActionFeedback } from "@/components/admin/admin-actions";
import { canCancelOrder, nextOrderStatus, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/orders/status";

const idle: AdminActionState = { status: "idle", message: "" };

export function OrderStatusActions({ id, orderNumber, status }: { id: string; orderNumber: number; status: OrderStatus }) {
  const next = nextOrderStatus(status);
  const [advanceState, advance, advancing] = useActionState(setOrderStatusAction.bind(null, id, status, next ?? status), idle);
  const [cancelState, cancel, cancelling] = useActionState(setOrderStatusAction.bind(null, id, status, "cancelled"), idle);
  const busy = advancing || cancelling;

  function confirmCancel(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(`Cancel order #${orderNumber}? This can’t be undone.`)) event.preventDefault();
  }

  return <div className="admin-order-actions">
    {next && <form action={advance}><button className="button button--primary" type="submit" disabled={busy}>{advancing ? "Saving…" : `Mark as ${ORDER_STATUS_LABELS[next].toLowerCase()}`}</button></form>}
    {canCancelOrder(status) && <form action={cancel} onSubmit={confirmCancel}><button className="admin-order-cancel" type="submit" disabled={busy}>{cancelling ? "Cancelling…" : "Cancel order"}</button></form>}
    <ActionFeedback state={cancelState.status === "idle" ? advanceState : cancelState} />
  </div>;
}
