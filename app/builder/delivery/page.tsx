import { Suspense } from "react";
import { PageFrame } from "@/components/site-shell";
import { DeliveryScreen } from "@/components/customer/delivery-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { getCustomerChoices } from "@/lib/customer/catalogue";

export const metadata = { title: "Delivery details | Bouquet Builder" };

export default function DeliveryPage() {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Loading delivery options…" />}><DeliveryContent /></Suspense></PageFrame>;
}

async function DeliveryContent() {
  const catalogue = await getCustomerChoices();
  return catalogue.ok ? <DeliveryScreen zones={catalogue.zones} /> : <section className="customer-page"><div className="customer-notice" role="alert"><h1>Delivery options are unavailable.</h1><p>Please try again in a moment.</p></div></section>;
}
