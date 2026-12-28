import type { Metadata } from "next";
import "./design-system.css";
import { BouquetStoreProvider } from "@/components/customer/bouquet-store";

export const metadata: Metadata = {
  title: "Bouquet Builder | Flowers, your way",
  description: "Build a thoughtful bouquet in Sri Lanka. Choose every stem and see every price.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col"><BouquetStoreProvider>{children}</BouquetStoreProvider></body>
    </html>
  );
}
