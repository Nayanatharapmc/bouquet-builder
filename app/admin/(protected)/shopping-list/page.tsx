import Link from "next/link";
import { getShoppingList } from "@/lib/admin/orders";
import { colomboDate, formatDeliveryDate, isIsoDate } from "@/lib/orders/dates";

export default async function AdminShoppingListPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const params = await searchParams;
  const date = isIsoDate(params.date) ? params.date : colomboDate(1);
  const flowers = await getShoppingList(date);
  const toBuy = flowers.reduce((sum, flower) => sum + flower.stems_to_buy, 0);

  return <div className="admin-page">
    <div className="admin-page-heading"><div><p className="admin-kicker">FULFILMENT</p><h1>Shopping list</h1><p>Stems to buy from the wholesaler for one delivery date.</p></div><Link href={`/admin/orders?status=all&date=${date}`} className="button button--primary">Orders for this date</Link></div>
    <form className="admin-filter-bar" method="get" key={date}><label>Delivery date<input className="field" type="date" name="date" defaultValue={date} required /></label><button className="button button--primary" type="submit">Show list</button></form>
    <h2 className="admin-list-title">{formatDeliveryDate(date)}: {toBuy} {toBuy === 1 ? "stem" : "stems"} still to buy</h2>
    {flowers.length ? <><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Flower</th><th>Type</th><th>Still to buy</th><th>Total needed</th><th>Orders</th></tr></thead><tbody>{flowers.map((flower) => <tr key={`${flower.flower_name}-${flower.flower_colour}-${flower.flower_type}`}>
      <td><strong>{flower.flower_name}</strong><small className="admin-cell-note">{flower.flower_colour}</small></td><td>{flower.flower_type}</td><td className="admin-price">{flower.stems_to_buy}</td><td>{flower.total_stems}</td><td>{flower.order_count}</td>
    </tr>)}</tbody></table></div><p className="admin-list-note">“Still to buy” counts orders marked Received. Cancelled orders are left out.</p></> : <div className="admin-empty"><span>✿</span><h2>Nothing to buy</h2><p>There are no active orders for this delivery date.</p></div>}
  </div>;
}
