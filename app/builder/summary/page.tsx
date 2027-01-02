import { Suspense } from "react";
import { PageFrame } from "@/components/site-shell";
import { OrderSummaryScreen } from "@/components/customer/order-summary-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { getCustomerChoices } from "@/lib/customer/catalogue";
import { readPayHereConfig } from "@/lib/payments/payhere";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Review your order | CRELORA" };

export default function SummaryPage() {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Preparing your order summary…" />}><SummaryContent /></Suspense></PageFrame>;
}

async function SummaryContent() {
  const catalogue = await getCustomerChoices();
  const supabase = await createSupabaseServerClient();
  const { data: bankTransferAvailable, error } = await supabase.rpc("bank_transfer_available");
  if (error) console.error("Bank transfer availability lookup failed", error);
  return catalogue.ok ? <OrderSummaryScreen zones={catalogue.zones} wrapping={catalogue.wrapping} onlinePaymentAvailable={readPayHereConfig(process.env) !== null} bankTransferAvailable={bankTransferAvailable === true} /> : <section className="customer-page"><div className="customer-notice" role="alert"><h1>We couldn’t load your order details.</h1><p>Please refresh and try again.</p></div></section>;
}
