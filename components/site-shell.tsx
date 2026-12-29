"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBouquetStore } from "@/components/customer/bouquet-store";

function OrderTrackingIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="22" height="22"><path d="m12 3.5 8 4.2v8.6l-8 4.2-8-4.2V7.7l8-4.2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="m4.4 7.9 7.6 4 7.6-4M12 12v8" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M9 5.1 17 9.3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity=".75" /></svg>;
}

function BagIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="22" height="22"><path d="M4.5 9h15l1 11H3.5L4.5 9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M8.5 9V6.5a3.5 3.5 0 0 1 7 0V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><path d="M12 12.1c-.6-1.1-2.1-.9-2.1.4 0 1 2.1 2.4 2.1 2.4s2.1-1.4 2.1-2.4c0-1.3-1.5-1.5-2.1-.4Z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" /></svg>;
}

export function NavigationHeader() {
  const { state } = useBouquetStore();
  const count = state.items.reduce((sum, item) => sum + item.quantity, 0);
  return <header className="site-header">
    <Link className="brand" href="/" aria-label="CRELORA, artistic, creative and personalized"><span className="brand__mark" aria-hidden="true">✿</span><span className="brand__lockup"><span className="brand__name"><span className="brand__initial">C</span>RELORA</span><span className="brand__tagline">ARTISTIC · CREATIVE · PERSONALIZED</span></span></Link>
    <nav className="main-nav" aria-label="Main navigation"><Link href="/">Home</Link><Link href="/builder">Build a Bouquet</Link><Link href="/bouquets">Ready-made Bouquets</Link><Link href="/#how-it-works">How It Works</Link></nav>
    <div className="header-actions"><Link href="/track" aria-label="Track your order" className="icon-button"><OrderTrackingIcon /></Link><Link href="/builder" aria-label={`Your bouquet, ${count} stems`} className="icon-button icon-button--bag"><BagIcon /><span>{count}</span></Link></div>
    <Link className="mobile-build" href="/builder">Build <span aria-hidden="true">&rarr;</span></Link>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer" id="footer"><Link className="brand brand--footer" href="/" aria-label="CRELORA home"><span className="brand__mark" aria-hidden="true">✿</span><span className="brand__lockup"><span className="brand__name"><span className="brand__initial">C</span>RELORA</span></span></Link><p><strong>ARTISTIC &bull; CREATIVE &bull; PERSONALIZED</strong><br /><em>Create something unforgettable.</em></p><div className="footer-links"><Link href="/flowers">Our flowers</Link><Link href="/#how-it-works">How it works</Link><Link href="/track">Track an order</Link><Link href="/admin/login">Founder login</Link><a href="mailto:hello@bouquetbuilder.lk">Get in touch</a></div><small>&copy; 2026 CRELORA &middot; Made with care in Sri Lanka</small></footer>;
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <><NavigationHeader /><main>{children}</main><SiteFooter /></>;
}
