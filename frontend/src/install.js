let promptEvent = null;
const listeners = new Set();

function update(event) {
  promptEvent = event;
  listeners.forEach(listener => listener());
}

export function watchInstall(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const canInstall = () => Boolean(promptEvent);

export async function installApp() {
  const event = promptEvent;
  if (!event) return;
  update(null);
  try {
    await event.prompt();
  } catch {
    // The browser can withdraw an install offer before the click.
  }
}

export function enableInstall() {
  if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
  window.addEventListener('beforeinstallprompt', event => {
    if (!window.matchMedia('(display-mode: standalone)').matches) {
      event.preventDefault();
      update(event);
    }
  });
  window.addEventListener('appinstalled', () => update(null));
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    .catch(() => console.warn('FridgeChef offline mode is unavailable.'));
}
