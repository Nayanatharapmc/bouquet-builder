import Link from "next/link";
import Image from "next/image";
import { getAdminCatalogue } from "@/lib/admin/queries";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";
import { DeleteButton, StatusToggle } from "@/components/admin/admin-actions";

const lkr = (minor: number) => new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100);

export default async function AdminFlowersPage() {
  const { flowers } = await getAdminCatalogue();
  return <div className="admin-page"><div className="admin-page-heading"><div><p className="admin-kicker">CATALOGUE</p><h1>Flowers &amp; prices</h1><p>Manage stem prices, photos, and availability.</p></div><Link href="/admin/flowers/new" className="button button--primary">＋ Add flower</Link></div>
    {flowers.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Flower</th><th>Type</th><th>Price / stem</th><th>Availability</th><th>Actions</th></tr></thead><tbody>{flowers.map((flower) => <tr key={flower.id}>
      <td><div className="admin-product-cell"><Image src={getFlowerPhotoUrl(flower.photo_path)} alt="" width={48} height={48} unoptimized /><div><strong>{flower.name}</strong><small>{flower.colour}</small></div></div></td><td>{flower.flower_type}</td><td className="admin-price">{lkr(flower.unit_price_minor)}</td>
      <td><StatusToggle kind="flower" id={flower.id} active={flower.is_available} version={flower.version} label={flower.name} /></td><td><div className="admin-row-actions"><Link className="admin-text-action" href={`/admin/flowers/${flower.id}`}>Edit</Link><DeleteButton kind="flower" id={flower.id} label={flower.name} /></div></td>
    </tr>)}</tbody></table></div> : <div className="admin-empty"><span>✿</span><h2>Your catalogue is ready for its first bloom</h2><p>Add a flower to start building the collection.</p><Link className="button button--primary" href="/admin/flowers/new">Add a flower</Link></div>}
  </div>;
}
