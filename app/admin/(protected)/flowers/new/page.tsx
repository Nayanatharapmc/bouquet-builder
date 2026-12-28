import Link from "next/link";
import { FlowerForm } from "@/components/admin/admin-actions";
export default function NewFlowerPage() { return <div className="admin-page admin-editor-page"><Link href="/admin/flowers" className="admin-back-link">← Flowers</Link><p className="admin-kicker">CATALOGUE</p><h1>Add a flower</h1><p>Add a flower and its current price per stem.</p><FlowerForm /></div>; }
