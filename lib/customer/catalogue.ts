import "server-only";

import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { DeliveryZoneRow, FlowerRow, WrappingOptionRow } from "@/types/database.types";

export type CustomerFlower = Pick<FlowerRow, "id" | "name" | "flower_type" | "colour" | "photo_path" | "preview_image_path" | "preview_scale" | "unit_price_minor" | "is_available">;

export async function getCustomerChoices() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const [flowers, zones, wrapping] = await Promise.all([
    supabase.from("flowers").select("id,name,flower_type,colour,photo_path,preview_image_path,preview_scale,unit_price_minor,is_available")
      .eq("is_available", true).order("name"),
    supabase.from("delivery_zones").select("id,name,areas,fee_minor,is_active").eq("is_active", true).order("name"),
    supabase.from("wrapping_options").select("id,name,photo_path,preview_image_path,price_minor,is_active").eq("is_active", true).order("name"),
  ]);
  if (flowers.error || zones.error || wrapping.error) {
    console.error("Customer catalogue query failed", flowers.error ?? zones.error ?? wrapping.error);
    return { ok: false as const, flowers: [] as CustomerFlower[], zones: [] as DeliveryZoneRow[], wrapping: [] as WrappingOptionRow[] };
  }
  return { ok: true as const, flowers: flowers.data as unknown as CustomerFlower[], zones: zones.data as unknown as DeliveryZoneRow[], wrapping: wrapping.data as unknown as WrappingOptionRow[] };
}
