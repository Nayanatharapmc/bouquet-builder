"use client";

import { useRouter } from "next/navigation";
import type { BouquetSelection } from "@/components/customer/bouquet-store";
import { useBouquetStore } from "@/components/customer/bouquet-store";

function lkr(minor: number) {
  return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100);
}

export function ReadyMadeBouquetCard({
  name,
  description,
  image,
  items,
  wrappingId,
  wrappingName,
  priceMinor,
  available,
}: {
  name: string;
  description: string;
  image: string;
  items: Array<BouquetSelection & { name: string }>;
  wrappingId: string | null;
  wrappingName: string;
  priceMinor: number;
  available: boolean;
}) {
  const router = useRouter();
  const { setItems, setWrapping, setDelivery } = useBouquetStore();

  function chooseBouquet() {
    if (!available || !wrappingId) return;
    setItems(items.map(({ flowerId, quantity }) => ({ flowerId, quantity })));
    setWrapping(wrappingId);
    setDelivery({ zoneId: "", deliveryDate: "", slotId: "" });
    router.push("/builder/delivery");
  }

  return <article className="ready-bouquet-card">
    <div className="ready-bouquet-card__image" role="img" aria-label={name} style={{ backgroundImage: `url("${image}")` }} />
    <div className="ready-bouquet-card__body">
      <div className="ready-bouquet-card__topline"><span>READY TO ORDER</span><span>{wrappingName}</span></div>
      <h2>{name}</h2>
      <p>{description}</p>
      <ul className="ready-bouquet-card__items">{items.map((item) => <li key={item.flowerId}>{item.quantity} × {item.name}</li>)}</ul>
      <div className="ready-bouquet-card__purchase"><div><small>Bouquet with wrap</small><strong>{available ? lkr(priceMinor) : "Currently unavailable"}</strong></div><button className="button button--primary" type="button" onClick={chooseBouquet} disabled={!available}>{available ? "Choose this bouquet" : "Unavailable"}</button></div>
    </div>
  </article>;
}
