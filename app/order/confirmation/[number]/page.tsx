import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/site-shell";
import { ConfirmationScreen } from "@/components/customer/confirmation-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";

export const metadata = { title: "Order received | Bouquet Builder", robots: { index: false, follow: false } };
export default function OrderConfirmationPage({ params }: { params: Promise<{ number: string }> }) {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Loading your confirmation…" />}><ConfirmationContent params={params} /></Suspense></PageFrame>;
}

async function ConfirmationContent({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!/^\d{1,18}$/.test(number) || Number(number) < 1) notFound();
  return <ConfirmationScreen orderNumber={Number(number)} />;
}
