import Link from "next/link";
import { EmptyState, FlowerCard, type Flower } from "@/components/design-system";
import { getAvailableFlowers } from "@/lib/flowers/catalogue";
import { getFlowerPhotoUrl } from "@/lib/flowers/image-url";

export function FlowerCatalogueLoading({ fullPage = false }: { fullPage?: boolean }) {
  return <section className={`stems-section section-wrap${fullPage ? " catalogue-page" : ""}`} aria-label="Flower catalogue loading">
    <div className="section-heading section-heading--left"><div><span className="eyebrow">PICK YOUR PETALS</span><h2>Every stem, your choice.</h2><p>Prices are shown per stem in LKR.</p></div></div>
    <div className="catalogue-loading"><span className="state-card__spinner" role="status" aria-label="Loading flowers" /><span>Loading the flower collection…</span></div>
  </section>;
}

export async function FlowerCatalogueSection({ fullPage = false }: { fullPage?: boolean }) {
  const result = await getAvailableFlowers();
  const flowers = result.data ?? [];
  const sectionClass = `stems-section section-wrap${fullPage ? " catalogue-page" : ""}`;

  return <section className={sectionClass} id={fullPage ? undefined : "build"}>
    <div className="section-heading section-heading--left"><div>
      <span className="eyebrow">PICK YOUR PETALS</span>
      <h2>{fullPage ? "The flower collection." : "Every stem, your choice."}</h2>
      <p>Choose individual stems. Prices are per stem in LKR.</p>
    </div>{!fullPage && <Link className="text-link" href="/flowers">Browse all flowers <span>→</span></Link>}</div>

    {result.error ? <div className="catalogue-message" role="alert"><span className="catalogue-message__icon" aria-hidden="true">!</span><h3>We couldn’t load the flowers just now.</h3><p>{result.error}</p>{fullPage && <Link className="button button--outline button--small" href="/flowers">Try again</Link>}</div>
      : flowers.length === 0 ? <EmptyState title="No flowers are available right now" message="Please check back soon. Our florists update the collection as flowers come into season." />
        : <div className="stem-grid">{flowers.map((row) => {
          const flower: Flower = {
            name: row.name,
            description: `${row.flower_type} · ${row.colour}`,
            price: row.unit_price_minor / 100,
            priceMinor: row.unit_price_minor,
            image: getFlowerPhotoUrl(row.photo_path, row),
            tag: "Available",
          };
          return <FlowerCard flower={flower} key={row.id} />;
        })}</div>}
  </section>;
}
