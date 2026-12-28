import { Suspense } from "react";
import { PageFrame } from "@/components/site-shell";
import { WrappingScreen } from "@/components/customer/wrapping-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { getCustomerChoices } from "@/lib/customer/catalogue";

export const metadata = { title: "Wrapping & card | Bouquet Builder" };

export default function WrappingPage() {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Loading wrapping choices…" />}><WrappingContent /></Suspense></PageFrame>;
}

async function WrappingContent() {
  const catalogue = await getCustomerChoices();
  return catalogue.ok ? <WrappingScreen options={catalogue.wrapping} /> : <section className="customer-page"><div className="customer-notice" role="alert"><h1>Wrapping choices are unavailable.</h1><p>Please try again in a moment.</p></div></section>;
}
