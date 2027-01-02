import { Suspense } from "react";
import { PageFrame } from "@/components/site-shell";
import { OrderSummaryScreen } from "@/components/customer/order-summary-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { getCustomerChoices } from "@/lib/customer/catalogue";
import { readPayHereConfig } from "@/lib/payments/payhere";

export const metadata = { title: "Review your order | CRELORA" };

export default function SummaryPage() {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Preparing your order summary…" />}><SummaryContent /></Suspense></PageFrame>;
}

async function SummaryContent() {
  const catalogue = await getCustomerChoices();
  return catalogue.ok ? <OrderSummaryScreen zones={catalogue.zones} wrapping={catalogue.wrapping} onlinePaymentAvailable={readPayHereConfig(process.env) !== null} /> : <section className="customer-page"><div className="customer-notice" role="alert"><h1>We couldn’t load your order details.</h1><p>Please refresh and try again.</p></div></section>;
}
