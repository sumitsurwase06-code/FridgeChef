import { Inbox } from 'lucide-react';

export function EmptyIllustration({ icon: Icon = Inbox }) {
  return (
    <div aria-hidden="true" className="relative mx-auto mb-4 grid h-24 w-36 place-items-center text-accent-primary">
      <svg className="absolute inset-0" viewBox="0 0 144 96" fill="none">
        <ellipse cx="72" cy="84" rx="46" ry="5" fill="currentColor" opacity=".08" />
        <rect x="43" y="14" width="58" height="64" rx="16" transform="rotate(-14 72 46)" fill="currentColor" opacity=".13" />
        <rect x="43" y="14" width="58" height="64" rx="16" className="fill-surface-elevated" stroke="currentColor" strokeOpacity=".4" />
        <path d="M19 33h10m-5-5v10m91 17h12m-6-6v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="116" cy="23" r="3" fill="currentColor" opacity=".6" />
      </svg>
      <Icon className="relative -mt-1" size={30} />
    </div>
  );
}

export function EmptyState({
  title = 'Nothing here yet',
  description = 'Items will appear here once available.',
  icon: Icon = Inbox,
  action,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-card border border-border-primary bg-surface-primary px-6 py-12 text-center ${className}`}
    >
      <EmptyIllustration icon={Icon} />
      <h3 className="font-display text-lg font-bold text-text-primary">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-text-secondary">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
