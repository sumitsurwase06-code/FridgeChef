import { databaseProbe } from '../src/services/systemHealth.js';
import { expect, it } from 'vitest';
import { createMetrics } from '../src/services/runtimeMetrics.js';

it('separates server failures from client errors and reports partial token and pricing coverage', () => {
  const metrics = createMetrics();
  expect(metrics.snapshot().api.failurePercent).toBeNull();
  expect(metrics.snapshot().ai.estimatedUsd).toBeNull();
  for (const status of [200, 201, 403, 503]) metrics.response(status);
  metrics.generation('chef', true, { estimatedUsd: 0.01, total: 120 });
  metrics.generation('planner', true, { total: 20 });
  metrics.generation('scan', false);
  expect(metrics.snapshot().api).toEqual({ requests: 4, rejected: 1, errors: 1, failurePercent: 25 });
  expect(metrics.snapshot().ai).toEqual({ requests: 3, chef: 1, planner: 1, scan: 1, failed: 1,
    tokens: 140, metered: 2, priced: 1, estimatedUsd: 0.01 });
});

it('isolates feature timings and failures, drops sensitive fields and bounds hourly history', () => {
  let now = Date.UTC(2026, 0, 1);
  const metrics = createMetrics(() => now);
  metrics.generation('chef', true, { total: 10, input: 6, output: 4, estimatedUsd: 0, text: 'private' }, 100);
  metrics.generation('scan', false, {}, 300, 'quota');
  metrics.generation('scan', false, {}, 500, 'private');
  const report = metrics.monitoring();
  expect(report.total).toMatchObject({ requests: 3, failed: 2, averageMs: 300, slowestMs: 500, metered: 1,
    estimatedUsd: 0, priced: 1, input: 6, output: 4, failures: { quota: 1, provider: 1 } });
  expect(report.features[1]).toMatchObject({ requests: 2, averageMs: 400, estimatedUsd: null });
  expect(JSON.stringify(report)).not.toContain('private');
  expect(report.hourly[0]).toMatchObject({ requests: 3, failed: 2 });
  now += 86400000;
  metrics.generation('planner', false, {}, 1000, 'timeout');
  const later = metrics.monitoring();
  expect(later.hourly).toHaveLength(24);
  expect(later.hourly.reduce((sum, row) => sum + row.requests, 0)).toBe(1);
  expect(later.total.requests).toBe(4);
  expect(later.features[2].failures.timeout).toBe(1);
});

it('separates incomplete requests, slow responses and HTTP failures across minute boundaries', () => {
  let now = Date.UTC(2026, 0, 1);
  const metrics = createMetrics(() => now);
  metrics.response(200, 100);
  metrics.response(403, 1000);
  metrics.response(503, 1200);
  metrics.response(null);
  expect(metrics.traffic()[0]).toMatchObject({ requests: 3, aborted: 1, rejected: 1, errors: 1, slow: 2,
    durationMs: 2300, maxMs: 1200, statuses: { 403: 1, 503: 1 } });
  now += 59 * 60000;
  expect(metrics.traffic()).toHaveLength(60);
  expect(metrics.traffic()[0].errors).toBe(1);
  now += 60000;
  metrics.response(204, 2);
  expect(metrics.traffic().at(-1)).toMatchObject({ requests: 1, errors: 0, maxMs: 2, statuses: {} });
  expect(metrics.traffic().reduce((sum, row) => sum + row.requests, 0)).toBe(1);
  expect(metrics.snapshot().api.requests).toBe(4);
});

it('handles disconnected and failed database probes without exposing driver details', async () => {
  expect(await databaseProbe({ readyState: 0 })).toEqual({ state: 'disconnected', latencyMs: null });
  const db = { command: async () => { throw new Error('private connection details'); } };
  expect(await databaseProbe({ readyState: 1, db })).toEqual({ state: 'unresponsive', latencyMs: null });
});
