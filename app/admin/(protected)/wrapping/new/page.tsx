import Link from "next/link";
import { WrappingOptionForm } from "@/components/admin/admin-actions";
export default function NewWrappingPage() { return <div className="admin-page admin-editor-page"><Link href="/admin/wrapping" className="admin-back-link">← Wrapping styles</Link><p className="admin-kicker">PRESENTATION</p><h1>Add wrapping style</h1><p>Create an option with a photo and an optional displayed price.</p><WrappingOptionForm /></div>; }
