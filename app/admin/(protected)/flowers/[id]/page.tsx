import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminRecord } from "@/lib/admin/queries";
import { FlowerForm } from "@/components/admin/admin-actions";
import type { FlowerRow } from "@/types/database.types";
export default async function EditFlowerPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; const flower = await getAdminRecord("flower", id); if (!flower) notFound(); return <div className="admin-page admin-editor-page"><Link href="/admin/flowers" className="admin-back-link">← Flowers</Link><p className="admin-kicker">CATALOGUE</p><h1>Edit {flower.name}</h1><p>Update this flower’s details, image, price, or availability.</p><FlowerForm initialFlower={flower as FlowerRow} /></div>; }
