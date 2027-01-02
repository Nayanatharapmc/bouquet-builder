"use server";

import { after } from "next/server";
import { queueOrderConfirmation, sendDueEmails } from "@/lib/email/outbox";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readPayHereConfig } from "@/lib/payments/payhere";
import type { Json } from "@/types/database.types";
import type { BouquetSelection } from "@/components/customer/bouquet-store";

export type CustomerQuoteLine = {
  flowerId: string; name: string; colour: string; flowerType: string;
  quantity: number; unitPriceMinor: number; lineTotalMinor: number;
};
export type CustomerQuote = {
  ok: true; lineItems: CustomerQuoteLine[]; flowersTotalMinor: number;
  wrappingPriceMinor: number; serviceChargeMinor: number; wrappingServiceChargeMinor: number;
  deliveryFeeMinor: number; grandTotalMinor: number; zoneName: string; wrappingName: string | null;
};
export type PaymentMethod = "cod" | "online" | "bank_transfer";
export type CustomerOrderState = {
  status: "idle" | "success" | "price_changed" | "error";
  message: string;
  orderNumber?: number;
  paymentMethod?: PaymentMethod;
  quote?: CustomerQuote;
  deliveryDate?: string;
  slotLabel?: string;
};
export type DeliverySlot = { id: string; label: string; startTime: string; endTime: string; remaining: number };
export type TrackedOrder = {
  orderNumber: number; status: string; paymentStatus: string; paymentMethod: string; isGift: boolean; recipientName: string | null; deliveryDate: string;
  slotLabel: string; zoneName: string; wrappingName: string | null; flowersTotalMinor: number; wrappingServiceChargeMinor: number;
  wrappingPriceMinor: number; serviceChargeMinor: number;
  deliveryFeeMinor: number; grandTotalMinor: number; createdAt: string;
  items: Array<{ name: string; colour: string | null; quantity: number; unitPriceMinor: number; lineTotalMinor: number }>;
};

function asRecord(value: Json): Record<string, Json | undefined> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, Json | undefined> : null;
}

function invalidQuote(message = "We couldn’t confirm those selections. Please review your bouquet.") {
  return { ok: false as const, message };
}

export async function getBouquetQuoteAction(items: BouquetSelection[], wrappingId: string | null, zoneId: string) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 40 || !zoneId) return invalidQuote();
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("quote_bouquet", {
      p_items: items.map(({ flowerId, quantity }) => ({ flowerId, quantity })) as unknown as Json,
      p_wrapping_id: wrappingId,
      p_zone_id: zoneId,
    });
    if (error) {
      console.error("Customer quote failed", error);
      return invalidQuote("We couldn’t load the latest prices. Please try again.");
    }
    const result = asRecord(data);
    if (!result || result.ok !== true) return invalidQuote(typeof result?.message === "string" ? result.message : undefined);
    return { ok: true as const, quote: result as unknown as CustomerQuote };
  } catch (error) {
    console.error("Customer quote failed", error);
    return invalidQuote("We couldn’t load the latest prices. Please try again.");
  }
}

export async function getDeliverySlotsAction(deliveryDate: string): Promise<{ slots: DeliverySlot[]; message: string; cutoff: string }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) return { slots: [], message: "Choose a valid delivery date.", cutoff: "" };
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_available_delivery_slots", { p_delivery_date: deliveryDate });
    if (error) {
      console.error("Delivery slot lookup failed", error);
      return { slots: [], message: "Delivery times are temporarily unavailable. Please try again.", cutoff: "" };
    }
    const result = asRecord(data);
    const slots = Array.isArray(result?.slots) ? result.slots as unknown as DeliverySlot[] : [];
    return { slots, message: typeof result?.message === "string" ? result.message : "", cutoff: typeof result?.cutoff === "string" ? result.cutoff : "" };
  } catch (error) {
    console.error("Delivery slot lookup failed", error);
    return { slots: [], message: "Delivery times are temporarily unavailable. Please try again.", cutoff: "" };
  }
}

const emptyOrderState: CustomerOrderState = { status: "idle", message: "" };

