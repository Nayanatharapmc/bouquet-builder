import { Suspense } from "react";
import { Card, EmptyState, PriceDisplay, type Flower } from "@/components/design-system";
import { PageFrame } from "@/components/site-shell";
import { FlowerCatalogueLoading, FlowerCatalogueSection } from "@/components/flower-catalogue-section";

const bouquets: Flower[] = [
  { name: "Soft & Romantic", description: "A delicate mix of blooms in soft, elegant tones.", price: 4500, image: "/flowers/romantic-bouquet.png", tone: "#d98691", tag: "Bestseller" },
  { name: "The Graduation Edit", description: "A classic, bold bouquet made for their big day.", price: 5200, image: "/flowers/graduation-bouquet.png", tone: "#bd4e47", tag: "For their moment" },
  { name: "A Bright Celebration", description: "A cheerful mix to celebrate any special occasion.", price: 4800, image: "/flowers/celebration-bouquet.png", tone: "#e7a43d" },
];

export default function Home() {
  return <PageFrame>
    <section className="hero" id="home">
      <div className="hero__photo" role="img" aria-label="A hand-tied bouquet of pink and cream flowers" />
      <div className="hero__content"><span className="eyebrow"><span className="eyebrow__line" /> FLOWERS, YOUR WAY</span>
        <h1>Build a bouquet<br />that feels like <em>you.</em></h1>
        <p>Choose every stem. See every price.<br className="desktop-break" /> Made with love, just for them.</p>
        <a className="button button--primary" href="#build">Start building <span aria-hidden="true">→</span></a>
        <div className="hero__promises"><span><i>◇</i> Transparent prices</span><span><i>✿</i> Handcrafted to order</span></div>
      </div>
      <span className="hero__note">GATHERED WITH CARE · COLOMBO</span>
    </section>

    <section className="inspiration section-wrap" id="flowers">
      <div className="section-heading"><span className="section-heading__rule" /><div><span className="eyebrow">A LITTLE INSPIRATION</span><h2>Something lovely to start with</h2><p>Choose one of our ready-made designs, then make it your own.</p></div><span className="section-heading__rule" /></div>
      <div className="bouquet-grid">{bouquets.map((flower) => <article className="bouquet-tile" key={flower.name}>
        <a href="#build" className="bouquet-tile__image" style={{ backgroundImage: `url("${flower.image}")` }} aria-label={`Customize ${flower.name}`} />
        <div className="bouquet-tile__details"><span className="bouquet-tile__heart" aria-hidden="true">♡</span><h3>{flower.name}</h3><p>{flower.description}</p><PriceDisplay amount={flower.price} /><a className="button button--outline button--small" href="#build">Make it yours <span>→</span></a></div>
      </article>)}</div>
    </section>

    <section className="graduation-banner section-wrap" id="graduation">
      <div className="graduation-banner__image" role="img" aria-label="A celebratory bouquet" />
      <div className="graduation-banner__content"><span className="eyebrow">✳ &nbsp; FOR THEIR BIG MOMENT</span><h2>Celebrate every milestone.</h2><p>Build a custom bouquet to match their gown or faculty colours.</p></div>
      <a className="button button--blush" href="#build">Explore graduation <span>→</span></a>
    </section>

    <Suspense fallback={<FlowerCatalogueLoading />}><FlowerCatalogueSection /></Suspense>

    <section className="how-section" id="how-it-works"><div className="section-wrap how-section__inner"><span className="eyebrow">SIMPLE AS 1, 2, BLOOM</span><h2>A thoughtful gift, made easy.</h2><div className="steps"><Card className="step-card"><span>01</span><h3>Choose your stems</h3><p>Pick every flower yourself and see the price per stem.</p></Card><Card className="step-card"><span>02</span><h3>Make it personal</h3><p>Choose a wrap and add a little note from the heart.</p></Card><Card className="step-card"><span>03</span><h3>We hand-tie & deliver</h3><p>Our florists prepare it fresh for your special someone.</p></Card></div></div></section>
    <div className="demo-empty section-wrap"><EmptyState title="Your next favourite flower awaits" message="Our seasonal stem collection is growing. Come back soon for more." /></div>
  </PageFrame>;
}
