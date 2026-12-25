export function cachePolicy(path, exists) {
  return exists && /^\/assets\/[\w.-]+-[\w-]{8,}\.(js|css|webp|woff2)$/.test(path)
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';
}
