// Keep the same public-page assertions for Playwright and native Safari.
export async function publicChecks({ go, click, wait }) {
  await go('/');
  await click('main a[href="/recipes/paneer-bhurji"]');
  await wait(() => document.querySelector('main h1')?.textContent.includes('Paneer Bhurji') &&
    document.querySelector('main img')?.naturalWidth > 0 &&
    document.documentElement.scrollWidth <= innerWidth);
  await click('main a[href="/#recipes"]');
  await wait(() => location.hash === '#recipes' && document.activeElement.id === 'recipes');
  await go('/app/saved');
  await wait(() => location.pathname === '/login' && !!document.querySelector('#login-email'));
  await click('main form button[type="submit"]');
  await wait(() => document.activeElement.id === 'login-email' &&
    document.querySelector('#login-password')?.getAttribute('aria-invalid') === 'true');
  await click('main a[href="/register"]');
  await wait(() => !!document.querySelector('#register-confirm-password') &&
    document.documentElement.scrollWidth <= innerWidth);
}
