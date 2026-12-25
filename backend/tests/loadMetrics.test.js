import { expect, it } from 'vitest';
import { distribution, summarize } from '../scripts/performance/metrics.js';

it('uses nearest-rank latency percentiles without mutating the observations', () => {
  const samples = Array.from({ length: 100 }, (_, index) => 100 - index);
  expect(distribution(samples)).toEqual({ count: 100, p50Ms: 50, p95Ms: 95, p99Ms: 99, maxMs: 100 });
  expect(samples[0]).toBe(100);
  expect(() => distribution([])).toThrow();
});

it('excludes failures from throughput and keeps them in route diagnostics', () => {
  const result = summarize([
    { name: 'stock', ms: 11 }, { name: 'stock', ms: 12, error: 'HTTP_409' },
    { name: 'scans', ms: 7 }, { name: 'scans', ms: 8000, error: 'timeout' },
  ], 500);
  expect(result).toMatchObject({ count: 4, failures: 2, successfulPerSecond: 4,
    errors: { HTTP_409: 1, timeout: 1 }, routes: {
      stock: { count: 2, failures: 1, p95Ms: 12 }, scans: { count: 2, failures: 1, p95Ms: 8000 },
    } });
});
