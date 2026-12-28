import Link from "next/link";
import { DeliveryZoneForm } from "@/components/admin/admin-actions";
export default function NewZonePage() { return <div className="admin-page admin-editor-page"><Link href="/admin/zones" className="admin-back-link">← Delivery zones</Link><p className="admin-kicker">DELIVERY</p><h1>Add a delivery zone</h1><p>List the areas served and the delivery fee in LKR.</p><DeliveryZoneForm /></div>; }
