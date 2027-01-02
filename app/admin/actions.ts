"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin/auth";

export type AdminActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

const INVALID: AdminActionState = { status: "error", message: "Check the details and try again." };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function requiredText(formData: FormData, key: string, max: number): string | null {
  const value = text(formData, key);
  return value.length > 0 && value.length <= max ? value : null;
}

function parseLkrMinor(value: string): number | null {
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) return null;
  const [rupees, cents = ""] = value.split(".");
  const minor = Number(rupees) * 100 + Number(cents.padEnd(2, "0") || "0");
  return Number.isSafeInteger(minor) ? minor : null;
}

function parseOptionalLkrMinor(value: string): number | null | undefined {
  return value === "" ? null : parseLkrMinor(value) ?? undefined;
}

function parsePositiveInteger(value: string, allowBlank = false): number | null {
  if (allowBlank && value === "") return null;
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function validPhotoPath(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("..") && !value.includes("\\")) return true;
  if (/^https:\/\/[a-z0-9.-]+(?::\d+)?\//i.test(value)) return true;
  return /^[a-z0-9/_-]+\.(?:jpe?g|png|webp)$/i.test(value);
}

function databaseFailure(operation: string, error: unknown): AdminActionState {
  console.error(`Admin ${operation} failed`, error);
  return { status: "error", message: "We couldn’t save that change. Please check the values and try again." };
}

function refreshCatalogue() {
  revalidatePath("/admin");
  revalidatePath("/admin/flowers");
  revalidatePath("/admin/zones");
  revalidatePath("/admin/wrapping");
  revalidatePath("/admin/bouquets");
  revalidatePath("/admin/time-slots");
  revalidatePath("/bouquets");
  revalidatePath("/flowers");
  revalidatePath("/");
}

export async function createFlowerAction(_previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const name = requiredText(formData, "name", 100);
  const flowerType = requiredText(formData, "flower_type", 60);
  const colour = requiredText(formData, "colour", 60);
  const photoPath = text(formData, "photo_path");
  const priceMinor = parseLkrMinor(text(formData, "price_lkr"));
  const maxStemsText = text(formData, "max_stems_per_day");
  const maxStems = parsePositiveInteger(maxStemsText, true);

  if (!name || !flowerType || !colour || !validPhotoPath(photoPath) || !priceMinor || (maxStemsText && !maxStems)) return INVALID;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("flowers").insert({
    name,
    flower_type: flowerType,
    colour,
    photo_path: photoPath,
    preview_image_path: null,
    preview_scale: null,
    unit_price_minor: priceMinor,
    max_stems_per_day: maxStems,
    is_available: formData.get("is_available") === "on",
  });
  if (error) return databaseFailure("flower create", error);
  refreshCatalogue();
  return { status: "success", message: "Flower added to the catalogue." };
}

export async function updateFlowerAction(id: string, _previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  if (!UUID_PATTERN.test(id)) return INVALID;

  const name = requiredText(formData, "name", 100);
  const flowerType = requiredText(formData, "flower_type", 60);
  const colour = requiredText(formData, "colour", 60);
  const photoPath = text(formData, "photo_path");
  const priceMinor = parseLkrMinor(text(formData, "price_lkr"));
  const maxStemsText = text(formData, "max_stems_per_day");
  const maxStems = parsePositiveInteger(maxStemsText, true);
  const version = parsePositiveInteger(text(formData, "version"));

  if (!name || !flowerType || !colour || !validPhotoPath(photoPath) || !priceMinor || !version || (maxStemsText && !maxStems)) return INVALID;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("flowers").update({
    name,
    flower_type: flowerType,
    colour,
    photo_path: photoPath,
    unit_price_minor: priceMinor,
    max_stems_per_day: maxStems,
    is_available: formData.get("is_available") === "on",
    version: version + 1,
  }).eq("id", id).eq("version", version).select("id").maybeSingle();

  if (error) return databaseFailure("flower update", error);
  if (!data) return { status: "error", message: "This flower changed in another session. Reload it before saving." };
  refreshCatalogue();
  return { status: "success", message: "Flower details saved." };
}

export async function toggleCatalogueStatusAction(
  kind: "flower" | "zone" | "wrapping" | "ready-bouquet" | "slot",
  id: string,
  targetActive: boolean,
  version: number | null,
  _previous: AdminActionState,
  _formData: FormData,
): Promise<AdminActionState> {
  void _previous;
  void _formData;
  await requireAdmin();
  if (!UUID_PATTERN.test(id)) return INVALID;
  const supabase = await createSupabaseServerClient();
  let result;

  if (kind === "flower") {
    if (!version || version < 1) return INVALID;
    result = await supabase.from("flowers").update({ is_available: targetActive, version: version + 1 })
      .eq("id", id).eq("version", version).select("id").maybeSingle();
  } else if (kind === "zone") {
    result = await supabase.from("delivery_zones").update({ is_active: targetActive })
      .eq("id", id).eq("is_active", !targetActive).select("id").maybeSingle();
  } else if (kind === "wrapping") {
    result = await supabase.from("wrapping_options").update({ is_active: targetActive })
      .eq("id", id).eq("is_active", !targetActive).select("id").maybeSingle();
  } else if (kind === "slot") {
    result = await supabase.from("time_slots").update({ is_active: targetActive })
      .eq("id", id).eq("is_active", !targetActive).select("id").maybeSingle();
  } else {
    result = await supabase.from("ready_made_bouquets").update({ is_active: targetActive })
      .eq("id", id).eq("is_active", !targetActive).select("id").maybeSingle();
  }

  if (result.error) return databaseFailure("availability update", result.error);
  if (!result.data) return { status: "error", message: "This item changed in another session. Reload and try again." };
  refreshCatalogue();
  return { status: "success", message: "Availability updated." };
}

export async function deleteCatalogueItemAction(
  kind: "flower" | "zone" | "wrapping" | "ready-bouquet" | "slot",
  id: string,
  _previous: AdminActionState,
  _formData: FormData,
): Promise<AdminActionState> {
  void _previous;
  void _formData;
  await requireAdmin();
  if (!UUID_PATTERN.test(id)) return INVALID;
  const supabase = await createSupabaseServerClient();
  const table = kind === "flower" ? "flowers" : kind === "zone" ? "delivery_zones" : kind === "wrapping" ? "wrapping_options" : kind === "slot" ? "time_slots" : "ready_made_bouquets";
  const { data, error } = await supabase.from(table).delete().eq("id", id).select("id").maybeSingle();

  if (error) {
    if (error.code === "23503") return { status: "error", message: "This item is used by fulfilment records. Mark it unavailable instead." };
    return databaseFailure(`${kind} delete`, error);
  }
  if (!data) return { status: "error", message: "That item no longer exists. Reload the table." };
  refreshCatalogue();
  return { status: "success", message: "Item deleted." };
}

export async function createDeliveryZoneAction(_previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const name = requiredText(formData, "name", 100);
  const fee = parseLkrMinor(text(formData, "fee_lkr"));
  const areasRaw = text(formData, "areas");
  const areas = [...new Set(areasRaw.split(/[\n,]/).map((area) => area.trim()).filter(Boolean))];
  if (!name || fee === null || areas.length === 0 || areas.some((area) => area.length > 100)) return INVALID;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("delivery_zones").insert({ name, areas, fee_minor: fee, is_active: formData.get("is_active") === "on" });
  if (error) return databaseFailure("delivery zone create", error);
  refreshCatalogue();
  return { status: "success", message: "Delivery zone added." };
}

export async function updateDeliveryZoneAction(id: string, _previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  if (!UUID_PATTERN.test(id)) return INVALID;
  const name = requiredText(formData, "name", 100);
  const fee = parseLkrMinor(text(formData, "fee_lkr"));
  const areasRaw = text(formData, "areas");
  const areas = [...new Set(areasRaw.split(/[\n,]/).map((area) => area.trim()).filter(Boolean))];
  if (!name || fee === null || areas.length === 0 || areas.some((area) => area.length > 100)) return INVALID;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("delivery_zones").update({ name, areas, fee_minor: fee, is_active: formData.get("is_active") === "on" })
    .eq("id", id).select("id").maybeSingle();
  if (error) return databaseFailure("delivery zone update", error);
  if (!data) return { status: "error", message: "That delivery zone no longer exists." };
  refreshCatalogue();
  return { status: "success", message: "Delivery zone saved." };
}

export async function createWrappingOptionAction(_previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const name = requiredText(formData, "name", 100);
  const photoPath = text(formData, "photo_path");
  const priceText = text(formData, "price_lkr");
  const priceMinor = parseOptionalLkrMinor(priceText);
  if (!name || !validPhotoPath(photoPath) || priceMinor === undefined) return INVALID;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("wrapping_options").insert({
    name,
    photo_path: photoPath,
    price_minor: priceMinor,
    is_active: formData.get("is_active") === "on",
  });
  if (error) return databaseFailure("wrapping option create", error);
  refreshCatalogue();
  return { status: "success", message: "Wrapping option added." };
}

export async function createReadyMadeBouquetAction(_previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const name = requiredText(formData, "name", 100);
  const description = requiredText(formData, "description", 500);
  const photoPath = text(formData, "photo_path");
  const wrappingId = text(formData, "wrapping_option_id");
  if (!name || !description || !validPhotoPath(photoPath) || !UUID_PATTERN.test(wrappingId)) return INVALID;

  const items: Array<{ flower_id: string; quantity: number }> = [];
  for (let index = 0; index < 8; index += 1) {
    const flowerId = text(formData, `flower_${index}`);
    const quantityText = text(formData, `quantity_${index}`);
    if (!flowerId && !quantityText) continue;
    const quantity = parsePositiveInteger(quantityText);
    if (!UUID_PATTERN.test(flowerId) || !quantity || quantity > 50) return INVALID;
    items.push({ flower_id: flowerId, quantity });
  }
  if (items.length === 0 || new Set(items.map((item) => item.flower_id)).size !== items.length) return INVALID;

  const supabase = await createSupabaseServerClient();
  const [flowers, wrapping] = await Promise.all([
    supabase.from("flowers").select("id").in("id", items.map((item) => item.flower_id)).eq("is_available", true),
    supabase.from("wrapping_options").select("id").eq("id", wrappingId).eq("is_active", true).maybeSingle(),
  ]);
  if (flowers.error || wrapping.error) return databaseFailure("ready-made bouquet validation", flowers.error ?? wrapping.error);
  if (flowers.data?.length !== items.length || !wrapping.data) return INVALID;

  const bouquet = await supabase.from("ready_made_bouquets").insert({
    name,
    description,
    photo_path: photoPath,
    wrapping_option_id: wrappingId,
    is_active: false,
  }).select("id").single();
  if (bouquet.error || !bouquet.data) return databaseFailure("ready-made bouquet create", bouquet.error);

  const { error } = await supabase.from("ready_made_bouquet_items").insert(items.map((item) => ({ ...item, bouquet_id: bouquet.data.id })));
  if (error) {
    await supabase.from("ready_made_bouquets").delete().eq("id", bouquet.data.id);
    return databaseFailure("ready-made bouquet ingredients create", error);
  }
  if (formData.get("is_active") === "on") {
    const activated = await supabase.from("ready_made_bouquets").update({ is_active: true }).eq("id", bouquet.data.id).select("id").maybeSingle();
    if (activated.error || !activated.data) {
      await supabase.from("ready_made_bouquets").delete().eq("id", bouquet.data.id);
      return databaseFailure("ready-made bouquet publish", activated.error);
    }
  }
  refreshCatalogue();
  return { status: "success", message: "Ready-made bouquet added." };
}

export async function updateWrappingOptionAction(id: string, _previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  if (!UUID_PATTERN.test(id)) return INVALID;
  const name = requiredText(formData, "name", 100);
  const photoPath = text(formData, "photo_path");
  const priceMinor = parseOptionalLkrMinor(text(formData, "price_lkr"));
  if (!name || !validPhotoPath(photoPath) || priceMinor === undefined) return INVALID;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("wrapping_options").update({
    name,
    photo_path: photoPath,
    price_minor: priceMinor,
    is_active: formData.get("is_active") === "on",
  }).eq("id", id).select("id").maybeSingle();
  if (error) return databaseFailure("wrapping option update", error);
  if (!data) return { status: "error", message: "That wrapping option no longer exists." };
  refreshCatalogue();
  return { status: "success", message: "Wrapping option saved." };
}
