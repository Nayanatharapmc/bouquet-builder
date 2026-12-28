"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { CustomerFlower } from "@/lib/customer/catalogue";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";
import { useBouquetStore } from "@/components/customer/bouquet-store";

function lkr(minor: number) {
  return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100);
}

export function FlowerCatalogue({ flowers, builder = false }: { flowers: CustomerFlower[]; builder?: boolean }) {
  const router = useRouter();
  const { state, hydrated, setQuantity } = useBouquetStore();
  const [query, setQuery] = useState("");
  const [colour, setColour] = useState("All colours");
  const [type, setType] = useState("All types");
  const [kind, setKind] = useState<"All items" | "Flowers" | "Greenery">("All items");
  const [priceBand, setPriceBand] = useState("Any price");
  const colours = useMemo(() => ["All colours", ...new Set(flowers.map((flower) => flower.colour))], [flowers]);
  const types = useMemo(() => ["All types", ...new Set(flowers.map((flower) => flower.flower_type))], [flowers]);
  const matching = flowers.filter((flower) => {
    const searchable = `${flower.name} ${flower.flower_type} ${flower.colour}`.toLowerCase();
    const isGreenery = /greenery|foliage|leaf|leaves|fern|eucalyptus|ruscus|salal/i.test(`${flower.name} ${flower.flower_type}`);
    const priceMatches = priceBand === "Any price" || (priceBand === "Under LKR 500" && flower.unit_price_minor < 50000) || (priceBand === "LKR 500-1,000" && flower.unit_price_minor >= 50000 && flower.unit_price_minor <= 100000) || (priceBand === "Over LKR 1,000" && flower.unit_price_minor > 100000);
    return searchable.includes(query.toLowerCase()) && (colour === "All colours" || flower.colour === colour) && (type === "All types" || flower.flower_type === type) && (kind === "All items" || (kind === "Greenery" ? isGreenery : !isGreenery)) && priceMatches;
  });
  const selected = new Map(state.items.map((item) => [item.flowerId, item.quantity]));

  return <div className={`customer-catalogue${builder ? " customer-catalogue--builder" : ""}`}>
    <div className="customer-catalogue__tools">
      <label className="customer-search"><span className="sr-only">Search flowers and greenery</span><svg className="customer-search__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4.3 4.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search flowers, colours..." /></label>
      <label><span className="sr-only">Filter by flower type</span><select value={type} onChange={(event) => setType(event.target.value)}>{types.map((option) => <option key={option}>{option}</option>)}</select></label>
      <label><span className="sr-only">Filter by price per stem</span><select value={priceBand} onChange={(event) => setPriceBand(event.target.value)}><option>Any price</option><option>Under LKR 500</option><option>LKR 500-1,000</option><option>Over LKR 1,000</option></select></label>
    </div>
    <div className="customer-item-kind-filter" aria-label="Filter by item kind">{(["All items", "Flowers", "Greenery"] as const).map((option) => <button key={option} type="button" className={option === kind ? "is-selected" : ""} aria-pressed={option === kind} onClick={() => setKind(option)}>{option}</button>)}</div>
    <div className="customer-colour-filters" aria-label="Filter by colour">{colours.map((option) => <button key={option} type="button" className={option === colour ? "is-selected" : ""} onClick={() => setColour(option)}>{option}</button>)}</div>
    {matching.length === 0 ? <div className="customer-empty"><span>&#10047;</span><h2>No matching stems</h2><p>Try a different search or colour.</p></div> : <div className="customer-flower-grid">{matching.map((flower) => {
      const quantity = selected.get(flower.id) ?? 0;
      return <article className="customer-flower-card" key={flower.id}>
        <div className="customer-flower-card__photo" style={{ backgroundImage: `url("${getFlowerPhotoUrl(flower.photo_path, flower)}")` }} role="img" aria-label={`${flower.colour} ${flower.name}`}><span className="customer-available">{/greenery|foliage|leaf|leaves|fern|eucalyptus|ruscus|salal/i.test(`${flower.name} ${flower.flower_type}`) ? "Fresh greenery" : "Fresh today"}</span></div>
        <div className="customer-flower-card__details"><p className="customer-flower-card__colour">{flower.colour}</p><h3>{flower.name}</h3><p className="customer-flower-card__type">{flower.flower_type}</p>
          <div className="customer-flower-card__purchase"><strong>{lkr(flower.unit_price_minor)} <small>/ stem</small></strong>{builder || quantity > 0 ? <div className="stem-stepper" aria-label={`${flower.name} stem quantity`}><button type="button" onClick={() => setQuantity(flower.id, quantity - 1)} disabled={!hydrated || quantity === 0} aria-label={`Remove one ${flower.name}`}>-</button><span aria-live="polite">{quantity}</span><button type="button" onClick={() => setQuantity(flower.id, quantity + 1)} disabled={!hydrated || quantity >= 50} aria-label={`Add one ${flower.name}`}>+</button></div> : <button className="button button--outline button--small" type="button" onClick={() => { setQuantity(flower.id, 1); router.push("/builder"); }}>Build with this</button>}</div>
        </div>
      </article>;
    })}</div>}
  </div>;
}
