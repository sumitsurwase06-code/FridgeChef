import { useState } from 'react';
import { CookingPot } from 'lucide-react';

// Vite resolves only local files and fingerprints them for long-lived browser caching.
const photos = import.meta.glob('../../assets/recipes/*.jpg', { eager: true, import: 'default' });

export function RecipePhoto({ recipe, eager = false }) {
  const [failed, setFailed] = useState(null);
  const key = recipe.imageKey ?? recipe.slug;
  const src = photos['../../assets/recipes/' + key + '.jpg'];
  if (!src || failed === src) {
    return <span aria-hidden="true" className="grid h-full w-full place-items-center bg-gradient-to-br from-amber-900/40 via-surface-elevated to-bg-primary">
      <CookingPot size={48} strokeWidth={1.4} className="text-accent-primary" />
    </span>;
  }
  return <img key={src} src={src} alt={'Illustration of ' + recipe.title}
    loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(src)}
    className="block h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />;
}
