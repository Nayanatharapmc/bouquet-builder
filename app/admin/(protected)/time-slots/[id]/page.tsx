import Link from "next/link";
import { notFound } from "next/navigation";
import { TimeSlotForm } from "@/components/admin/settings-forms";
import { getAdminTimeSlot } from "@/lib/admin/settings";

export default async function EditTimeSlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slot = await getAdminTimeSlot(id);
  if (!slot) notFound();
  return <div className="admin-page admin-editor-page"><Link href="/admin/time-slots" className="admin-back-link">← Time slots</Link><p className="admin-kicker">DELIVERY</p><h1>Edit time slot</h1><p>{slot.label}</p><TimeSlotForm slot={slot} /></div>;
}
