"use client";

import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AdminActionState } from "@/app/admin/actions";
import { saveSettingsAction, saveTimeSlotAction } from "@/app/admin/settings-actions";
import { ActionFeedback } from "@/components/admin/admin-actions";
import { timeSlotName } from "@/lib/orders/time-slots";
import type { Tables } from "@/types/database.types";

const idle: AdminActionState = { status: "idle", message: "" };

// React resets a form after its action runs, which would show old choices after
// a save and clear the fields after an error. Submitting this way keeps them.
function submitWith(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  };
}

export function SettingsForm({ settings }: { settings: Tables<"settings"> | null }) {
  const [limit, setLimit] = useState(String(settings?.daily_order_limit ?? ""));
  const [cutoff, setCutoff] = useState(settings?.day_before_cutoff.slice(0, 5) ?? "");
  const [mode, setMode] = useState(settings?.service_charge_mode ?? "fixed");
  const [value, setValue] = useState(String(settings?.service_charge_value ?? "0"));
  const [state, formAction, pending] = useActionState(saveSettingsAction, idle);

  return <form className="admin-editor-form" onSubmit={submitWith(formAction)}>
    <input type="hidden" name="updated_at" value={settings?.updated_at ?? ""} />
    <div className="admin-form-grid">
      <label>Orders per delivery date<input className="field" name="daily_order_limit" type="number" min="1" max="1000" step="1" value={limit} onChange={(event) => setLimit(event.target.value)} required /><span className="admin-field-hint">Customers can’t choose a date once it reaches this number. Existing orders are kept if you lower it.</span></label>
      <label>Cut-off time<input className="field" name="day_before_cutoff" type="time" value={cutoff} onChange={(event) => setCutoff(event.target.value)} required /><span className="admin-field-hint">Orders for tomorrow close at this time today, Sri Lanka time.</span></label>
      <label>Service charge type<select className="field" name="service_charge_mode" value={mode} onChange={(event) => setMode(event.target.value)}><option value="fixed">Fixed amount per order</option><option value="percentage">Percentage of the flowers total</option></select></label>
      <label>{mode === "percentage" ? "Service charge (%)" : "Service charge (LKR)"}<input className="field" name="service_charge_value" type="number" min="0" max={mode === "percentage" ? 100 : 100000} step="0.01" value={value} onChange={(event) => setValue(event.target.value)} required /><span className="admin-field-hint">Added on top of the price of the wrapping style.</span></label>
    </div>
    <ActionFeedback state={state} />
    <div className="admin-form-actions"><button className="button button--primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button></div>
  </form>;
}

export function TimeSlotForm({ slot = null }: { slot?: Tables<"time_slots"> | null }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(saveTimeSlotAction.bind(null, slot?.id ?? null), idle);
  useEffect(() => {
    if (state.status === "success") router.push("/admin/time-slots");
  }, [router, state]);

  return <form className="admin-editor-form" onSubmit={submitWith(formAction)}>
    <div className="admin-form-grid">
      <label className="admin-form-span">Name<input className="field" name="name" defaultValue={slot ? timeSlotName(slot.label) : ""} required maxLength={60} placeholder="Morning" /><span className="admin-field-hint">Customers see the name followed by the times.</span></label>
      <label>Starts<input className="field" name="start_time" type="time" defaultValue={slot?.start_time.slice(0, 5)} required /></label>
      <label>Ends<input className="field" name="end_time" type="time" defaultValue={slot?.end_time.slice(0, 5)} required /></label>
      <label className="admin-check-field"><input name="is_active" type="checkbox" defaultChecked={slot?.is_active ?? true} /> Offer to customers</label>
    </div>
    {slot && <p className="admin-field-hint">Orders already placed keep the time the customer chose.</p>}
    <ActionFeedback state={state} />
    <div className="admin-form-actions"><button className="button button--primary" type="submit" disabled={pending}>{pending ? "Saving…" : slot ? "Save time slot" : "Add time slot"}</button><Link className="button button--outline" href="/admin/time-slots">Cancel</Link></div>
  </form>;
}
