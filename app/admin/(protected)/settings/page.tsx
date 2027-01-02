import { BankAccountForm } from "@/components/admin/bank-account-form";
import { SettingsForm } from "@/components/admin/settings-forms";
import { getBankAccount } from "@/lib/admin/bank-account";
import { getAdminSettings } from "@/lib/admin/settings";

export default async function AdminSettingsPage() {
  const [settings, account] = await Promise.all([getAdminSettings(), getBankAccount()]);
  return <div className="admin-page admin-editor-page">
    <p className="admin-kicker">OPERATIONS</p><h1>Order settings</h1>
    <p>{settings ? "Control how many orders you take, when they close, and the service charge." : "Customers can’t order until you save these settings."}</p>
    <SettingsForm settings={settings} />
    <h2 className="admin-list-title admin-bank-title">Bank transfer</h2>
    <p>Customers see this account when they choose to pay by bank transfer. Gifts need bank transfer or online payment switched on.</p>
    <BankAccountForm account={account} />
  </div>;
}
