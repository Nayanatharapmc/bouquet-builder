import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatusActions, RefundAction } from "@/components/admin/order-status-actions";
import { ReceiptReview } from "@/components/admin/receipt-review";
import { getAdminOrder, getReceiptUrl } from "@/lib/admin/orders";
import { formatDeliveryDate, formatPlacedAt } from "@/lib/orders/dates";
import { whatsAppLink } from "@/lib/payments/receipts";
import { ORDER_STATUS_LABELS, paymentLabel, type OrderStatus } from "@/lib/orders/status";

const lkr = (minor: number) => new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100);

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const order = await getAdminOrder(id);
  if (!order) notFound();
  const status = order.order_status as OrderStatus;
  const receiptUrl = order.receipt_path ? await getReceiptUrl(order.receipt_path) : null;
  const confirmationLink = order.payment_method === "bank_transfer" && order.payment_status === "paid" && status === "received"
    ? whatsAppLink(order.phone, `Hello ${order.customer_name}, we’ve received your payment of ${lkr(order.grand_total_minor)}. Your CRELORA order #${order.order_number} is now placed for delivery on ${formatDeliveryDate(order.delivery_date)}. Thank you!`) : null;

  return <div className="admin-page admin-editor-page">
    <Link href="/admin/orders" className="admin-back-link">← Orders</Link>
    <p className="admin-kicker">PLACED {formatPlacedAt(order.created_at)}</p>
    <h1>Order #{order.order_number}</h1>
    <span className={`admin-order-badge admin-order-badge--${status}`}>{ORDER_STATUS_LABELS[status]}</span>
    <OrderStatusActions id={order.id} orderNumber={order.order_number} status={status} prepaidBy={order.payment_status === "paid" && order.payment_method !== "cod" ? order.payment_method : null} />
    {order.payment_status === "under_review" && order.receipt_path && <ReceiptReview key={order.receipt_path} id={order.id} receiptPath={order.receipt_path} receiptUrl={receiptUrl} orderNumber={order.order_number} total={lkr(order.grand_total_minor)} uploadedAt={order.receipt_uploaded_at ? formatPlacedAt(order.receipt_uploaded_at) : ""} />}
    {confirmationLink && <p className="admin-receipts-notice">Payment confirmed. <a className="admin-text-action" href={confirmationLink} target="_blank" rel="noreferrer">Tell the customer on WhatsApp</a></p>}
    {order.payment_status === "refund_due" && <RefundAction id={order.id} orderNumber={order.order_number} byTransfer={order.payment_method === "bank_transfer"} />}
    <div className="admin-order-grid">
      <section className="admin-order-card"><h2>Delivery</h2><dl>
        {order.is_gift && <><dt>Gift for</dt><dd>{order.recipient_name}<br /><a href={`tel:${order.recipient_phone}`}>{order.recipient_phone}</a></dd></>}
        <dt>When</dt><dd>{formatDeliveryDate(order.delivery_date)}<br />{order.slot_label_snapshot}</dd>
        <dt>Zone</dt><dd>{order.zone_name_snapshot}</dd>
        <dt>Address</dt><dd className="admin-order-text">{order.address}</dd>
      </dl></section>
      <section className="admin-order-card"><h2>{order.is_gift ? "Buyer" : "Customer"}</h2><dl>
        <dt>Name</dt><dd>{order.customer_name}</dd>
        <dt>Phone</dt><dd><a href={`tel:${order.phone}`}>{order.phone}</a></dd>
        <dt>Email</dt><dd><a href={`mailto:${order.email}`}>{order.email}</a></dd>
        {order.emailStatus && <><dt>Confirmation</dt><dd>{order.emailStatus === "sent" ? "Email sent" : order.emailStatus === "failed" ? "Email not sent yet; contact the customer if this doesn’t change" : "Email waiting to be sent"}</dd></>}
        <dt>Payment</dt><dd>{paymentLabel(order.payment_method, order.payment_status)}{order.payment_note && <small className="admin-cell-note">You asked: {order.payment_note}</small>}{receiptUrl && order.payment_status !== "under_review" && <><br /><a href={receiptUrl} target="_blank" rel="noreferrer">Open receipt</a></>}</dd>
      </dl></section>
      <section className="admin-order-card admin-order-card--wide"><h2>Bouquet</h2>
        <div className="admin-order-lines">{order.items.map((item) => <div key={item.id}><span><strong>{item.quantity} × {item.flower_name_snapshot}</strong><small className="admin-cell-note">{item.flower_colour_snapshot ? `${item.flower_colour_snapshot} · ` : ""}{lkr(item.unit_price_minor)} per stem</small></span><span>{lkr(item.line_total_minor)}</span></div>)}
          <div><span>Wrapping: {order.wrapping_name_snapshot ?? "Simple & natural"}</span><span>{lkr(order.wrapping_price_minor)}</span></div>
          <div><span>Service charge</span><span>{lkr(order.service_charge_minor)}</span></div>
          <div><span>Delivery</span><span>{lkr(order.delivery_fee_minor)}</span></div>
          <div className="admin-order-total"><strong>Total</strong><strong>{lkr(order.grand_total_minor)}</strong></div>
        </div>
        <h3>Card message</h3><p className="admin-order-text">{order.card_message ?? "No card message."}</p>
        {order.order_note && <><h3>Order note</h3><p className="admin-order-text">{order.order_note}</p></>}
      </section>
    </div>
  </div>;
}
