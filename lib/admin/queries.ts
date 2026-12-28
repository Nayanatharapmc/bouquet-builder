import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { DeliveryZoneRow, FlowerRow, WrappingOptionRow } from "@/types/database.types";

export async function getAdminCatalogue() {
  const db = await createSupabaseServerClient();
  const [flowers, zones, wrapping] = await Promise.all([
    db.from("flowers").select("*").order("name"),
    db.from("delivery_zones").select("*").order("name"),
    db.from("wrapping_options").select("*").order("name"),
  ]);
  const error = flowers.error ?? zones.error ?? wrapping.error;
  if (error) {
    console.error("Admin catalogue query failed", error);
    throw new Error("The catalogue could not be loaded. Please try again.");
  }
  return {
    flowers: flowers.data as FlowerRow[],
    zones: zones.data as DeliveryZoneRow[],
    wrapping: wrapping.data as WrappingOptionRow[],
  };
}

export async function getAdminRecord(kind: "flower" | "zone" | "wrapping", id: string) {
  const db = await createSupabaseServerClient();
  const table = kind === "flower" ? "flowers" : kind === "zone" ? "delivery_zones" : "wrapping_options";
  const { data, error } = await db.from(table).select("*").eq("id", id).maybeSingle();
  if (error) {
    console.error(`Admin ${kind} query failed`, error);
    throw new Error("The requested item could not be loaded.");
  }
  return data;
}
