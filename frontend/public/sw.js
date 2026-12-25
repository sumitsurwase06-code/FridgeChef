// Ship the public reference card with the worker. No runtime response cache.
const offlinePage = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0D0D12">
<title>Offline | FridgeChef AI</title>
<style>
body{margin:0;background:#0d0d12;color:white;font:1rem/1.6 system-ui;display:grid;min-height:100svh;place-items:center}
main{width:min(26rem,88vw);padding:2rem 0}
strong{color:#ffd600}h1{line-height:1.2;margin-bottom:.5rem}
p{color:#c5c5d1;margin-top:0}
a{display:inline-block;padding:.8rem 1.6rem;border-radius:2rem;text-decoration:none;color:#111;background:#ffd600;font-weight:700}
a:focus-visible{outline:3px solid white;outline-offset:4px}
section{background:#191921;padding:1.2rem;border:1px solid #34343f;border-radius:1rem;margin-top:2rem}
h2{font-size:1.1rem;margin:0 0 .6rem}
div{display:flex;justify-content:space-between;padding:.5rem 0;border-top:1px solid #34343f;gap:1rem}
</style>
<main>
<strong>FridgeChef AI</strong>
<h1>You’re offline</h1>
<p>Reconnect to open your kitchen. Your pantry, scans and saved recipes require a connection.</p>
<a href="">Try again</a>
<section>
<h2>Quick measures · US kitchen</h2>
<div>1 tablespoon <span>3 teaspoons</span></div>
<div>¼ cup <span>4 tablespoons</span></div>
<div>½ cup <span>8 tablespoons</span></div>
<div>1 cup <span>16 tablespoons</span></div>
</section>
</main></html>`;

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/api(?:\/|$)/i.test(url.pathname)) return;

  event.respondWith(fetch(request).catch(() => new Response(offlinePage, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'",
    },
  })));
});
