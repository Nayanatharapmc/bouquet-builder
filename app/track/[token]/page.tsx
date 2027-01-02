import { Suspense } from "react";
import Link from "next/link";
import type { TrackedOrder } from "@/app/customer-actions";
import { OrderDetails } from "@/components/customer/order-tracking-screen";
import { CustomerPageLoading } from "@/components/customer/page-loading";
import { PageFrame } from "@/components/site-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// The address holds the customer's private token, so keep it out of search
// engines and out of the referrer sent to other sites.
export const metadata = { title: "Your order | CRELORA", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default function TrackByLinkPage({ params }: { params: Promise<{ token: string }> }) {
  return <PageFrame><Suspense fallback={<CustomerPageLoading label="Loading your order…" />}><TrackedOrderContent params={params} /></Suspense></PageFrame>;
}

async function TrackedOrderContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("track_order_by_token", { p_tracking_token: token });
  if (error) console.error("Order tracking by link failed", error);
  const order = data as unknown as TrackedOrder | null;
  return <section className="customer-page tracking-page">
    <div className="customer-page-heading"><p className="eyebrow">A LITTLE UPDATE</p><h1>{order ? "Your bouquet." : error ? "Tracking is unavailable." : "We couldn’t find that order."}</h1>
      <p>{order ? "Come back to this page any time to see its progress." : error ? "Please try this link again in a few minutes." : "Check that you opened the whole link from your email, or use your order number and phone number."}</p></div>
    {order ? <OrderDetails order={order} /> : !error && <Link className="button button--primary" href="/track">Track with order number</Link>}
  </section>;
}
