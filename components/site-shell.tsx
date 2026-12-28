"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBouquetStore } from "@/components/customer/bouquet-store";

export function NavigationHeader() {
  const { state } = useBouquetStore();
  const count = state.items.reduce((sum, item) => sum + item.quantity, 0);
  return <header className="site-header">
    <Link className="brand" href="/" aria-label="Bouquet Builder home"><span className="brand__mark" aria-hidden="true">❀</span><span className="brand__name">Bouquet<br />Builder</span></Link>
    <nav className="main-nav" aria-label="Main navigation"><Link href="/">Home</Link><Link href="/builder">Build a Bouquet</Link><Link href="/#graduation">Graduation</Link><Link href="/#how-it-works">How It Works</Link></nav>
    <div className="header-actions"><Link href="/flowers" aria-label="Search flowers" className="icon-button">⌕</Link><Link href="/track" aria-label="Track your order" className="icon-button">♡</Link><Link href="/builder" aria-label={`Your bouquet, ${count} stems`} className="icon-button icon-button--bag">♧<span>{count}</span></Link></div>
    <Link className="mobile-build" href="/builder">Build <span aria-hidden="true">→</span></Link>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer" id="footer"><Link className="brand brand--footer" href="/"><span className="brand__mark" aria-hidden="true">❀</span><span className="brand__name">Bouquet<br />Builder</span></Link><p>Thoughtfully gathered in Sri Lanka, made just for your moment.</p><div className="footer-links"><Link href="/flowers">Our flowers</Link><Link href="/#how-it-works">How it works</Link><Link href="/track">Track an order</Link><a href="mailto:hello@bouquetbuilder.lk">Get in touch</a></div><small>© 2026 Bouquet Builder · Made with care in Sri Lanka</small></footer>;
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <><NavigationHeader /><main>{children}</main><SiteFooter /></>;
}
