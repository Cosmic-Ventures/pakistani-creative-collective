import { FREE_FEATURES, FREE_JOBS_ACCESS, MEMBER_FEATURES, PAID_JOBS_ACCESS, PAID_JOBS_TRACKING } from "@/lib/membership-features";

function Plan({
  title,
  lead,
  items,
  className,
}: {
  title: string;
  lead?: string;
  items: string[];
  className: string;
}) {
  return (
    <div className={`rounded-2xl border border-brand-green/15 p-5 sm:p-6 ${className}`}>
      <p className="font-heading text-xl font-bold text-brand-green">{title}</p>
      {lead && <p className="mt-1 text-sm text-brand-brown/75">{lead}</p>}
      <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-brand-brown/90">
        {items.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <span aria-hidden="true" className="shrink-0 font-bold text-brand-green">✓</span>
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Free vs. member "what's included" — one card each, same type and bullet style. */
export default function AccessComparison() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Plan title="Free" items={[FREE_JOBS_ACCESS, ...FREE_FEATURES]} className="bg-white" />
      <Plan
        title="Paid membership"
        lead="Includes everything in Free"
        items={[PAID_JOBS_ACCESS, PAID_JOBS_TRACKING, ...MEMBER_FEATURES]}
        className="bg-brand-mint"
      />
    </div>
  );
}
