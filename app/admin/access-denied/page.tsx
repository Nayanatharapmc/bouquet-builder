import Link from "next/link";
import { signOutAdminAction } from "@/app/admin/auth-actions";

export const metadata = { title: "Admin access required | Bouquet Builder" };

export default function AdminAccessDeniedPage() {
  return <main className="admin-login-page"><div className="admin-login-card">
    <Link href="/" className="admin-login-brand"><span aria-hidden="true">❀</span><b>Bouquet<br />Builder</b></Link>
    <span className="eyebrow">ACCESS RESTRICTED</span>
    <h1>This account doesn’t have admin access.</h1>
    <p>Only active founder accounts listed in the admin access table can open this workspace.</p>
    <form action={signOutAdminAction}><button className="button button--outline admin-login-submit" type="submit">Sign out</button></form>
    <Link className="admin-login-home" href="/">Back to storefront</Link>
  </div></main>;
}
