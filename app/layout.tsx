import type { Metadata } from "next";
import "./design-system.css";
import { BouquetStoreProvider } from "@/components/customer/bouquet-store";

export const metadata: Metadata = {
  title: "CRELORA | Create something unforgettable",
  description: "Artistic, creative, personalized bouquets and gifts in Sri Lanka. Create something unforgettable with CRELORA.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col"><BouquetStoreProvider>{children}</BouquetStoreProvider></body>
    </html>
  );
}
