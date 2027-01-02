import Link from "next/link";
import { after } from "next/server";
import { countReceiptsToCheck, getAdminOrders, type OrderStatusFilter } from "@/lib/admin/orders";
import { sendDueEmails } from "@/lib/email/outbox";
import { formatDeliveryDate, isIsoDate } from "@/lib/orders/dates";
import { isOrderStatus, ORDER_STATUS_LABELS, ORDER_STATUSES, type OrderStatus } from "@/lib/orders/status";

const lkr = (minor: number) => new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100);

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const params = await searchParams;
  const status: OrderStatusFilter = params.status === "all" || params.status === "receipts" || isOrderStatus(params.status) ? params.status : "open";
  const date = isIsoDate(params.date) ? params.date : null;
  const page = typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;
  const [{ orders, hasMore }, receipts] = await Promise.all([getAdminOrders({ status, date, page }), countReceiptsToCheck()]);
  // Opening this page also retries emails that failed earlier.
  after(sendDueEmails);
  const pageHref = (target: number) => `/admin/orders?${new URLSearchParams({ status, ...(date ? { date } : {}), page: String(target) })}`;

  return <div className="admin-page">
    <div className="admin-page-heading"><div><p className="admin-kicker">FULFILMENT</p><h1>Orders</h1><p>See what to make and deliver, and keep customers’ tracking up to date.</p></div><Link href={date ? `/admin/shopping-list?date=${date}` : "/admin/shopping-list"} className="button button--primary">Shopping list</Link></div>
    {receipts > 0 && status !== "receipts" && <p className="admin-receipts-notice"><strong>{receipts === 1 ? "1 transfer receipt" : `${receipts} transfer receipts`} to check.</strong> <Link className="admin-text-action" href="/admin/orders?status=receipts">Check now</Link></p>}
    <form className="admin-filter-bar" method="get" key={`${status}-${date}`}>
      <label>Status<select className="field" name="status" defaultValue={status}><option value="open">Open orders</option><option value="receipts">Receipts to check</option><option value="all">All orders</option>{ORDER_STATUSES.map((value) => <option value={value} key={value}>{ORDER_STATUS_LABELS[value]}</option>)}</select></label>
      <label>Delivery date<input className="field" type="date" name="date" defaultValue={date ?? ""} /></label>
      <button className="button button--primary" type="submit">Show orders</button>
      {(status !== "open" || date) && <Link className="admin-text-action" href="/admin/orders">Clear filters</Link>}
    </form>
    {orders.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th>Zone</th><th>Total</th><th>Status</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}>
      <td><Link className="admin-text-action" href={`/admin/orders/${order.id}`}>#{order.order_number}</Link></td>
      <td><strong>{order.customer_name}</strong><small className="admin-cell-note">{order.phone}</small>{order.is_gift && <small className="admin-cell-note">Gift for {order.recipient_name}</small>}</td>
      <td>{formatDeliveryDate(order.delivery_date)}<small className="admin-cell-note">{order.slot_label_snapshot}</small></td>
      <td>{order.zone_name_snapshot}</td><td className="admin-price">{lkr(order.grand_total_minor)}</td>
      <td><span className={`admin-order-badge admin-order-badge--${order.order_status}`}>{ORDER_STATUS_LABELS[order.order_status as OrderStatus]}</span>{order.payment_status === "under_review" && <small className="admin-cell-note">Receipt to check</small>}{order.payment_status === "refund_due" && <small className="admin-cell-note">Refund due</small>}</td>
    </tr>)}</tbody></table></div> : <div className="admin-empty"><span>✿</span><h2>No orders here</h2><p>{status === "open" && !date ? "New customer orders will appear on this page." : "No orders match these filters."}</p></div>}
    {(page > 1 || hasMore) && <nav className="admin-pagination" aria-label="Order pages">{page > 1 && <Link className="admin-text-action" href={pageHref(page - 1)}>← Previous</Link>}<span>Page {page}</span>{hasMore && <Link className="admin-text-action" href={pageHref(page + 1)}>Next →</Link>}</nav>}
  </div>;
}
