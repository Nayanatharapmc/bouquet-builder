import { after } from "next/server";
import { sendDueEmails } from "@/lib/email/outbox";
import { readPayHereConfig, verifyNotification } from "@/lib/payments/payhere";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// PayHere calls this from its own servers. It is the only thing that marks an
// order as paid; the customer returning to the site proves nothing.
export async function POST(request: Request) {
  const config = readPayHereConfig(process.env);
  if (!config) return new Response("Payments are not configured", { status: 503 });
  let form: FormData;
  try { form = await request.formData(); } catch { return new Response("Invalid request", { status: 400 }); }
  const notification = verifyNotification(config, form);
  if (!notification) return new Response("Invalid signature", { status: 400 });

  try {
    const { data, error } = await createSupabaseServiceClient().rpc("record_payhere_notification", {
      p_order_number: notification.orderNumber, p_payment_id: notification.paymentId,
      p_status_code: notification.statusCode, p_amount_minor: notification.amountMinor,
      p_currency: notification.currency, p_method: notification.method, p_status_message: notification.statusMessage,
    });
    if (error) throw error;
    if (data !== "paid" && data !== "already_recorded" && data !== "not_paid" && data !== "pending") {
      console.warn(`PayHere notification for order ${notification.orderNumber} needs attention: ${data}`);
    }
    if (data === "paid") after(sendDueEmails);
    return new Response("OK");
  } catch (error) {
    console.error("PayHere notification could not be recorded", error);
    return new Response("Temporary failure", { status: 500 });
  }
}
