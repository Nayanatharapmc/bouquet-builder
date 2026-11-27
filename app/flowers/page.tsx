import { Suspense } from "react";
import { FlowerCatalogueLoading, FlowerCatalogueSection } from "@/components/flower-catalogue-section";
import { PageFrame } from "@/components/site-shell";

export const metadata = {
  title: "Flower Catalogue | Bouquet Builder",
  description: "Browse available flowers and see current per-stem prices in LKR.",
};

export default function FlowersPage() {
  return <PageFrame>
    <Suspense fallback={<FlowerCatalogueLoading fullPage />}>
      <FlowerCatalogueSection fullPage />
    </Suspense>
  </PageFrame>;
}
