import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { AdminLoading, AdminShell } from "@/components/admin/admin-shell";

export default function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AdminLoading />}><AdminContentGate>{children}</AdminContentGate></Suspense>;
}

async function AdminContentGate({ children }: { children: ReactNode }) {
  await connection();
  const admin = await requireAdmin();
  return <AdminShell email={admin.email}>{children}</AdminShell>;
}
