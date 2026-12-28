"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { DeliveryZoneRow } from "@/types/database.types";
import { getDeliverySlotsAction, type DeliverySlot } from "@/app/customer-actions";
import { useBouquetStore } from "@/components/customer/bouquet-store";

function lkr(minor: number) { return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(minor / 100); }
function colomboDate(offset: number) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const date = new Date(`${get("year")}-${get("month")}-${get("day")}T12:00:00+05:30`);
  date.setDate(date.getDate() + offset);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
function prettyDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-LK", { dateStyle: "full", timeZone: "Asia/Colombo" }).format(new Date(`${value}T12:00:00+05:30`));
}

export function DeliveryScreen({ zones }: { zones: DeliveryZoneRow[] }) {
  const { state, setDelivery, setDetails } = useBouquetStore();
  const [slotResult, setSlotResult] = useState<{ date: string; slots: DeliverySlot[]; message: string; cutoff: string } | null>(null);
  const minDate = useMemo(() => colomboDate(1), []);
  const maxDate = useMemo(() => colomboDate(60), []);

  useEffect(() => {
    let active = true;
    if (!state.deliveryDate) return;
    getDeliverySlotsAction(state.deliveryDate).then((result) => {
      if (!active) return;
      setSlotResult({ date: state.deliveryDate, ...result });
      if (!result.slots.some((slot) => slot.id === state.slotId)) setDelivery({ slotId: "" });
    });
    return () => { active = false; };
  }, [state.deliveryDate, state.slotId, setDelivery]);

  const resultIsCurrent = slotResult?.date === state.deliveryDate;
  const slots = resultIsCurrent ? slotResult.slots : [];
  const slotMessage = resultIsCurrent ? slotResult.message : "";
  const cutoff = resultIsCurrent ? slotResult.cutoff : "";
  const loadingSlots = Boolean(state.deliveryDate && !resultIsCurrent);

  const chosenZone = zones.find((zone) => zone.id === state.zoneId);
  const canContinue = Boolean(state.zoneId && state.deliveryDate && state.slotId && (state.details?.address.trim().length ?? 0) >= 8);

  return <section className="customer-page checkout-page">
    <div className="checkout-progress"><span className="is-done">01 <small>Flowers</small></span><i /><span className="is-done">02 <small>Wrapping &amp; card</small></span><i /><span className="is-current">03 <small>Delivery</small></span><i /><span>04 <small>Summary</small></span></div>
    <div className="customer-page-heading"><p className="eyebrow">DELIVERED WITH CARE</p><h1>Where should it bloom?</h1><p>Choose a delivery area and time that works for them.</p></div>
    {zones.length === 0 ? <div className="customer-notice" role="alert"><h2>Delivery zones aren’t available yet.</h2><p>Please contact us before placing your order.</p></div> : <>
      <fieldset className="delivery-zone-fieldset"><legend>Delivery area</legend><div className="delivery-zone-grid">{zones.map((zone) => <button type="button" className={`delivery-zone-card${zone.id === state.zoneId ? " is-selected" : ""}`} key={zone.id} aria-pressed={zone.id === state.zoneId} onClick={() => setDelivery({ zoneId: zone.id })}><span>{zone.name}</span><small>{zone.areas.join(" · ")}</small><strong>{lkr(zone.fee_minor)} delivery</strong></button>)}</div></fieldset>
      <div className="delivery-date-block"><label htmlFor="delivery-date">Delivery date</label><input className="field" id="delivery-date" type="date" min={minDate} max={maxDate} value={state.deliveryDate} onChange={(event) => setDelivery({ deliveryDate: event.target.value, slotId: "" })} /><small>Choose a date in the next 60 days.{cutoff ? ` Orders for the next day close at ${cutoff} Sri Lanka time.` : " The next-day cut-off is configured by the florist."}</small></div>
      <fieldset className="delivery-slot-fieldset"><legend>Delivery time</legend>{loadingSlots ? <p className="delivery-helper" role="status">Checking available times…</p> : slots.length ? <div className="delivery-slot-grid">{slots.map((slot) => <button type="button" key={slot.id} className={`delivery-slot-card${state.slotId === slot.id ? " is-selected" : ""}`} onClick={() => setDelivery({ slotId: slot.id })} aria-pressed={state.slotId === slot.id}><strong>{slot.label}</strong><small>{slot.remaining} {slot.remaining === 1 ? "space" : "spaces"} left</small></button>)}</div> : <p className="delivery-helper">{slotMessage || "Choose a date to see available times."}</p>}</fieldset>
      <div className="delivery-date-summary">{state.deliveryDate && <><span>Selected date</span><strong>{prettyDate(state.deliveryDate)}</strong></>}{chosenZone && <><span>Delivery fee</span><strong>{lkr(chosenZone.fee_minor)}</strong></>}</div>
      <label className="delivery-address-field">Delivery address <span>Include house or building number, street, and a nearby landmark.</span><textarea className="field" value={state.details?.address ?? ""} onChange={(event) => setDetails({ name: state.details?.name ?? "", phone: state.details?.phone ?? "", email: state.details?.email ?? "", address: event.target.value })} rows={4} maxLength={500} placeholder="No. 12, Flower Road, Colombo 03, near…" required /></label>
      </>}
    <div className="checkout-nav"><Link className="button button--outline" href="/builder/wrapping">← Back</Link><Link className={`button button--primary${canContinue ? "" : " is-disabled"}`} href={canContinue ? "/builder/summary" : "#delivery-date"} aria-disabled={!canContinue} onClick={(event) => { if (!canContinue) event.preventDefault(); }}>Review order →</Link></div>
  </section>;
}
