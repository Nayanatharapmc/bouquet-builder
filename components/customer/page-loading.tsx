export function CustomerPageLoading({ label = "Preparing something lovely…" }: { label?: string }) {
  return <section className="customer-page" aria-label={label}><div className="catalogue-loading" role="status"><span className="state-card__spinner" /><span>{label}</span></div></section>;
}
