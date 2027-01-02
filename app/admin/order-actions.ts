"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { AdminActionState } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { sendDueEmails } from "@/lib/email/outbox";
import { isOrderStatus, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/orders/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function reviewBankTransferAction(id: string, receiptPath: string, approve: boolean, _previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  void _previous;
  await requireAdmin();
  if (!UUID_PATTERN.test(id) || typeof receiptPath !== "string" || typeof approve !== "boolean") return { status: "error", message: "Check the order and try again." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_review_bank_transfer", {
    p_order_id: id, p_receipt_path: receiptPath, p_approve: approve, p_note: approve ? null : String(formData.get("note") ?? "").trim(),
  });
  if (error) {
    console.error("Bank transfer review failed", error);
    return { status: "error", message: "We couldn’t update this order. Please try again." };
  }
  const result = data as { ok?: boolean; message?: string } | null;
  if (!result?.ok) return { status: "error", message: result?.message ?? "We couldn’t update this order. Please try again." };
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/shopping-list");
  if (approve) after(sendDueEmails);
  return { status: "success", message: approve ? "Payment confirmed." : "The customer’s payment page now asks for another receipt." };
}

export async function markOrderRefundedAction(id: string, orderNumber: number, _previous: AdminActionState, _formData: FormData): Promise<AdminActionState> {
  void _previous;
  void _formData;
  await requireAdmin();
  if (!UUID_PATTERN.test(id) || !Number.isSafeInteger(orderNumber)) return { status: "error", message: "Check the order and try again." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_mark_order_refunded", { p_order_number: orderNumber });
  if (error || !data) {
    if (error) console.error("Refund update failed", error);
    return { status: "error", message: "We couldn’t update this order. Reload it and try again." };
  }
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  return { status: "success", message: "Refund recorded." };
}

export async function setOrderStatusAction(
  id: string,
  expected: OrderStatus,
  target: OrderStatus,
  _previous: AdminActionState,
  _formData: FormData,
): Promise<AdminActionState> {
  void _previous;
  void _formData;
  await requireAdmin();
  if (!UUID_PATTERN.test(id) || !isOrderStatus(expected) || !isOrderStatus(target)) {
    return { status: "error", message: "Check the order and try again." };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_set_order_status", {
    p_order_id: id, p_expected_status: expected, p_new_status: target,
  });
  if (error) {
    console.error("Order status update failed", error);
    return { status: "error", message: "We couldn’t update this order. Please try again." };
  }
  const result = data as { ok?: boolean; message?: string } | null;
  if (!result?.ok) return { status: "error", message: result?.message ?? "We couldn’t update this order. Please try again." };
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/shopping-list");
  return { status: "success", message: `Order marked as ${ORDER_STATUS_LABELS[target].toLowerCase()}.` };
}
