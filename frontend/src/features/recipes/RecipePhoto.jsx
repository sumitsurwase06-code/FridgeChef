import { apiClient } from '../../services/apiClient';
import { memo, useEffect, useState } from 'react';
import { CookingPot } from 'lucide-react';

// Vite resolves only local files and fingerprints them for long-lived browser caching.
const photos = import.meta.glob('../../assets/recipes/*.jpg', { eager: true, query: '?recipePhoto', import: 'default' });

export const RecipePhoto = memo(function RecipePhoto({ recipe, eager = false, thumbnail = false }) {
  const [failed, setFailed] = useState(null);
  const key = recipe.imageKey ?? recipe.slug;
  const [photo, setPhoto] = useState(null);
  const uploaded = key?.startsWith('upload:');
  useEffect(() => {
    if (!uploaded) return;
    const controller = new window.AbortController();
    let url;
    apiClient.get('/recipes/' + key.split(':')[1] + '/photo', {
      params: { key }, signal: controller.signal, responseType: 'blob',
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      url = window.URL.createObjectURL(data);
      setPhoto({ key, url });
    }).catch(() => {});
    return () => {
      controller.abort();
      if (url) window.URL.revokeObjectURL(url);
    };
  }, [key, uploaded]);
  const catalog = photos['../../assets/recipes/' + key + '.jpg'];
  const src = uploaded ? (photo?.key === key && photo.url)
    : typeof catalog === 'string' ? catalog : thumbnail ? catalog?.small : catalog?.full;
  if (!src || failed === src) {
    return <span aria-hidden="true" className="grid h-full w-full place-items-center bg-gradient-to-br from-amber-900/40 via-surface-elevated to-bg-primary">
      <CookingPot size={48} strokeWidth={1.4} className="text-accent-primary" />
    </span>;
  }
  return <img key={src} src={src} alt={'Illustration of ' + recipe.title}
    fetchPriority={eager && !thumbnail ? 'high' : 'auto'}
    loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(src)}
    className="block h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />;
});
