import Link from "next/link";
import { DeleteButton, StatusToggle } from "@/components/admin/admin-actions";
import { getAdminTimeSlots } from "@/lib/admin/settings";

export default async function AdminTimeSlotsPage() {
  const slots = await getAdminTimeSlots();
  return <div className="admin-page">
    <div className="admin-page-heading"><div><p className="admin-kicker">DELIVERY</p><h1>Time slots</h1><p>Choose the delivery times customers can pick.</p></div><Link href="/admin/time-slots/new" className="button button--primary">＋ Add time slot</Link></div>
    {slots.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Time slot</th><th>Status</th><th>Actions</th></tr></thead><tbody>{slots.map((slot) => <tr key={slot.id}>
      <td><strong>{slot.label}</strong></td><td><StatusToggle kind="slot" id={slot.id} active={slot.is_active} label={slot.label} /></td>
      <td><div className="admin-row-actions"><Link className="admin-text-action" href={`/admin/time-slots/${slot.id}`}>Edit</Link><DeleteButton kind="slot" id={slot.id} label={slot.label} /></div></td>
    </tr>)}</tbody></table></div> : <div className="admin-empty"><span>◷</span><h2>No time slots yet</h2><p>Customers can’t order until you add a delivery time.</p><Link className="button button--primary" href="/admin/time-slots/new">Add a time slot</Link></div>}
  </div>;
}
