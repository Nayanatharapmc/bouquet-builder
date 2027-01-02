import Link from "next/link";
import { TimeSlotForm } from "@/components/admin/settings-forms";

export default function NewTimeSlotPage() {
  return <div className="admin-page admin-editor-page"><Link href="/admin/time-slots" className="admin-back-link">← Time slots</Link><p className="admin-kicker">DELIVERY</p><h1>Add a time slot</h1><p>Customers pick one of these times at checkout.</p><TimeSlotForm /></div>;
}
