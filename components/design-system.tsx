import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "outline" | "text";
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; children: ReactNode };

export function Button({ variant = "primary", className = "", children, ...props }: ButtonProps) {
  return <button className={`button button--${variant} ${className}`} {...props}>{children}</button>;
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`field ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`field field--select ${props.className ?? ""}`} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function PriceDisplay({ amount, amountMinor, prefix = "From", className = "" }: { amount?: number; amountMinor?: number; prefix?: string; className?: string }) {
  const hasMinorUnits = amountMinor !== undefined;
  const value = hasMinorUnits ? amountMinor / 100 : amount ?? 0;
  const price = new Intl.NumberFormat("en-LK", hasMinorUnits
    ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { maximumFractionDigits: 0 }).format(value);
  return <span className={`price ${className}`}><span className="price__prefix">{prefix}</span> <span className="price__currency">LKR</span> {price}</span>;
}

export type Flower = { name: string; description: string; price: number; priceMinor?: number; image: string; tone?: string; tag?: string };

export function FlowerCard({ flower }: { flower: Flower }) {
  return <Card className="flower-card">
    <a className="flower-card__image" href="#build" style={{ backgroundImage: `url("${flower.image}")` }} aria-label={`View ${flower.name}`}>
      {flower.tag && <span className="flower-card__tag">{flower.tag}</span>}
      {flower.tone && <span className="flower-card__tone" aria-label={flower.tone} title={flower.tone} style={{ backgroundColor: flower.tone }} />}
    </a>
    <div className="flower-card__body">
      <div><h3>{flower.name}</h3><p>{flower.description}</p></div>
      <PriceDisplay amount={flower.price} amountMinor={flower.priceMinor} prefix="Per stem" className="flower-card__price" />
    </div>
  </Card>;
}

export function LoadingState({ label = "Gathering something lovely…" }: { label?: string }) {
  return <div className="state-card" role="status"><span className="state-card__spinner" /><p>{label}</p></div>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return <div className="state-card"><span className="state-card__flower" aria-hidden="true">✿</span><h3>{title}</h3><p>{message}</p>{action}</div>;
}
