import "server-only";

import { requireAdmin } from "@/lib/admin/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getAdminSettings() {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("settings").select("*").maybeSingle();
  if (error) {
    console.error("Admin settings query failed", error);
    throw new Error("Settings could not be loaded. Please try again.");
  }
  return data;
}

export async function getAdminTimeSlots() {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("time_slots").select("*").order("start_time");
  if (error) {
    console.error("Admin time slots query failed", error);
    throw new Error("Time slots could not be loaded. Please try again.");
  }
  return data;
}

export async function getAdminTimeSlot(id: string) {
  return (await getAdminTimeSlots()).find((slot) => slot.id === id) ?? null;
}
