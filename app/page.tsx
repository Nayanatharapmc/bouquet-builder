import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/design-system";
import { PageFrame } from "@/components/site-shell";
import { HeroSlideshow } from "@/components/home/hero-slideshow";
import { FlowerCatalogueLoading, FlowerCatalogueSection } from "@/components/flower-catalogue-section";

const bouquetIdeas = [
  { name: "Soft & Romantic", label: "A gentle gesture", description: "Blush tones and graceful blooms for a day worth remembering.", image: "/flowers/romantic-bouquet.png" },
  { name: "The Classic Edit", label: "Made for the moment", description: "A joyful statement bouquet, chosen stem by stem.", image: "/flowers/graduation-bouquet.png" },
  { name: "A Bright Celebration", label: "Full of colour", description: "Fresh, happy colours for a proud new beginning.", image: "/flowers/celebration-bouquet.png" },
];

export default function Home() {
  return <PageFrame>
    <HeroSlideshow />

    <section className="trust-strip section-wrap" aria-label="CRELORA benefits">
      <div><p><strong>Your bouquet, your way</strong><small>Choose the stems you love</small></p></div>
      <div><p><strong>Know the price as you build</strong><small>Every stem is priced clearly</small></p></div>
      <div><p><strong>Thoughtfully hand-tied</strong><small>Made fresh for your moment</small></p></div>
    </section>

    <section className="inspiration section-wrap" id="bouquet-ideas">
      <div className="section-heading"><span className="section-heading__rule" /><div><span className="eyebrow">A LITTLE INSPIRATION</span><h2>Something lovely for their big day</h2><p>Start with a colour story, then make it your own.</p></div><span className="section-heading__rule" /></div>
      <div className="bouquet-grid">{bouquetIdeas.map((idea, index) => <Card className="bouquet-tile" key={idea.name}>
        <Link href="/builder" className="bouquet-tile__image" style={{ backgroundImage: `url("${idea.image}")` }} aria-label={`Start building: ${idea.name}`}><span className="bouquet-tile__number">0{index + 1}</span></Link>
        <div className="bouquet-tile__details"><span className="bouquet-tile__label">{idea.label}</span><h3>{idea.name}</h3><p>{idea.description}</p><Link className="button button--outline button--small" href="/builder">Build your own <span aria-hidden="true">&rarr;</span></Link></div>
      </Card>)}</div>
    </section>

    <section className="graduation-banner section-wrap">
      <div className="graduation-banner__image" role="img" aria-label="A celebratory graduation bouquet" />
      <div className="graduation-banner__content"><span className="eyebrow">A GIFT THAT FEELS PERSONAL</span><h2>Celebrate every milestone.</h2><p>Pick their favourite colours, choose each stem, and leave the arranging to us.</p></div>
      <Link className="button button--blush" href="/builder">Create their bouquet <span aria-hidden="true">&rarr;</span></Link>
    </section>

    <section className="how-section" id="how-it-works" tabIndex={-1}><div className="section-wrap how-section__inner"><span className="eyebrow">THOUGHTFUL, FROM THE FIRST STEM</span><h2>A lovely gift, made simple.</h2><div className="steps"><Card className="step-card"><span>01</span><h3>Choose your stems</h3><p>Pick your flowers and greenery, with each price shown as you build.</p></Card><Card className="step-card"><span>02</span><h3>Add a personal touch</h3><p>Choose a wrap and write a little note for their card.</p></Card><Card className="step-card"><span>03</span><h3>We make and deliver</h3><p>Our florists hand-tie your bouquet and bring it to their door.</p></Card></div><Link className="button button--primary home-builder-cta" href="/builder">Start your bouquet <span aria-hidden="true">&rarr;</span></Link></div></section>

    <Suspense fallback={<FlowerCatalogueLoading />}><FlowerCatalogueSection /></Suspense>
  </PageFrame>;
}
