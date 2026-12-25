import { performance } from 'node:perf_hooks';
import { summarize } from './metrics.js';

// Spawned once per stage. Only the parent can supply the ephemeral loopback port.
process.once('message', async ({ port, accounts, cycles }) => {
  const samples = [];
  const base = 'http://127.0.0.1:' + port + '/api/v1';
  const started = performance.now();
  await Promise.all(accounts.map(async ({ id, token, batch, quantity, version }, index) => {
    const operations = [
      ['dashboard', '/pantry/dashboard', data => data.summary.totalItems === 24],
      ['pantry', '/pantry?limit=12&includeSummary=true', data =>
        data.items.length === 12 && data.items.every(item => item.userId === id) && data.summary.totalItems === 24],
      ['scans', '/scans?limit=10&view=summary', data =>
        data.scans.length === 10 && data.pagination.total === 40 && data.scans.every(scan => scan.confirmedCount === 1)],
      ['matches', '/recipes/matches?limit=9', data => data.matches.length === 9],
      ['stock', '/pantry/' + batch + '/stock', data =>
        data.item.id === batch && data.item.quantity === quantity - 1 && data.item.version === version + 1],
    ];
    // Stagger routes while keeping exactly one pending request per account.
    for (let i = 0; i < operations.length * cycles; i++) {
      const [name, path, valid] = operations[(index + i) % operations.length];
      const start = performance.now();
      let error;
      try {
        const response = await globalThis.fetch(base + path, {
          redirect: 'error', signal: globalThis.AbortSignal.timeout(8000),
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          ...(name === 'stock' && {
            method: 'POST', body: JSON.stringify({ action: 'consume', quantity: 1, version }),
          }),
        });
        const body = await response.json();
        if (response.status !== 200) error = 'HTTP_' + response.status;
        else if (!body.success || !valid(body.data)) error = 'invalid_response';
        else if (name === 'stock') {
          quantity--;
          version++;
        }
      } catch (failure) {
        error = failure.name === 'TimeoutError' ? 'timeout' : 'request_or_payload';
      }
      samples.push({ name, error, ms: performance.now() - start });
    }
  }));
  process.send(summarize(samples, performance.now() - started), () => process.disconnect());
});
