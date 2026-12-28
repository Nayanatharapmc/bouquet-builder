"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBouquetStore } from "@/components/customer/bouquet-store";

function SearchIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="22" height="22"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4.3 4.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}

function HeartIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="22" height="22"><path d="M20.8 8.8c0 5.2-8.8 10.4-8.8 10.4S3.2 14 3.2 8.8a4.5 4.5 0 0 1 8.8-1.4 4.5 4.5 0 0 1 8.8 1.4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>;
}

function BagIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="22" height="22"><path d="M4.5 8.5h15l1 12h-17l1-12Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M9 9V6a3 3 0 0 1 6 0v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}

export function NavigationHeader() {
  const { state } = useBouquetStore();
  const count = state.items.reduce((sum, item) => sum + item.quantity, 0);
  return <header className="site-header">
    <Link className="brand" href="/" aria-label="Bouquet Builder home"><span className="brand__mark" aria-hidden="true">&#10047;</span><span className="brand__name">Bouquet<br />Builder</span></Link>
    <nav className="main-nav" aria-label="Main navigation"><Link href="/">Home</Link><Link href="/builder">Build a Bouquet</Link><Link href="/#graduation">Graduation</Link><Link href="/#how-it-works">How It Works</Link></nav>
    <div className="header-actions"><Link href="/flowers" aria-label="Search flowers" className="icon-button"><SearchIcon /></Link><Link href="/track" aria-label="Track your order" className="icon-button"><HeartIcon /></Link><Link href="/builder" aria-label={`Your bouquet, ${count} stems`} className="icon-button icon-button--bag"><BagIcon /><span>{count}</span></Link></div>
    <Link className="mobile-build" href="/builder">Build <span aria-hidden="true">&rarr;</span></Link>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer" id="footer"><Link className="brand brand--footer" href="/"><span className="brand__mark" aria-hidden="true">&#10047;</span><span className="brand__name">Bouquet<br />Builder</span></Link><p>Thoughtfully gathered in Sri Lanka, made just for your moment.</p><div className="footer-links"><Link href="/flowers">Our flowers</Link><Link href="/#how-it-works">How it works</Link><Link href="/track">Track an order</Link><Link href="/admin/login">Founder login</Link><a href="mailto:hello@bouquetbuilder.lk">Get in touch</a></div><small>&copy; 2026 Bouquet Builder &middot; Made with care in Sri Lanka</small></footer>;
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <><NavigationHeader /><main>{children}</main><SiteFooter /></>;
}
