import "server-only";

import { readEmailConfig, sendOrderConfirmation, type OrderEmail } from "@/lib/email/order-confirmation";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

/** Never throws: the order is already saved, whatever happens to its email. */
export async function queueOrderConfirmation(trackingToken: string): Promise<void> {
  if (!readEmailConfig(process.env)) return;
  try {
    const { error } = await createSupabaseServiceClient().rpc("queue_order_confirmation", { p_tracking_token: trackingToken });
    if (error) throw error;
  } catch (error) {
    console.error("Order confirmation could not be queued", error);
  }
}

/** Sends new emails and retries failed ones. Run it after the response with after(). */
export async function sendDueEmails(): Promise<void> {
  const config = readEmailConfig(process.env);
  if (!config) return;
  try {
    const db = createSupabaseServiceClient();
    const { data, error } = await db.rpc("claim_order_emails", { p_limit: 5 });
    if (error) throw error;
    for (const order of data as unknown as OrderEmail[]) {
      const failure = await sendOrderConfirmation(config, order);
      if (failure) console.error(`Confirmation email for order ${order.orderNumber} failed: ${failure}`);
      const { error: finishError } = await db.rpc("finish_order_email", { p_id: order.id, p_error: failure });
      if (finishError) console.error("Email result could not be saved", finishError);
    }
  } catch (error) {
    console.error("Sending order emails failed", error);
  }
}
