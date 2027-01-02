import { Suspense } from "react";
import { connection } from "next/server";
import { getBankTransferAction } from "@/app/payment-actions";
import { BankTransferScreen } from "@/components/customer/bank-transfer-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { PageFrame } from "@/components/site-shell";

// The address holds the buyer's private token, so keep it out of search engines
// and out of the referrer sent to other sites.
export const metadata = { title: "Pay by bank transfer | CRELORA", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default function BankTransferPage({ params }: { params: Promise<{ token: string }> }) {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Loading your order…" />}><BankTransferContent params={params} /></Suspense></PageFrame>;
}

async function BankTransferContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Payment status must be read for each visit, never while prerendering.
  await connection();
  const transfer = await getBankTransferAction(token);
  if (transfer === null || transfer === "unavailable") return <section className="customer-page"><div className="customer-notice" role="alert">
    <h1>{transfer ? "We couldn’t load your order." : "We couldn’t find that order."}</h1><p>{transfer ? "Please refresh in a moment." : "Check that you opened the whole link."}</p></div></section>;
  return <BankTransferScreen token={token} initial={transfer} />;
}
