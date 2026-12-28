import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminRecord } from "@/lib/admin/queries";
import { WrappingOptionForm } from "@/components/admin/admin-actions";
import type { WrappingOptionRow } from "@/types/database.types";
export default async function EditWrappingPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; const option = await getAdminRecord("wrapping", id); if (!option) notFound(); return <div className="admin-page admin-editor-page"><Link href="/admin/wrapping" className="admin-back-link">← Wrapping styles</Link><p className="admin-kicker">PRESENTATION</p><h1>Edit {option.name}</h1><p>Update this style’s details and display price.</p><WrappingOptionForm initialOption={option as WrappingOptionRow} /></div>; }
