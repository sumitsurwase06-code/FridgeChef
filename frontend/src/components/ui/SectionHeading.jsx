/**
 * Reusable section heading with optional eyebrow and electric-yellow trailing punctuation.
 */
export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  align = 'left',
  className = '',
}) {
  const alignClass = align === 'center' ? 'mx-auto text-center' : '';

  return (
    <div className={`max-w-2xl ${alignClass} ${className}`}>
      {eyebrow && (
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-primary">
          {eyebrow}
        </p>
      )}
      <h2 id={id} className="section-heading mt-3 font-display text-text-primary">
        {title}
        <span className="text-accent-primary">.</span>
      </h2>
      {description && (
        <p className="mt-4 text-base leading-relaxed text-text-secondary sm:text-lg">
          {description}
        </p>
      )}
    </div>
  );
}
