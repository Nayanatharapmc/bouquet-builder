import { SettingsForm } from "@/components/admin/settings-forms";
import { getAdminSettings } from "@/lib/admin/settings";

export default async function AdminSettingsPage() {
  const settings = await getAdminSettings();
  return <div className="admin-page admin-editor-page">
    <p className="admin-kicker">OPERATIONS</p><h1>Order settings</h1>
    <p>{settings ? "Control how many orders you take, when they close, and the service charge." : "Customers can’t order until you save these settings."}</p>
    <SettingsForm settings={settings} />
  </div>;
}
