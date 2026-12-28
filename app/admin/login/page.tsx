import Link from "next/link";
import { AdminLoginForm } from "@/components/admin/admin-login-form";

export const metadata = { title: "Admin sign in | Bouquet Builder" };

export default function AdminLoginPage() {
  return <main className="admin-login-page">
    <div className="admin-login-card">
      <Link href="/" className="admin-login-brand"><span aria-hidden="true">❀</span><b>Bouquet<br />Builder</b></Link>
      <span className="eyebrow">FOUNDER WORKSPACE</span>
      <h1>Welcome back.</h1>
      <p>Sign in with your authorized founder account to manage the catalogue.</p>
      <AdminLoginForm />
      <Link className="admin-login-home" href="/">← &nbsp; Back to storefront</Link>
    </div>
  </main>;
}
