import "server-only";

import { requireAdmin } from "@/lib/admin/auth";
import { OPEN_ORDER_STATUSES, type OrderStatus } from "@/lib/orders/status";
import { RECEIPT_BUCKET } from "@/lib/payments/receipts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const ORDERS_PAGE_SIZE = 50;
export type OrderStatusFilter = OrderStatus | "open" | "all" | "receipts";

const LIST_COLUMNS = "id, order_number, customer_name, phone, zone_name_snapshot, delivery_date, slot_label_snapshot, grand_total_minor, order_status, payment_status, is_gift, recipient_name" as const;
const DETAIL_COLUMNS = "id, order_number, customer_name, phone, email, address, zone_name_snapshot, delivery_date, slot_label_snapshot, card_message, order_note, wrapping_name_snapshot, wrapping_price_minor, service_charge_minor, flowers_total_minor, delivery_fee_minor, grand_total_minor, payment_method, payment_status, order_status, is_gift, recipient_name, recipient_phone, receipt_path, receipt_uploaded_at, payment_note, created_at" as const;

export async function getAdminOrders({ status, date, page }: { status: OrderStatusFilter; date: string | null; page: number }) {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  let query = db.from("orders").select(LIST_COLUMNS);
  if (status === "open") query = query.in("order_status", OPEN_ORDER_STATUSES);
  else if (status === "receipts") query = query.eq("payment_status", "under_review");
  else if (status !== "all") query = query.eq("order_status", status);
  if (date) query = query.eq("delivery_date", date);
  const from = (page - 1) * ORDERS_PAGE_SIZE;
  // Open orders show the most urgent first. One extra row reveals a next page.
  const { data, error } = await query
    .order("delivery_date", { ascending: status === "open" || status === "receipts" })
    .order("order_number", { ascending: status === "open" || status === "receipts" })
    .range(from, from + ORDERS_PAGE_SIZE);
  if (error) {
    console.error("Admin orders query failed", error);
    throw new Error("Orders could not be loaded. Please try again.");
  }
  return { orders: data.slice(0, ORDERS_PAGE_SIZE), hasMore: data.length > ORDERS_PAGE_SIZE };
}

export async function countReceiptsToCheck() {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  const { count, error } = await db.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "under_review");
  if (error) console.error("Receipt count failed", error);
  return count ?? 0;
}

/** A link that opens one private receipt for the next 10 minutes. */
export async function getReceiptUrl(path: string) {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  const { data, error } = await db.storage.from(RECEIPT_BUCKET).createSignedUrl(path, 600);
  if (error) console.error("Receipt could not be opened", error);
  return data?.signedUrl ?? null;
}

export async function getAdminOrder(id: string) {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  const [order, items, email] = await Promise.all([
    db.from("orders").select(DETAIL_COLUMNS).eq("id", id).maybeSingle(),
    db.from("order_items").select("id, flower_name_snapshot, flower_colour_snapshot, quantity, unit_price_minor, line_total_minor").eq("order_id", id).order("flower_name_snapshot"),
    db.from("email_outbox").select("status").eq("order_id", id).maybeSingle(),
  ]);
  const error = order.error ?? items.error ?? email.error;
  if (error) {
    console.error("Admin order query failed", error);
    throw new Error("The order could not be loaded. Please try again.");
  }
  return order.data ? { ...order.data, items: items.data ?? [], emailStatus: email.data?.status ?? null } : null;
}

export async function getShoppingList(date: string) {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc("admin_shopping_list", { p_delivery_date: date });
  if (error) {
    console.error("Shopping list query failed", error);
    throw new Error("The shopping list could not be loaded. Please try again.");
  }
  return data;
}
