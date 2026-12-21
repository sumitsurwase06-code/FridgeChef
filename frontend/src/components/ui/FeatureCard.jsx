/**
 * Editorial feature block for planned FridgeChef AI capabilities.
 */
export function FeatureCard({ icon: Icon, title, description, phaseLabel = 'Planned' }) {
  return (
    <div className="flex gap-4 border-b border-border-primary/70 pb-6 last:border-b-0 last:pb-0">
      <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-elevated text-accent-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-display text-lg font-bold text-text-primary">{title}</h3>
          <span className="rounded-full border border-border-primary bg-bg-secondary px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-text-secondary">
            {phaseLabel}
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{description}</p>
      </div>
    </div>
  );
}
