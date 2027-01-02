import "server-only";

import { requireAdmin } from "@/lib/admin/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getBankAccount() {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("bank_account").select("*").maybeSingle();
  if (error) {
    console.error("Bank account query failed", error);
    throw new Error("The bank account could not be loaded. Please try again.");
  }
  return data;
}
