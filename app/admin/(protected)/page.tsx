import Link from "next/link";
import { getAdminCatalogue } from "@/lib/admin/queries";

export default async function AdminDashboardPage() {
  const { flowers, zones, wrapping, bouquets } = await getAdminCatalogue();
  const metrics = [
    { label: "Flowers in catalogue", value: flowers.length, href: "/admin/flowers", note: `${flowers.filter((flower) => flower.is_available).length} currently available` },
    { label: "Delivery zones", value: zones.length, href: "/admin/zones", note: `${zones.filter((zone) => zone.is_active).length} active zones` },
    { label: "Wrapping styles", value: wrapping.length, href: "/admin/wrapping", note: `${wrapping.filter((option) => option.is_active).length} active options` },
    { label: "Ready-made bouquets", value: bouquets.length, href: "/admin/bouquets", note: `${bouquets.filter((bouquet) => bouquet.is_active).length} shown to customers` },
  ];
  return <div className="admin-page">
    <div className="admin-page-heading"><div><p className="admin-kicker">YOUR WORKSPACE</p><h1>Good to see you</h1><p>Keep your flower catalogue and delivery details up to date.</p></div></div>
    <section className="admin-metrics" aria-label="Catalogue overview">{metrics.map((metric) => <Link className="admin-metric-card" href={metric.href} key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small>{metric.note}</small></Link>)}</section>
    <section className="admin-welcome-card"><div><p className="admin-kicker">CATALOGUE MANAGEMENT</p><h2>Everything customers can choose</h2><p>Update per-stem prices, availability, delivery zones, and wrapping options. Changes appear in the storefront.</p></div><Link className="button button--primary" href="/admin/flowers">Manage flowers</Link></section>
  </div>;
}
