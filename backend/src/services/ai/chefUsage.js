import { runtime } from '../runtimeMetrics.js';
import { getEnv } from '../../config/env.js';

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function chefUsage(metadata, inputRate, outputRate) {
  const input = count(metadata?.promptTokenCount);
  const output = count(metadata?.candidatesTokenCount);
  const thinking = count(metadata?.thoughtsTokenCount ?? 0);
  const priced = [input, output, thinking, inputRate, outputRate].every(Number.isFinite);
  const estimatedUsd = priced
    ? Number(((input * inputRate + (output + thinking) * outputRate) / 1e6).toFixed(10))
    : null;
  return { input, output, thinking: metadata ? thinking : null, total: count(metadata?.totalTokenCount), estimatedUsd };
}

function failureReason(error) {
  const status = Number(error?.status ?? error?.statusCode);
  if (['CHEF_TIMEOUT', 'SCAN_TIMEOUT'].includes(error?.code) || [408, 504].includes(status)
    || ['AbortError', 'TimeoutError'].includes(error?.name) || /timed? ?out/i.test(error?.message)) return 'timeout';
  if (error?.code === 'AI_PROVIDER_RATE_LIMITED' || status === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(error?.message)) return 'quota';
  if ([401, 403].includes(status)) return 'access';
  if (error?.code === 'AI_RESPONSE_INVALID' || ['SyntaxError', 'ZodError'].includes(error?.name)) return 'invalid';
  return 'provider';
}

export function logChefUsage({ metadata, recipe, started, outcome, providerStatus }) {
  const env = getEnv();
  const usage = chefUsage(metadata, env.CHEF_INPUT_USD_PER_MILLION, env.CHEF_OUTPUT_USD_PER_MILLION);
  if (outcome !== 'AI_SERVICE_NOT_CONFIGURED') runtime.generation('chef', outcome === 'success', usage,
    Date.now() - started, failureReason({ code: outcome, status: providerStatus }));
  if (env.isTest) return;
  console.info(JSON.stringify({
    event: 'chef.generation', type: recipe ? 'recipe' : 'chat', outcome, providerStatus,
    durationMs: Date.now() - started,
    ...usage,
  }));
}

// Each scan attempt and planner call uses the same configured Gemini model.
export function trackGeneration(feature, success, metadata, started, error) {
  const env = getEnv();
  runtime.generation(feature, success, chefUsage(metadata, env.CHEF_INPUT_USD_PER_MILLION, env.CHEF_OUTPUT_USD_PER_MILLION),
    Date.now() - started, failureReason(error));
}
