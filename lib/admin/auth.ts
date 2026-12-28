import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminIdentity = {
  userId: string;
  email: string;
};

export async function requireAdmin(): Promise<AdminIdentity> {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  const email = claimsData?.claims?.email;

  if (claimsError || typeof userId !== "string" || typeof email !== "string") {
    redirect("/admin/login");
  }

  const { data: admin, error } = await supabase
    .from("admins")
    .select("user_id, email, role, is_active")
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.error("Admin membership lookup failed", error);
    throw new Error("Admin access could not be verified. Please try again.");
  }

  if (!admin || admin.role !== "founder_admin" || admin.email.toLowerCase() !== email.toLowerCase()) {
    redirect("/admin/access-denied");
  }

  return { userId, email: admin.email };
}
