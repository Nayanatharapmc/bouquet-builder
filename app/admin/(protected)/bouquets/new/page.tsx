import Link from "next/link";
import { getAdminCatalogue } from "@/lib/admin/queries";
import { ReadyMadeBouquetForm } from "@/components/admin/admin-actions";

export default async function NewReadyMadeBouquetPage() {
  const { flowers, wrapping } = await getAdminCatalogue();
  return <div className="admin-page admin-editor-page">
    <Link href="/admin/bouquets" className="admin-back-link">← Ready-made bouquets</Link>
    <p className="admin-kicker">PRODUCTS</p><h1>Add a ready-made bouquet</h1>
    <p>Choose the arrangement, photo, flowers, and wrapping. The customer price follows your current catalogue prices.</p>
    <ReadyMadeBouquetForm flowers={flowers} wrapping={wrapping} />
  </div>;
}
