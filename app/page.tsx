import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/design-system";
import { PageFrame } from "@/components/site-shell";
import { FlowerCatalogueLoading, FlowerCatalogueSection } from "@/components/flower-catalogue-section";

const graduationIdeas = [
  { name: "Soft & Romantic", description: "A gentle mix for a day they’ll remember.", image: "/flowers/romantic-bouquet.png" },
  { name: "The Graduation Edit", description: "A joyful bouquet for their big moment.", image: "/flowers/graduation-bouquet.png" },
  { name: "A Bright Celebration", description: "Colourful stems for a proud new beginning.", image: "/flowers/celebration-bouquet.png" },
];

export default function Home() {
  return <PageFrame>
    <section className="hero" id="home">
      <div className="hero__photo" role="img" aria-label="A hand-tied bouquet of pink and cream flowers" />
      <div className="hero__content"><span className="eyebrow"><span className="eyebrow__line" /> FLOWERS, YOUR WAY</span>
        <h1>Build a bouquet<br />that feels like <em>you.</em></h1>
        <p>Choose every stem. See every price.<br className="desktop-break" /> Made with love, just for them.</p>
        <Link className="button button--primary" href="/builder">Start building <span aria-hidden="true">→</span></Link>
        <div className="hero__promises"><span><i>◇</i> Transparent prices</span><span><i>✿</i> Handcrafted to order</span></div>
      </div>
      <span className="hero__note">GATHERED WITH CARE · COLOMBO</span>
    </section>

    <section className="inspiration section-wrap" id="graduation">
      <div className="section-heading"><span className="section-heading__rule" /><div><span className="eyebrow">THE GRADUATION COLLECTION</span><h2>A little inspiration for their big day</h2><p>Choose a colour story to start, then build it stem by stem.</p></div><span className="section-heading__rule" /></div>
      <div className="bouquet-grid">{graduationIdeas.map((idea) => <Card className="bouquet-tile" key={idea.name}>
        <Link href="/builder" className="bouquet-tile__image" style={{ backgroundImage: `url("${idea.image}")` }} aria-label={`Start a ${idea.name} bouquet`} />
        <div className="bouquet-tile__details"><span className="bouquet-tile__heart" aria-hidden="true">✿</span><h3>{idea.name}</h3><p>{idea.description}</p><Link className="button button--outline button--small" href="/builder">Make it yours <span>→</span></Link></div>
      </Card>)}</div>
    </section>

    <section className="graduation-banner section-wrap">
      <div className="graduation-banner__image" role="img" aria-label="A celebratory graduation bouquet" />
      <div className="graduation-banner__content"><span className="eyebrow">✳ &nbsp; FOR THEIR BIG MOMENT</span><h2>Celebrate every milestone.</h2><p>Choose stems to match their gown, faculty, or favourite colours.</p></div>
      <Link className="button button--blush" href="/builder">Build their bouquet <span>→</span></Link>
    </section>

    <Suspense fallback={<FlowerCatalogueLoading />}><FlowerCatalogueSection /></Suspense>

    <section className="how-section" id="how-it-works"><div className="section-wrap how-section__inner"><span className="eyebrow">SIMPLE AS 1, 2, BLOOM</span><h2>A thoughtful gift, made easy.</h2><div className="steps"><Card className="step-card"><span>01</span><h3>Choose your stems</h3><p>Pick every flower yourself and see its price per stem.</p></Card><Card className="step-card"><span>02</span><h3>Make it personal</h3><p>Choose a wrap and add a little note from the heart.</p></Card><Card className="step-card"><span>03</span><h3>We hand-tie &amp; deliver</h3><p>Our florists prepare it fresh for your special someone.</p></Card></div><Link className="button button--primary home-builder-cta" href="/builder">Start building</Link></div></section>
  </PageFrame>;
}
