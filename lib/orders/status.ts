export const ORDER_STATUSES = ["awaiting_payment", "received", "flowers_bought", "bouquet_made", "out_for_delivery", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting payment",
  received: "Received",
  flowers_bought: "Flowers bought",
  bouquet_made: "Bouquet made",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const OPEN_ORDER_STATUSES: OrderStatus[] = ["received", "flowers_bought", "bouquet_made", "out_for_delivery"];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

/** The database enforces the same rules in admin_set_order_status. */
export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  const index = OPEN_ORDER_STATUSES.indexOf(status);
  return index < 0 ? null : OPEN_ORDER_STATUSES[index + 1] ?? "delivered";
}

export function canCancelOrder(status: OrderStatus): boolean {
  return status === "received";
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  unpaid_on_delivery: "Collect cash on delivery",
  under_review: "Receipt to check",
  paid: "Paid",
  expired: "Not paid in time",
  refund_due: "Refund due",
  refunded: "Refunded",
  chargedback: "Payment reversed by the bank",
};

export function paymentLabel(method: string, status: string): string {
  const label = PAYMENT_STATUS_LABELS[status] ?? "Not paid yet";
  return method === "cod" ? label : `${label} (${method === "bank_transfer" ? "bank transfer" : "online"})`;
}
