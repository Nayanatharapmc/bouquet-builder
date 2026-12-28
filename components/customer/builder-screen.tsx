"use client";

import Link from "next/link";
import Image from "next/image";
import type { CustomerFlower } from "@/lib/customer/catalogue";
import { FlowerCatalogue } from "@/components/customer/flower-catalogue";
import { useBouquetStore } from "@/components/customer/bouquet-store";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";

function lkr(minor: number) { return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }

export function BuilderScreen({ flowers }: { flowers: CustomerFlower[] }) {
  const { state, hydrated, setBudget } = useBouquetStore();
  const selected = new Map(state.items.map((item) => [item.flowerId, item.quantity]));
  const stems = state.items.reduce((sum, item) => sum + item.quantity, 0);
  const previewStems = state.items.flatMap((item) => {
    const flower = flowers.find((row) => row.id === item.flowerId);
    return flower ? Array.from({ length: Math.min(item.quantity, 12) }, () => flower) : [];
  }).slice(0, 12);
  const total = flowers.reduce((sum, flower) => sum + flower.unit_price_minor * (selected.get(flower.id) ?? 0), 0);
  const unavailable = state.items.filter((item) => !flowers.some((flower) => flower.id === item.flowerId));
  const budgetPercent = state.budgetMinor ? total / state.budgetMinor : 0;
  const budgetTone = budgetPercent > 1 ? "over" : budgetPercent >= .85 ? "near" : "";

  return <div className="customer-page customer-builder-page">
    <div className="customer-page-heading"><p className="eyebrow">YOUR BOUQUET, YOUR WAY</p><h1>Choose every stem.</h1><p>Mix flowers and fresh greenery, then build your bouquet one stem at a time.</p></div>
    <section className="builder-preview" aria-label="Bouquet preview">
      <div className="builder-preview__garden" aria-hidden="true">
        {previewStems.map((flower, index) => <Image className="builder-preview__stem" key={`${flower.id}-${index}`} src={getFlowerPhotoUrl(flower.preview_image_path || flower.photo_path, flower)} alt="" width={320} height={320} unoptimized style={{ left: `calc(50% + ${(index - (previewStems.length - 1) / 2) * 19}px)`, bottom: `${index % 2 ? -21 : -9}px`, zIndex: index + 1, transform: `translateX(-50%) rotate(${(index % 5 - 2) * 7}deg)` }} />)}
        {stems === 0 && <span className="preview-empty-mark">&#10047;</span>}
      </div>
      <div className="builder-preview__copy"><span className="eyebrow">A LITTLE PREVIEW</span><h2>{stems ? `${stems} lovely ${stems === 1 ? "stem" : "stems"}` : "Your bouquet starts here"}</h2><p>{stems ? state.items.map((item) => `${selected.get(item.flowerId)}  x  ${flowers.find((flower) => flower.id === item.flowerId)?.name ?? "Flower"}`).join("  |  ") : "Tap the plus buttons below to add your favourite flowers or greenery."}</p><small>Photo preview. Your florist will arrange each bouquet by hand.</small></div>
      <div className={`builder-budget${budgetTone ? ` builder-budget--${budgetTone}` : ""}`}>
        <div className="builder-budget__top"><label htmlFor="budget-slider">Your budget <strong>{state.budgetMinor ? lkr(state.budgetMinor) : "Optional"}</strong></label><button type="button" onClick={() => setBudget(state.budgetMinor ? null : 1000000)}>{state.budgetMinor ? "Skip budget" : "Set a budget"}</button></div>
        {state.budgetMinor && <input id="budget-slider" type="range" min="250000" max="5000000" step="25000" value={state.budgetMinor} onChange={(event) => setBudget(Number(event.target.value))} aria-label="Bouquet budget in LKR" />}
        <div className="builder-budget__total"><span>Stem total</span><strong>{lkr(total)}</strong></div>
        {state.budgetMinor && <p className="builder-budget__message">{budgetTone === "over" ? "Your stems are over budget. Adjust your selection to bring the total back." : budgetTone === "near" ? "You are getting close to your budget." : `${lkr(Math.max(0, state.budgetMinor - total))} left in your budget.`}</p>}
      </div>
    </section>
    {unavailable.length > 0 && <div className="customer-notice" role="status"><strong>A stem in your saved bouquet is no longer available.</strong><p>Remove it below to continue.</p></div>}
    <section className="customer-flower-section"><div className="customer-section-heading"><div><span className="eyebrow">PICK YOUR PETALS</span><h2>Flowers &amp; greenery</h2><p>Every price is shown per stem in LKR.</p></div><Link href="/flowers">View catalogue <span>&rarr;</span></Link></div>
      {flowers.length ? <FlowerCatalogue flowers={flowers} builder /> : <div className="customer-empty"><span>&#10047;</span><h2>Flowers are resting for a moment</h2><p>Our current flower selection is not available. Please check back soon.</p></div>}
    </section>
    <div className="builder-sticky-total"><div><small>{stems} {stems === 1 ? "stem" : "stems"}</small><strong>{lkr(total)}</strong></div><Link className="button button--primary" href="/builder/wrapping" aria-disabled={stems === 0 || !hydrated} onClick={(event) => { if (stems === 0 || !hydrated) event.preventDefault(); }}>Continue <span>&rarr;</span></Link></div>
  </div>;
}

