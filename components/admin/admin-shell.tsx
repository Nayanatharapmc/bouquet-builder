import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAdminAction } from "@/app/admin/auth-actions";

const sections = [
  { href: "/admin", label: "Overview", icon: "⌂" },
  { href: "/admin/orders", label: "Orders", icon: "☰" },
  { href: "/admin/shopping-list", label: "Shopping list", icon: "✓" },
  { href: "/admin/flowers", label: "Flowers & prices", icon: "✿" },
  { href: "/admin/zones", label: "Delivery zones", icon: "⌖" },
  { href: "/admin/time-slots", label: "Time slots", icon: "◷" },
  { href: "/admin/wrapping", label: "Wrapping styles", icon: "◇" },
  { href: "/admin/bouquets", label: "Ready-made bouquets", icon: "✿" },
  { href: "/admin/settings", label: "Order settings", icon: "⚙" },
];

export function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <Link href="/admin" className="admin-brand" aria-label="CRELORA, artistic, creative and personalized"><span className="admin-brand__mark" aria-hidden="true">✿</span><span className="admin-brand__lockup"><b><span className="brand__initial">C</span>RELORA</b><small>ARTISTIC · CREATIVE · PERSONALIZED</small></span></Link>
      <p className="admin-sidebar__eyebrow">WORKSPACE</p>
      <nav aria-label="Admin navigation" className="admin-nav">
        {sections.map((section) => <Link href={section.href} key={section.href} className="admin-nav__link"><span aria-hidden="true">{section.icon}</span>{section.label}</Link>)}
      </nav>
      <div className="admin-sidebar__bottom"><Link href="/" className="admin-back-link">← &nbsp; View storefront</Link>
        <form action={signOutAdminAction}><button className="admin-signout" type="submit">Sign out</button></form>
      </div>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar"><div className="admin-topbar__mobile-brand">✿ CRELORA</div><div><span className="admin-topbar__label">SIGNED IN</span><span className="admin-topbar__email">{email}</span></div></header>
      <main className="admin-content">{children}</main>
    </div>
  </div>;
}

export function AdminLoading() {
  return <div className="admin-loading"><span className="state-card__spinner" role="status" aria-label="Loading admin workspace" /><p>Opening your workspace…</p></div>;
}
