import { lazy } from 'react';

export function isChunkFailure(error) {
  return /dynamically imported module|loading (?:css )?chunk|module script|chunkloaderror|importing a module script|unable to preload css|error loading dynamically imported/i.test(error?.message || '');
}

// Retry a transient module request once. Never reload the document automatically:
// a failed deployment or a cached rejection must leave the user in control.
export async function loadView(importer) {
  try {
    return await importer();
  } catch (error) {
    if (!isChunkFailure(error) || !window.navigator.onLine) throw error;
    await new Promise(resolve => window.setTimeout(resolve, 350));
    return importer();
  }
}

export function lazyView(importer) {
  return lazy(() => loadView(importer));
}
