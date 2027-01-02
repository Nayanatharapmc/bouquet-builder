"use server";

import { buildCheckoutFields, readPayHereConfig, type PaymentRequest } from "@/lib/payments/payhere";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PaymentStart =
  | { ok: true; checkoutUrl: string; fields: Record<string, string> }
  | { ok: false; message: string };

const failed = "We couldn’t open the payment page. Please try again.";

/** Prepares the form that sends the customer to PayHere. Card details never reach this site. */
export async function startOnlinePaymentAction(trackingToken: string): Promise<PaymentStart> {
  const config = readPayHereConfig(process.env);
  if (!config || typeof trackingToken !== "string") return { ok: false, message: failed };
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_online_payment_request", { p_tracking_token: trackingToken });
    if (error) throw error;
    const result = data as ({ ok: true } & PaymentRequest) | { ok: false } | null;
    if (!result?.ok) return { ok: false, message: "This order is no longer waiting for payment." };
    return { ok: true, checkoutUrl: config.checkoutUrl, fields: buildCheckoutFields(config, result) };
  } catch (error) {
    console.error("Starting online payment failed", error);
    return { ok: false, message: failed };
  }
}

/** Null means the status could not be read, not that the order is unpaid. */
export async function getPaymentStatusAction(trackingToken: string): Promise<string | null> {
  if (typeof trackingToken !== "string") return null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("track_order_by_token", { p_tracking_token: trackingToken });
    if (error) throw error;
    return (data as { paymentStatus?: string } | null)?.paymentStatus ?? null;
  } catch (error) {
    console.error("Payment status lookup failed", error);
    return null;
  }
}
