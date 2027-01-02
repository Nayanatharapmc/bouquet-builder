export const ORDER_STATUSES = ["received", "flowers_bought", "bouquet_made", "out_for_delivery", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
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

export function paymentLabel(method: string, status: string): string {
  const paid = status === "paid" ? "Paid" : status === "refunded" ? "Refunded" : status === "unpaid_on_delivery" ? "Collect cash on delivery" : "Not paid yet";
  return method === "cod" ? paid : `${paid} (online)`;
}
