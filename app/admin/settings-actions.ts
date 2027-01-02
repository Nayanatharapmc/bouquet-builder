"use server";

import { revalidatePath } from "next/cache";
import type { AdminActionState } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { timeSlotLabel } from "@/lib/orders/time-slots";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function failure(operation: string, error: unknown): AdminActionState {
  console.error(`Admin ${operation} failed`, error);
  return { status: "error", message: "We couldn’t save that change. Please try again." };
}

export async function saveSettingsAction(_previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const limit = text(formData, "daily_order_limit");
  const cutoff = text(formData, "day_before_cutoff");
  const mode = text(formData, "service_charge_mode");
  const value = text(formData, "service_charge_value");

  if (!/^\d{1,4}$/.test(limit) || Number(limit) < 1 || Number(limit) > 1000) return { status: "error", message: "Enter a daily order limit from 1 to 1000." };
  if (!TIME_PATTERN.test(cutoff)) return { status: "error", message: "Choose a cut-off time." };
  if (mode !== "fixed" && mode !== "percentage") return { status: "error", message: "Choose how the service charge works." };
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(value) || Number(value) > (mode === "percentage" ? 100 : 100000)) {
    return { status: "error", message: mode === "percentage" ? "Enter a percentage from 0 to 100." : "Enter a service charge from LKR 0 to 100,000." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_save_settings", {
    p_daily_order_limit: Number(limit), p_day_before_cutoff: cutoff, p_service_charge_mode: mode,
    p_service_charge_value: Number(value), p_expected_updated_at: text(formData, "updated_at") || null,
  });
  if (error) return failure("settings update", error);
  const result = data as { ok?: boolean; message?: string } | null;
  if (!result?.ok) return { status: "error", message: result?.message ?? "We couldn’t save that change. Please try again." };
  revalidatePath("/admin/settings");
  return { status: "success", message: "Settings saved. New orders use them straight away." };
}

export async function saveBankAccountAction(_previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const account = {
    singleton: true, is_enabled: formData.get("is_enabled") === "on", bank_name: text(formData, "bank_name"), branch: text(formData, "branch"),
    account_name: text(formData, "account_name"), account_number: text(formData, "account_number").replace(/[\s-]/g, ""),
  };
  if (!/^\d{5,20}$/.test(account.account_number)) return { status: "error", message: "Enter the account number using 5 to 20 digits." };
  if ([account.bank_name, account.branch].some((value) => value.length < 2 || value.length > 80) || account.account_name.length < 2 || account.account_name.length > 120) {
    return { status: "error", message: "Enter the account name, bank and branch." };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("bank_account").upsert(account).select("singleton").maybeSingle();
  if (error || !data) return failure("bank account save", error);
  revalidatePath("/admin/settings");
  return { status: "success", message: account.is_enabled ? "Saved. Customers can now pay by bank transfer." : "Saved. Bank transfer is switched off for customers." };
}

export async function saveTimeSlotAction(id: string | null, _previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const name = text(formData, "name");
  const start = text(formData, "start_time");
  const end = text(formData, "end_time");
  if (id !== null && !UUID_PATTERN.test(id)) return { status: "error", message: "Check the details and try again." };
  if (!name || name.length > 60 || name.includes("·")) return { status: "error", message: "Enter a name of up to 60 characters, without the “·” symbol." };
  if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end) || end <= start) return { status: "error", message: "The end time must be later than the start time." };

  const slot = { label: timeSlotLabel(name, start, end), start_time: start, end_time: end, is_active: formData.get("is_active") === "on" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = id === null
    ? await supabase.from("time_slots").insert(slot).select("id").maybeSingle()
    : await supabase.from("time_slots").update(slot).eq("id", id).select("id").maybeSingle();
  if (error) return failure("time slot save", error);
  if (!data) return { status: "error", message: "That time slot no longer exists." };
  revalidatePath("/admin/time-slots");
  return { status: "success", message: "Time slot saved." };
}
