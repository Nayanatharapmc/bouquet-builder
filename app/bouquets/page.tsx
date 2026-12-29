import { Suspense } from "react";
import { PageFrame } from "@/components/site-shell";
import { ReadyMadeBouquetCard } from "@/components/customer/ready-made-bouquet-card";
import { getCustomerReadyMadeBouquets } from "@/lib/customer/ready-made-bouquets";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";

export const metadata = {
  title: "Ready-made Bouquets | CRELORA",
  description: "Browse florist-curated bouquets with current flower and wrapping prices.",
};

export default function BouquetsPage() {
  return <PageFrame><section className="customer-page ready-bouquets-page">
    <div className="customer-page-heading ready-bouquets-heading"><p className="eyebrow">CURATED FOR YOU</p><h1>Ready-made bouquets.</h1><p>Choose a florist-curated arrangement. Prices use today&apos;s stem and wrapping prices; delivery is added after you choose an area.</p></div>
    <Suspense fallback={<div className="customer-notice" role="status"><h2>Loading our bouquet collection…</h2><p>We&apos;re checking today&apos;s arrangements and prices.</p></div>}>
      <ReadyMadeBouquetCollection />
    </Suspense>
    <p className="ready-bouquets-note">Your final total includes the bouquet and chosen wrapping. Delivery is priced by your selected delivery area.</p>
  </section></PageFrame>;
}

async function ReadyMadeBouquetCollection() {
  const result = await getCustomerReadyMadeBouquets();

  return !result.ok ? <div className="customer-notice" role="alert"><h2>Our bouquet collection is temporarily unavailable.</h2><p>Please try again in a little while.</p></div> : result.bouquets.length ? <div className="ready-bouquet-grid">{result.bouquets.map((bouquet) => <ReadyMadeBouquetCard key={bouquet.id} name={bouquet.name} description={bouquet.description} image={getFlowerPhotoUrl(bouquet.photoPath)} items={bouquet.items.map(({ flowerId, name, quantity }) => ({ flowerId, name, quantity }))} wrappingId={bouquet.wrappingId} wrappingName={bouquet.wrappingName} priceMinor={bouquet.priceMinor} available={bouquet.available} />)}</div> : <div className="customer-notice"><h2>Our ready-made collection is being prepared.</h2><p>Please check back soon for florist-curated bouquets.</p></div>;
}
