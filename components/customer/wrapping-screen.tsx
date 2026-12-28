"use client";

import Link from "next/link";
import Image from "next/image";
import type { WrappingOptionRow } from "@/types/database.types";
import { useBouquetStore } from "@/components/customer/bouquet-store";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";

function lkr(minor: number | null) { return minor === null ? "Included" : new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }

export function WrappingScreen({ options }: { options: WrappingOptionRow[] }) {
  const { state, hydrated, setWrapping, setCardMessage } = useBouquetStore();
  return <section className="customer-page checkout-page">
    <div className="checkout-progress"><span className="is-done">01 <small>Flowers</small></span><i /><span className="is-current">02 <small>Wrapping &amp; card</small></span><i /><span>03 <small>Delivery</small></span><i /><span>04 <small>Summary</small></span></div>
    <div className="customer-page-heading"><p className="eyebrow">A PERSONAL TOUCH</p><h1>Wrap it with love.</h1><p>Choose a wrapping style, then add a few words for their card.</p></div>
    <div className="wrapping-choice-grid">
      <button type="button" className={`wrapping-choice wrapping-choice--none${state.wrappingId === null ? " is-selected" : ""}`} aria-pressed={state.wrappingId === null} onClick={() => setWrapping(null)}><span className="wrapping-none-mark">✿</span><strong>Simple &amp; natural</strong><small>No extra wrapping charge</small><b>Included</b></button>
      {options.map((option) => <button type="button" key={option.id} className={`wrapping-choice${state.wrappingId === option.id ? " is-selected" : ""}`} aria-pressed={state.wrappingId === option.id} onClick={() => setWrapping(option.id)} disabled={!hydrated}>
        <Image src={getFlowerPhotoUrl(option.photo_path)} alt="" width={360} height={240} unoptimized /><strong>{option.name}</strong><small>Made by hand with care</small><b>{lkr(option.price_minor)}</b>
      </button>)}
    </div>
    <label className="card-message-field">A message for their card <span>Optional · up to 300 characters</span><textarea value={state.cardMessage} maxLength={300} rows={4} onChange={(event) => setCardMessage(event.target.value)} placeholder="Write something from the heart…" /></label>
    <div className="checkout-nav"><Link className="button button--outline" href="/builder">← Edit flowers</Link><Link className="button button--primary" href="/builder/delivery">Continue to delivery →</Link></div>
  </section>;
}