export async function placeCustomerOrderAction(_previous: CustomerOrderState, formData: FormData): Promise<CustomerOrderState> {
  const itemsText = String(formData.get("items") ?? "");
  let items: BouquetSelection[];
  try {
    const parsed = JSON.parse(itemsText) as unknown;
    if (!Array.isArray(parsed)) return { ...emptyOrderState, status: "error", message: "Your bouquet selection is invalid." };
    items = parsed as BouquetSelection[];
  } catch {
    return { ...emptyOrderState, status: "error", message: "Your bouquet selection is invalid." };
  }
  const wrappingId = String(formData.get("wrapping_id") ?? "") || null;
  const zoneId = String(formData.get("zone_id") ?? "");
  const deliveryDate = String(formData.get("delivery_date") ?? "");
  const slotId = String(formData.get("slot_id") ?? "");
  const customerName = String(formData.get("customer_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").replace(/[\s()-]/g, "");
  const email = String(formData.get("email") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const cardMessage = String(formData.get("card_message") ?? "").trim();
  const isGift = formData.get("is_gift") === "yes";
  const recipientName = String(formData.get("recipient_name") ?? "").trim();
  const recipientPhone = String(formData.get("recipient_phone") ?? "").replace(/[\s()-]/g, "");
  const chosenMethod = formData.get("payment_method");
  const paymentMethod: PaymentMethod = chosenMethod === "online" || chosenMethod === "bank_transfer" ? chosenMethod : "cod";
  const idempotencyKey = String(formData.get("idempotency_key") ?? "");
  const trackingToken = String(formData.get("tracking_token") ?? "");
  const expectedTotal = Number(formData.get("expected_total_minor"));
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (items.length < 1 || items.length > 40 || !zoneId || !uuid.test(zoneId) || (wrappingId && !uuid.test(wrappingId)) || !uuid.test(slotId) || !uuid.test(idempotencyKey) || trackingToken.length < 32 || !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) || !Number.isSafeInteger(expectedTotal) || expectedTotal < 0) {
    return { ...emptyOrderState, status: "error", message: "Your checkout needs a little more information. Please review the delivery and bouquet details." };
  }
  if (customerName.length < 2 || customerName.length > 120 || address.length < 8 || address.length > 500 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !/^\+?[0-9]{9,15}$/.test(phone) || cardMessage.length > 300) {
    return { ...emptyOrderState, status: "error", message: "Check your name, phone, email, and delivery address." };
  }
  if (isGift && (recipientName.length < 2 || recipientName.length > 120 || !/^\+?[0-9]{9,15}$/.test(recipientPhone))) {
    return { ...emptyOrderState, status: "error", message: "Add the name and phone number of the person receiving the flowers." };
  }
  if (isGift && paymentMethod === "cod") {
    return { ...emptyOrderState, status: "error", message: "Gifts are paid for before delivery, so the person receiving the flowers is never asked to pay." };
  }
  if (paymentMethod === "online" && !readPayHereConfig(process.env)) {
    return { ...emptyOrderState, status: "error", message: "Online payment isn’t available right now. Please try again later." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("place_bouquet_order", {
      p_items: items.map(({ flowerId, quantity }) => ({ flowerId, quantity })) as unknown as Json,
      p_wrapping_id: wrappingId, p_zone_id: zoneId, p_delivery_date: deliveryDate,
      p_slot_id: slotId, p_customer_name: customerName, p_phone: phone,
      p_email: email, p_address: address, p_card_message: cardMessage || null,
      p_idempotency_key: idempotencyKey, p_tracking_token: trackingToken,
      p_expected_total_minor: expectedTotal, p_payment_method: paymentMethod, p_is_gift: isGift,
      p_recipient_name: isGift ? recipientName : null, p_recipient_phone: isGift ? recipientPhone : null,
    });
    if (error) {
      console.error("Order placement failed", error);
      return { ...emptyOrderState, status: "error", message: "We couldn’t place your order just now. Your bouquet is saved here; please try again." };
    }
    const result = asRecord(data);
    if (!result || result.ok !== true) {
      const changedQuote = result?.quote === undefined ? null : asRecord(result.quote);
      if (result?.code === "PRICE_CHANGED" && changedQuote) {
        return { status: "price_changed", message: typeof result.message === "string" ? result.message : "Prices changed. Review the updated total.", quote: changedQuote as unknown as CustomerQuote };
      }
      return { ...emptyOrderState, status: "error", message: typeof result?.message === "string" ? result.message : "We couldn’t place your order. Please try again." };
    }
    await queueOrderConfirmation(trackingToken);
    after(sendDueEmails);
    const savedQuote = result.quote === undefined ? null : asRecord(result.quote);
    return { status: "success", message: "Your bouquet is on its way to being made.", orderNumber: Number(result.orderNumber), paymentMethod: result.paymentMethod as PaymentMethod, deliveryDate: String(result.deliveryDate), slotLabel: String(result.slotLabel), ...(savedQuote ? { quote: savedQuote as unknown as CustomerQuote } : {}) };
  } catch (error) {
    console.error("Order placement failed", error);
    return { ...emptyOrderState, status: "error", message: "We couldn’t place your order just now. Your bouquet is saved here; please try again." };
  }
}

export type TrackingActionState = { order: TrackedOrder | null; searched: boolean; message: string };
export async function trackOrderAction(_previous: TrackingActionState, formData: FormData): Promise<TrackingActionState> {
  const orderNumber = Number(String(formData.get("order_number") ?? "").trim());
  const phone = String(formData.get("phone") ?? "").replace(/[\s()-]/g, "");
  if (!Number.isSafeInteger(orderNumber) || orderNumber < 1 || !/^\+?[0-9]{9,15}$/.test(phone)) {
    return { order: null, searched: true, message: "Enter the order number and phone number used at checkout." };
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("track_order_by_number", { p_order_number: orderNumber, p_phone: phone });
    if (error) {
      console.error("Order tracking lookup failed", error);
      return { order: null, searched: true, message: "Tracking is temporarily unavailable. Please try again." };
    }
    const order = data && typeof data === "object" ? data as unknown as TrackedOrder : null;
    return { order, searched: true, message: order ? "" : "We couldn’t find an order with those details. Check them and try again." };
  } catch (error) {
    console.error("Order tracking lookup failed", error);
    return { order: null, searched: true, message: "Tracking is temporarily unavailable. Please try again." };
  }
}
