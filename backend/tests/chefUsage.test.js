import { runtime } from '../src/services/runtimeMetrics.js';
import { expect, it } from 'vitest';
import { chefUsage, trackGeneration, logChefUsage } from '../src/services/ai/chefUsage.js';
import { validateEnv } from '../src/config/env.js';

const metadata = { promptTokenCount: 300, candidatesTokenCount: 120, thoughtsTokenCount: 80, totalTokenCount: 500 };

it('prices input, answer and reasoning tokens once, omitting unrelated metadata', () => {
  expect(chefUsage({ ...metadata, text: 'private' }, 2, 5)).toEqual({
    input: 300, output: 120, thinking: 80, total: 500, estimatedUsd: 0.0016,
  });
  expect(chefUsage(metadata, 0, 0).estimatedUsd).toBe(0);
});

it('does not treat missing counts or blank pricing as free usage', () => {
  expect(chefUsage(undefined, 1, 2).estimatedUsd).toBeNull();
  expect(chefUsage(metadata, 1).estimatedUsd).toBeNull();
  expect(chefUsage({ ...metadata, promptTokenCount: -1 }, 1, 2).estimatedUsd).toBeNull();
  const env = { MONGODB_URI: 'mongodb://localhost/test', CHEF_INPUT_USD_PER_MILLION: '' };
  expect(validateEnv(env).CHEF_INPUT_USD_PER_MILLION).toBeUndefined();
  expect(() => validateEnv({ ...env, CHEF_OUTPUT_USD_PER_MILLION: '-1' })).toThrow();
});

it('classifies simulated failures without retaining provider payloads or credentials', () => {
  const started = Date.now();
  const before = runtime.monitoring().total;
  trackGeneration('planner', false, metadata, started, { status: 429, message: 'private value' });
  trackGeneration('scan', false, undefined, started, { code: 'AI_RESPONSE_INVALID' });
  logChefUsage({ started, outcome: 'CHEF_TIMEOUT' });
  logChefUsage({ started, outcome: 'AI_SERVICE_NOT_CONFIGURED' });
  const report = runtime.monitoring();
  expect(report.total.requests).toBe(before.requests + 3);
  for (const reason of ['timeout', 'invalid', 'quota']) {
    expect(report.total.failures[reason]).toBe(before.failures[reason] + 1);
  }
  expect(JSON.stringify(report)).not.toContain('private value');
});
