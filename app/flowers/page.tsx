import { Suspense } from "react";
import { PageFrame } from "@/components/site-shell";
import { FlowerCatalogue } from "@/components/customer/flower-catalogue";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { getCustomerChoices } from "@/lib/customer/catalogue";

export const metadata = { title: "Flower Catalogue | Bouquet Builder", description: "Browse available flowers and current per-stem prices in LKR." };

export default function FlowersPage() {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Loading the flower collection…" />}><FlowerCatalogueContent /></Suspense></PageFrame>;
}

async function FlowerCatalogueContent() {
  const catalogue = await getCustomerChoices();
  return <section className="customer-page customer-catalogue-page">
    <div className="customer-page-heading"><p className="eyebrow">PICK YOUR PETALS</p><h1>The flower collection.</h1><p>Browse fresh stems, see every price, and make your own combination.</p></div>
    {!catalogue.ok ? <div className="customer-notice" role="alert"><h2>Flowers are temporarily unavailable.</h2><p>Please refresh in a little while.</p></div> : catalogue.flowers.length ? <FlowerCatalogue flowers={catalogue.flowers} /> : <div className="customer-empty"><span>✿</span><h2>Our seasonal collection is resting</h2><p>Please come back soon to see the flowers in season.</p></div>}
  </section>;
}
