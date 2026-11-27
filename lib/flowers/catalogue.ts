import "server-only";

import { connection } from "next/server";
import type { FlowerRow } from "@/types/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CatalogueResult<T> =
  | { data: T; error: null }
  | { data: null; error: string };

export type CatalogueFlower = Pick<FlowerRow,
  "id" | "name" | "flower_type" | "colour" | "photo_path" |
  "preview_image_path" | "preview_scale" | "unit_price_minor" | "is_available"
>;

const FLOWER_COLUMNS = "id, name, flower_type, colour, photo_path, preview_image_path, preview_scale, unit_price_minor, is_available" as const;
const FLOWER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function failure<T>(operation: string, cause: unknown): CatalogueResult<T> {
  console.error(`Supabase catalogue ${operation} failed`, cause);
  return { data: null, error: "The flower catalogue is temporarily unavailable. Please try again shortly." };
}

export async function getAvailableFlowers(): Promise<CatalogueResult<CatalogueFlower[]>> {
  await connection();
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("flowers")
      .select(FLOWER_COLUMNS)
      .eq("is_available", true)
      .order("name", { ascending: true });

    if (error) return failure("list", error);
    return { data, error: null };
  } catch (cause) {
    return failure("list", cause);
  }
}

export async function getAvailableFlower(flowerId: string): Promise<CatalogueResult<CatalogueFlower | null>> {
  if (!FLOWER_ID_PATTERN.test(flowerId)) return { data: null, error: "Invalid flower ID." };

  await connection();
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("flowers")
      .select(FLOWER_COLUMNS)
      .eq("id", flowerId)
      .eq("is_available", true)
      .maybeSingle();

    if (error) return failure("flower lookup", error);
    return { data, error: null };
  } catch (cause) {
    return failure("flower lookup", cause);
  }
}

export async function getFlowerPrice(
  flowerId: string,
): Promise<CatalogueResult<{ amountMinor: number; currency: "LKR" } | null>> {
  if (!FLOWER_ID_PATTERN.test(flowerId)) return { data: null, error: "Invalid flower ID." };

  await connection();
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("flowers")
      .select("unit_price_minor")
      .eq("id", flowerId)
      .eq("is_available", true)
      .maybeSingle();

    if (error) return failure("price lookup", error);
    return {
      data: data ? { amountMinor: data.unit_price_minor, currency: "LKR" } : null,
      error: null,
    };
  } catch (cause) {
    return failure("price lookup", cause);
  }
}

export async function getFlowerAvailability(flowerId: string): Promise<CatalogueResult<boolean>> {
  if (!FLOWER_ID_PATTERN.test(flowerId)) return { data: null, error: "Invalid flower ID." };

  await connection();
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("flowers")
      .select("id")
      .eq("id", flowerId)
      .eq("is_available", true)
      .maybeSingle();

    if (error) return failure("availability lookup", error);
    // RLS intentionally hides unavailable rows; a missing visible row is unavailable.
    return { data: data !== null, error: null };
  } catch (cause) {
    return failure("availability lookup", cause);
  }
}
