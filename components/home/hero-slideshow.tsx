"use client";

import { useEffect, useState, type FocusEvent } from "react";
import Link from "next/link";
import Image from "next/image";

const slides = [
  {
    eyebrow: "ARTISTIC · CREATIVE · PERSONALIZED",
    firstLine: "Build a bouquet",
    secondLine: "that feels like ",
    emphasis: "you.",
    description: "Create something unforgettable. Choose each stem and see your total as you go. We’ll make it fresh, just for them.",
    image: "/flowers/hero-bouquet.png",
    alt: "A hand-tied bouquet of pink and cream flowers",
    note: "FRESHLY ARRANGED IN SRI LANKA",
  },
  {
    eyebrow: "A LITTLE COLOR, A LOT OF FEELING",
    firstLine: "Make their day",
    secondLine: "a little more ",
    emphasis: "beautiful.",
    description: "Pair joyful colors with flowers they love, then add your own thoughtful message.",
    image: "/flowers/celebration-bouquet.png",
    alt: "A bright celebration bouquet wrapped in warm colors",
    note: "MADE FOR THEIR MOMENT",
  },
  {
    eyebrow: "HAND-TIED WITH HEART",
    firstLine: "Give a moment",
    secondLine: "they’ll always ",
    emphasis: "remember.",
    description: "Choose a ready-made favorite or design every stem yourself. We’ll make it personal from the first bloom.",
    image: "/flowers/romantic-bouquet.png",
    alt: "A romantic bouquet of blush roses and delicate flowers",
    note: "THOUGHTFULLY MADE TO ORDER",
  },
  {
    eyebrow: "SOFT COLORS, TIMELESS FEELING",
    firstLine: "Send a little",
    secondLine: "garden of ",
    emphasis: "love.",
    description: "Blush roses, lavender blooms, and delicate details come together in a ready-made favorite.",
    image: "/flowers/ready-blush-garden.png",
    alt: "A blush garden bouquet with pink roses and lavender flowers",
    note: "A FAVORITE FROM OUR COLLECTION",
  },
  {
    eyebrow: "BRING ON THE BRIGHT DAYS",
    firstLine: "Let their day",
    secondLine: "shine a little ",
    emphasis: "brighter.",
    description: "Sunny gerberas and peach blooms make a thoughtful gift feel full of joy.",
    image: "/flowers/ready-sunlit-celebration.png",
    alt: "A sunny bouquet of golden gerberas and peach flowers",
    note: "COLORFUL, FRESH, PERSONAL",
  },
  {
    eyebrow: "A CLASSIC, MADE PERSONAL",
    firstLine: "Say it with",
    secondLine: "something ",
    emphasis: "beautiful.",
    description: "Rich red roses, ivory lilies, and fresh greenery, hand-tied for a moment worth remembering.",
    image: "/flowers/ready-classic-romance.png",
    alt: "A classic bouquet of deep red roses and ivory lilies",
    note: "THOUGHTFULLY HAND-TIED",
  },
];

function ArrowIcon({ direction }: { direction: "previous" | "next" }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none"><path d={direction === "previous" ? "M19 12H5m0 0 6.5-6.5M5 12l6.5 6.5" : "M5 12h14m0 0-6.5-6.5M19 12l-6.5 6.5"} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function HeroSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [pausedByUser, setPausedByUser] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const activeSlide = slides[activeIndex];

  useEffect(() => {
    if (pausedByUser || focusInside || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => setActiveIndex((index) => (index + 1) % slides.length), 5500);
    return () => window.clearInterval(interval);
  }, [focusInside, pausedByUser]);

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusInside(false);
  }

  return <section
    className="hero hero--slideshow"
    id="home"
    aria-label="CRELORA featured bouquets"
    onFocusCapture={() => setFocusInside(true)}
    onBlurCapture={handleBlur}
  >
    <div className="hero__visual"><Image key={activeSlide.image} src={activeSlide.image} alt={activeSlide.alt} fill sizes="100vw" priority={activeIndex === 0} className="hero__photo is-active" /></div>
    <div className="hero__content" key={activeSlide.image}>
      <span className="eyebrow"><span className="eyebrow__line" /> {activeSlide.eyebrow}</span>
      <h1>{activeSlide.firstLine}<br />{activeSlide.secondLine}<em>{activeSlide.emphasis}</em></h1>
      <p>{activeSlide.description}</p>
      <div className="hero__actions"><Link className="button button--primary" href="/builder">Start building <span aria-hidden="true">&rarr;</span></Link><Link className="hero__browse" href="/bouquets">Shop ready-made bouquets</Link></div>
      <div className="hero__promises"><span><i aria-hidden="true">&#10003;</i> Clear per-stem prices</span><span><i aria-hidden="true">&#10003;</i> Made to order</span></div>
    </div>
    <div className="hero__slide-note">{activeSlide.note}</div>
    <div className="hero__controls" role="group" aria-label="Bouquet slideshow controls">
      <button type="button" className="hero__control-button" aria-label="Previous slide" onClick={() => setActiveIndex((index) => (index - 1 + slides.length) % slides.length)}><ArrowIcon direction="previous" /></button>
      <div className="hero__dots" role="group" aria-label="Choose a slide">{slides.map((slide, index) => <button type="button" key={slide.image} className={`hero__dot${index === activeIndex ? " is-active" : ""}`} aria-label={`Show slide ${index + 1}: ${slide.firstLine}`} aria-pressed={index === activeIndex} onClick={() => setActiveIndex(index)} />)}</div>
      <button type="button" className="hero__control-button" aria-label="Next slide" onClick={() => setActiveIndex((index) => (index + 1) % slides.length)}><ArrowIcon direction="next" /></button>
      <span className="hero__control-divider" aria-hidden="true" />
      <button type="button" className="hero__control-button hero__pause-button" aria-label={pausedByUser ? "Resume slideshow" : "Pause slideshow"} aria-pressed={pausedByUser} onClick={() => setPausedByUser((paused) => !paused)}>{pausedByUser ? <span aria-hidden="true">▶</span> : <span className="hero__pause-glyph" aria-hidden="true"><i /><i /></span>}</button>
    </div>
  </section>;
}
