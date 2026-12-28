import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminRecord } from "@/lib/admin/queries";
import { DeliveryZoneForm } from "@/components/admin/admin-actions";
import type { DeliveryZoneRow } from "@/types/database.types";
export default async function EditZonePage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; const zone = await getAdminRecord("zone", id); if (!zone) notFound(); return <div className="admin-page admin-editor-page"><Link href="/admin/zones" className="admin-back-link">← Delivery zones</Link><p className="admin-kicker">DELIVERY</p><h1>Edit {zone.name}</h1><p>Update this delivery area and its fee.</p><DeliveryZoneForm initialZone={zone as DeliveryZoneRow} /></div>; }
