"use client";

import { useActionState, useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  createDeliveryZoneAction,
  createFlowerAction,
  createReadyMadeBouquetAction,
  createWrappingOptionAction,
  deleteCatalogueItemAction,
  toggleCatalogueStatusAction,
  updateDeliveryZoneAction,
  updateFlowerAction,
  updateWrappingOptionAction,
  type AdminActionState,
} from "@/app/admin/actions";
import type { DeliveryZoneRow, FlowerRow, WrappingOptionRow } from "@/types/database.types";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";

const idle: AdminActionState = { status: "idle", message: "" };
type FormAction = (state: AdminActionState, formData: FormData) => Promise<AdminActionState>;

export function ActionFeedback({ state }: { state: AdminActionState }) {
  if (state.status === "idle" || !state.message) return null;
  return <p className={`admin-form-message admin-form-message--${state.status}`} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>;
}

export function AdminSubmitButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return <button className="button button--primary" type="submit" disabled={pending}>{pending ? "Saving…" : children}</button>;
}

export function StatusToggle({ kind, id, active, version = null, label }: { kind: "flower" | "zone" | "wrapping" | "ready-bouquet" | "slot"; id: string; active: boolean; version?: number | null; label: string }) {
  const desired = !active;
  const action = toggleCatalogueStatusAction.bind(null, kind, id, desired, version);
  const [state, formAction, pending] = useActionState(action, idle);
  return <div className="admin-status-cell">
    <form action={formAction}><button className={`admin-status-toggle${active ? " is-active" : ""}`} type="submit" disabled={pending} aria-label={`${active ? "Deactivate" : "Activate"} ${label}`} aria-pressed={active}>
      <span className="admin-status-toggle__track"><span /></span><span>{pending ? "Saving…" : active ? "Active" : "Hidden"}</span>
    </button></form>
    {state.status === "error" && <span className="admin-inline-error" role="alert">{state.message}</span>}
  </div>;
}

export function DeleteButton({ kind, id, label }: { kind: "flower" | "zone" | "wrapping" | "ready-bouquet" | "slot"; id: string; label: string }) {
  const action = deleteCatalogueItemAction.bind(null, kind, id);
  const [state, formAction, pending] = useActionState(action, idle);
  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(`Delete “${label}”?`)) event.preventDefault();
  }
  return <div className="admin-delete-cell">
    <form action={formAction} onSubmit={confirmDelete}><button className="admin-icon-action admin-icon-action--danger" type="submit" disabled={pending} aria-label={`Delete ${label}`}>{pending ? "…" : "×"}</button></form>
    {state.status === "error" && <span className="admin-inline-error" role="alert">{state.message}</span>}
  </div>;
}

