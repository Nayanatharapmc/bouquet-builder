import { Suspense } from "react";
import { PageFrame } from "@/components/site-shell";
import { BuilderScreen } from "@/components/customer/builder-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { getCustomerChoices } from "@/lib/customer/catalogue";

export const metadata = { title: "Build your bouquet | Bouquet Builder", description: "Choose flower stems and see your live total in LKR." };

export default function BuilderPage() {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Loading today’s flowers…" />}><BuilderContent /></Suspense></PageFrame>;
}

async function BuilderContent() {
  const catalogue = await getCustomerChoices();
  return catalogue.ok ? <BuilderScreen flowers={catalogue.flowers} /> : <section className="customer-page"><div className="customer-notice" role="alert"><h1>We couldn’t load the flowers.</h1><p>Please try again in a moment.</p></div></section>;
}
