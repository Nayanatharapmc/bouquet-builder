import type { ReactNode } from "react";

export function NavigationHeader() {
  return <header className="site-header">
    <a className="brand" href="#home" aria-label="Bouquet Builder home"><span className="brand__mark" aria-hidden="true">❀</span><span className="brand__name">Bouquet<br />Builder</span></a>
    <nav className="main-nav" aria-label="Main navigation"><a className="main-nav__active" href="#home">Home</a><a href="#flowers">Build a Bouquet</a><a href="#graduation">Graduation</a><a href="#how-it-works">How It Works</a></nav>
    <div className="header-actions"><a href="#flowers" aria-label="Search flowers" className="icon-button">⌕</a><a href="#footer" aria-label="Your account" className="icon-button">♙</a><a href="#build" aria-label="Shopping bag" className="icon-button icon-button--bag">♧<span>0</span></a></div>
    <a className="mobile-build" href="#flowers">Build <span aria-hidden="true">→</span></a>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer" id="footer"><a className="brand brand--footer" href="#home"><span className="brand__mark" aria-hidden="true">❀</span><span className="brand__name">Bouquet<br />Builder</span></a><p>Thoughtfully gathered in Sri Lanka, made just for your moment.</p><div className="footer-links"><a href="#flowers">Our flowers</a><a href="#how-it-works">How it works</a><a href="mailto:hello@bouquetbuilder.lk">Get in touch</a></div><small>© 2026 Bouquet Builder · Made with care in Sri Lanka</small></footer>;
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <><NavigationHeader /><main>{children}</main><SiteFooter /></>;
}