export function PhotoUpload({ kind, value, onUploaded }: { kind: "flowers" | "wrapping" | "ready-made"; value: string; onUploaded: (path: string) => void }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setMessage("");
    const signatures: Record<string, (bytes: Uint8Array) => boolean> = {
      "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
      "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
      "image/webp": (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP",
    };
    const signature = signatures[file.type];
    if (file.size > 5 * 1024 * 1024 || !signature) {
      setMessage("Choose a JPEG, PNG, or WebP image up to 5 MB.");
      return;
    }

    setPending(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!signature(bytes)) {
        setMessage("That file doesn’t look like a valid image.");
        return;
      }
      const extension = file.type === "image/jpeg" ? "jpg" : file.type.slice("image/".length);
      const path = `${kind}/${crypto.randomUUID()}.${extension}`;
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.storage.from("flower-photos").upload(path, file, {
        contentType: file.type,
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) {
        console.error("Admin photo upload failed", error);
        setMessage("Photo upload failed. Check your connection and admin access, then retry.");
        return;
      }
      onUploaded(path);
      setMessage("Photo uploaded. Save the form to use it.");
    } catch (error) {
      console.error("Admin photo upload failed", error);
      setMessage("Photo upload is temporarily unavailable.");
    } finally {
      setPending(false);
      input.value = "";
    }
  }

  return <div className="admin-photo-upload">
    <div className="admin-photo-upload__preview" style={value ? { backgroundImage: `url("${getFlowerPhotoUrl(value)}")` } : undefined} aria-label={value ? "Current flower photo preview" : "No image selected"} />
    <div><label className="admin-upload-button">{pending ? "Uploading…" : value ? "Replace image" : "Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={pending} onChange={handleFile} /></label>
      <p className="admin-field-hint">JPEG, PNG, or WebP. Maximum 5 MB.</p>{message && <p className={`admin-form-message ${message.includes("failed") || message.includes("valid") || message.includes("looks") ? "admin-form-message--error" : "admin-form-message--success"}`} role="status">{message}</p>}</div>
  </div>;
}

export function FlowerForm({ initialFlower = null }: { initialFlower?: FlowerRow | null }) {
  const router = useRouter();
  const [photoPath, setPhotoPath] = useState(initialFlower?.photo_path ?? "");
  const update = initialFlower ? updateFlowerAction.bind(null, initialFlower.id) : null;
  const action: FormAction = update ?? createFlowerAction;
  const [state, formAction] = useActionState(action, idle);

  useEffect(() => {
    if (state.status === "success") {
      if (initialFlower) router.refresh();
      else router.push("/admin/flowers");
    }
  }, [initialFlower, router, state.status]);

  return <form className="admin-editor-form" action={formAction}>
    <div className="admin-form-grid">
      <label>Flower name<input className="field" name="name" defaultValue={initialFlower?.name ?? ""} required maxLength={100} /></label>
      <label>Flower type<input className="field" name="flower_type" defaultValue={initialFlower?.flower_type ?? ""} required maxLength={60} placeholder="Rose, Lily, Carnation…" /></label>
      <label>Colour<input className="field" name="colour" defaultValue={initialFlower?.colour ?? ""} required maxLength={60} placeholder="Blush pink" /></label>
      <label>Price per stem (LKR)<input className="field" name="price_lkr" type="number" min="0.01" step="0.01" defaultValue={initialFlower ? (initialFlower.unit_price_minor / 100).toFixed(2) : ""} required /></label>
      <label>Daily stem limit <span className="admin-field-hint">Optional; leave blank for no limit.</span><input className="field" name="max_stems_per_day" type="number" min="1" step="1" defaultValue={initialFlower?.max_stems_per_day ?? ""} /></label>
      <label className="admin-check-field"><input name="is_available" type="checkbox" defaultChecked={initialFlower?.is_available ?? false} /> Show as available to customers</label>
    </div>
    <section className="admin-photo-field"><h2>Flower photo</h2><input type="hidden" name="photo_path" value={photoPath} />
      <PhotoUpload kind="flowers" value={photoPath} onUploaded={setPhotoPath} />
      {!photoPath && <p className="admin-form-message admin-form-message--error">Upload a photo before saving.</p>}
    </section>
    {initialFlower && <input type="hidden" name="version" value={initialFlower.version} />}
    <ActionFeedback state={state} />
    <div className="admin-form-actions"><AdminSubmitButton>{initialFlower ? "Save flower" : "Add flower"}</AdminSubmitButton><Link className="button button--outline" href="/admin/flowers">Cancel</Link></div>
  </form>;
}

export function DeliveryZoneForm({ initialZone = null }: { initialZone?: DeliveryZoneRow | null }) {
  const router = useRouter();
  const update = initialZone ? updateDeliveryZoneAction.bind(null, initialZone.id) : null;
  const action: FormAction = update ?? createDeliveryZoneAction;
  const [state, formAction] = useActionState(action, idle);
  useEffect(() => {
    if (state.status === "success") {
      if (initialZone) router.refresh();
      else router.push("/admin/zones");
    }
  }, [initialZone, router, state.status]);

  return <form className="admin-editor-form" action={formAction}>
    <div className="admin-form-grid">
      <label>Zone name<input className="field" name="name" defaultValue={initialZone?.name ?? ""} required maxLength={100} placeholder="Colombo 03" /></label>
      <label>Delivery fee (LKR)<input className="field" name="fee_lkr" type="number" min="0" step="0.01" defaultValue={initialZone ? (initialZone.fee_minor / 100).toFixed(2) : ""} required /></label>
      <label className="admin-form-span">Areas served <span className="admin-field-hint">Separate each area with a comma or new line.</span><textarea className="field admin-textarea" name="areas" defaultValue={initialZone?.areas.join("\n") ?? ""} required maxLength={2000} placeholder="Kollupitiya, Bambalapitiya" /></label>
      <label className="admin-check-field"><input name="is_active" type="checkbox" defaultChecked={initialZone?.is_active ?? false} /> Active for customers</label>
    </div>
    <ActionFeedback state={state} />
    <div className="admin-form-actions"><AdminSubmitButton>{initialZone ? "Save zone" : "Add zone"}</AdminSubmitButton><Link className="button button--outline" href="/admin/zones">Cancel</Link></div>
  </form>;
}

export function WrappingOptionForm({ initialOption = null }: { initialOption?: WrappingOptionRow | null }) {
  const router = useRouter();
  const [photoPath, setPhotoPath] = useState(initialOption?.photo_path ?? "");
  const update = initialOption ? updateWrappingOptionAction.bind(null, initialOption.id) : null;
  const action: FormAction = update ?? createWrappingOptionAction;
  const [state, formAction] = useActionState(action, idle);
  useEffect(() => {
    if (state.status === "success") {
      if (initialOption) router.refresh();
      else router.push("/admin/wrapping");
    }
  }, [initialOption, router, state.status]);

  return <form className="admin-editor-form" action={formAction}>
    <div className="admin-form-grid">
      <label>Wrapping style name<input className="field" name="name" defaultValue={initialOption?.name ?? ""} required maxLength={100} placeholder="Classic kraft" /></label>
      <label>Option price (LKR) <span className="admin-field-hint">Optional. The separate wrapping/service charge is not calculated here.</span><input className="field" name="price_lkr" type="number" min="0" step="0.01" defaultValue={initialOption?.price_minor === null || initialOption?.price_minor === undefined ? "" : (initialOption.price_minor / 100).toFixed(2)} /></label>
      <label className="admin-check-field"><input name="is_active" type="checkbox" defaultChecked={initialOption?.is_active ?? false} /> Active for customers</label>
    </div>
    <section className="admin-photo-field"><h2>Wrapping photo</h2><input type="hidden" name="photo_path" value={photoPath} />
      <PhotoUpload kind="wrapping" value={photoPath} onUploaded={setPhotoPath} />
      {!photoPath && <p className="admin-form-message admin-form-message--error">Upload an image before saving.</p>}
    </section>
    <ActionFeedback state={state} />
    <div className="admin-form-actions"><AdminSubmitButton>{initialOption ? "Save wrapping style" : "Add wrapping style"}</AdminSubmitButton><Link className="button button--outline" href="/admin/wrapping">Cancel</Link></div>
  </form>;
}

export function ReadyMadeBouquetForm({
  flowers,
  wrapping,
}: {
  flowers: Array<Pick<FlowerRow, "id" | "name" | "unit_price_minor" | "is_available">>;
  wrapping: Array<Pick<WrappingOptionRow, "id" | "name" | "price_minor" | "is_active">>;
}) {
  const router = useRouter();
  const [photoPath, setPhotoPath] = useState("");
  const [state, formAction] = useActionState(createReadyMadeBouquetAction, idle);

  useEffect(() => {
    if (state.status === "success") router.push("/admin/bouquets");
  }, [router, state.status]);

  return <form className="admin-editor-form" action={formAction}>
    <div className="admin-form-grid">
      <label>Bouquet name<input className="field" name="name" required maxLength={100} placeholder="Blush Garden" /></label>
      <label>Wrapping style<select className="field" name="wrapping_option_id" required defaultValue=""><option value="" disabled>Choose wrapping</option>{wrapping.filter((option) => option.is_active).map((option) => <option value={option.id} key={option.id}>{option.name} · {option.price_minor === null ? "no separate price" : new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(option.price_minor / 100)}</option>)}</select></label>
      <label className="admin-form-span">Description<textarea className="field admin-textarea" name="description" required maxLength={500} placeholder="Describe this arrangement for customers." /></label>
      <label className="admin-check-field"><input name="is_active" type="checkbox" defaultChecked /> Show this bouquet to customers</label>
    </div>
    <section className="admin-photo-field"><h2>Bouquet photo</h2><input type="hidden" name="photo_path" value={photoPath} />
      <PhotoUpload kind="ready-made" value={photoPath} onUploaded={setPhotoPath} />
      {!photoPath && <p className="admin-form-message admin-form-message--error">Upload a bouquet image before saving.</p>}
    </section>
    <section className="admin-photo-field"><h2>Flowers and greenery</h2><p className="admin-field-hint">Add up to eight flower or greenery types. Leave unused rows blank. Prices are calculated from current catalogue prices.</p>
      <div className="ready-bouquet-ingredient-editor">{Array.from({ length: 8 }, (_, index) => <div className="ready-bouquet-ingredient-row" key={index}>
        <label>Flower {index + 1}<select className="field" name={`flower_${index}`} defaultValue=""><option value="">Choose a flower</option>{flowers.filter((flower) => flower.is_available).map((flower) => <option value={flower.id} key={flower.id}>{flower.name} · {new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(flower.unit_price_minor / 100)} / stem</option>)}</select></label>
        <label>Stems<input className="field" type="number" name={`quantity_${index}`} min="1" max="50" step="1" defaultValue={index === 0 ? 3 : ""} /></label>
      </div>)}</div>
    </section>
    <ActionFeedback state={state} />
    <div className="admin-form-actions"><AdminSubmitButton>Add ready-made bouquet</AdminSubmitButton><Link className="button button--outline" href="/admin/bouquets">Cancel</Link></div>
  </form>;
}
