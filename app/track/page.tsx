import { PageFrame } from "@/components/site-shell";
import { OrderTrackingScreen } from "@/components/customer/order-tracking-screen";

export const metadata = { title: "Track your order | CRELORA", robots: { index: false, follow: false } };
export default function TrackOrderPage() { return <PageFrame><OrderTrackingScreen /></PageFrame>; }
