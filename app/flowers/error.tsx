"use client";

import { useEffect } from "react";
import { Button } from "@/components/design-system";

export default function FlowerCatalogueError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Flower catalogue route error", error);
  }, [error]);

  return <main className="catalogue-error-page"><div className="catalogue-message" role="alert">
    <h1>The flower collection is taking a little rest.</h1>
    <p>We couldn’t load it right now. Please try again.</p>
    <Button variant="outline" onClick={reset}>Try again</Button>
  </div></main>;
}
