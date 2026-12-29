import "server-only";

import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FlowerRow, ReadyMadeBouquetItemRow, ReadyMadeBouquetRow, WrappingOptionRow } from "@/types/database.types";

export async function getCustomerReadyMadeBouquets() {
  await connection();
  const db = await createSupabaseServerClient();
  const bouquetsResult = await db.from("ready_made_bouquets").select("*").eq("is_active", true).order("name");
  if (bouquetsResult.error) {
    console.error("Ready-made bouquet query failed", bouquetsResult.error);
    return { ok: false as const, bouquets: [] };
  }
  const bouquets = bouquetsResult.data as ReadyMadeBouquetRow[];
  if (!bouquets.length) return { ok: true as const, bouquets: [] };

  const [itemsResult, flowersResult, wrappingResult] = await Promise.all([
    db.from("ready_made_bouquet_items").select("*").in("bouquet_id", bouquets.map((bouquet) => bouquet.id)),
    db.from("flowers").select("id,name,unit_price_minor,is_available").eq("is_available", true),
    db.from("wrapping_options").select("*").eq("is_active", true),
  ]);
  const error = itemsResult.error ?? flowersResult.error ?? wrappingResult.error;
  if (error) {
    console.error("Ready-made bouquet detail query failed", error);
    return { ok: false as const, bouquets: [] };
  }

  const recipeItems = itemsResult.data as ReadyMadeBouquetItemRow[];
  const flowers = flowersResult.data as Pick<FlowerRow, "id" | "name" | "unit_price_minor" | "is_available">[];
  const wrapping = wrappingResult.data as WrappingOptionRow[];

  return {
    ok: true as const,
    bouquets: bouquets.map((bouquet) => {
      const recipe = recipeItems.filter((item) => item.bouquet_id === bouquet.id);
      const items = recipe.flatMap((item) => {
        const flower = flowers.find((row) => row.id === item.flower_id);
        return flower ? [{ flowerId: flower.id, name: flower.name, quantity: item.quantity, unitPriceMinor: flower.unit_price_minor }] : [];
      });
      const wrap = wrapping.find((option) => option.id === bouquet.wrapping_option_id);
      const available = recipe.length > 0 && items.length === recipe.length && Boolean(wrap);
      const priceMinor = items.reduce((total, item) => total + item.unitPriceMinor * item.quantity, 0) + (wrap?.price_minor ?? 0);
      return {
        id: bouquet.id,
        name: bouquet.name,
        description: bouquet.description,
        photoPath: bouquet.photo_path,
        wrappingId: bouquet.wrapping_option_id,
        wrappingName: wrap?.name ?? "Wrapping currently unavailable",
        items,
        priceMinor,
        available,
      };
    }),
  };
}
