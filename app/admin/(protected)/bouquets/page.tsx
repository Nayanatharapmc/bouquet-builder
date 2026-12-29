import Link from "next/link";
import Image from "next/image";
import { getAdminCatalogue } from "@/lib/admin/queries";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";
import { DeleteButton, StatusToggle } from "@/components/admin/admin-actions";

export default async function AdminBouquetsPage() {
  const { bouquets } = await getAdminCatalogue();
  return <div className="admin-page">
    <div className="admin-page-heading"><div><p className="admin-kicker">PRODUCTS</p><h1>Ready-made bouquets</h1><p>Publish florist-curated arrangements with prices based on current flower and wrapping prices.</p></div><Link href="/admin/bouquets/new" className="button button--primary">Add bouquet</Link></div>
    {bouquets.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Bouquet</th><th>Description</th><th>Storefront</th><th>Actions</th></tr></thead><tbody>{bouquets.map((bouquet) => <tr key={bouquet.id}>
      <td><div className="admin-product-cell"><Image src={getFlowerPhotoUrl(bouquet.photo_path)} alt="" width={56} height={56} unoptimized /><strong>{bouquet.name}</strong></div></td><td>{bouquet.description}</td>
      <td><StatusToggle kind="ready-bouquet" id={bouquet.id} active={bouquet.is_active} label={bouquet.name} /></td><td><DeleteButton kind="ready-bouquet" id={bouquet.id} label={bouquet.name} /></td>
    </tr>)}</tbody></table></div> : <div className="admin-empty"><span>✿</span><h2>No ready-made bouquets yet</h2><p>Add an arrangement to show it in the storefront.</p><Link className="button button--primary" href="/admin/bouquets/new">Add a bouquet</Link></div>}
  </div>;
}
