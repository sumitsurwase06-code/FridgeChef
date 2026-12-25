const hour = 3600000;
const features = ['chef', 'scan', 'planner'];
const reasons = ['timeout', 'quota', 'invalid', 'access', 'provider'];

function bucket() {
  return {
    requests: 0, failed: 0, metered: 0, tokens: 0, input: null, output: null, thinking: null,
    priced: 0, estimatedUsd: null, timed: 0, durationMs: 0, slowestMs: null,
    failures: Object.fromEntries(reasons.map(reason => [reason, 0])),
  };
}

function record(row, success, usage, duration, reason) {
  row.requests++;
  if (!success) {
    row.failed++;
    row.failures[reasons.includes(reason) ? reason : 'provider']++;
  }
  if (Number.isFinite(duration) && duration >= 0) {
    row.timed++;
    row.durationMs += duration;
    row.slowestMs = Math.max(row.slowestMs ?? 0, duration);
  }
  for (const field of ['input', 'output', 'thinking', 'estimatedUsd']) {
    if (Number.isFinite(usage[field])) row[field] = (row[field] ?? 0) + usage[field];
  }
  if (Number.isFinite(usage.total)) {
    row.metered++;
    row.tokens += usage.total;
  }
  if (Number.isFinite(usage.estimatedUsd)) row.priced++;
}

function summarize(row) {
  return { ...row, failures: { ...row.failures }, averageMs: row.timed ? Math.round(row.durationMs / row.timed) : null };
}

// Fixed-size, process-local counters. Never collect request bodies, URLs or identities.
export function createMetrics(now = Date.now) {
  const since = new Date(now());
  const api = { requests: 0, errors: 0, rejected: 0 };
  const totals = Object.fromEntries(['all', ...features].map(key => [key, bucket()]));
  const hours = new Map();
  // One slot per UTC minute, split by completion time.
  const minutes = new Array(60);
  function slot(key) {
    const index = key % 60;
    if (minutes[index]?.key !== key) minutes[index] = {
      key, requests: 0, rejected: 0, errors: 0, aborted: 0, slow: 0,
      durationMs: 0, maxMs: null, statuses: {},
    };
    return minutes[index];
  }
  return {
    response(status, durationMs = 0) {
      const row = slot(Math.floor(now() / 60000));
      if (status === null) {
        row.aborted++;
        return;
      }
      row.requests++;
      if (status >= 500) row.errors++;
      else if (status >= 400) row.rejected++;
      if (status >= 400 && status <= 599) row.statuses[status] = (row.statuses[status] ?? 0) + 1;
      row.durationMs += durationMs;
      row.maxMs = Math.max(row.maxMs ?? 0, durationMs);
      if (durationMs >= 1000) row.slow++;
      api.requests++;
      if (status >= 500) api.errors++;
      else if (status >= 400) api.rejected++;
    },
    traffic() {
      const current = Math.floor(now() / 60000);
      const first = Math.max(current - 59, Math.floor(since.getTime() / 60000));
      return Array.from({ length: Math.max(0, current - first + 1) }, (_, index) => {
        const { key, statuses, ...row } = slot(first + index);
        return { start: new Date(key * 60000), ...row, statuses: { ...statuses } };
      });
    },
    generation(feature, success, usage = {}, duration, reason) {
      if (!features.includes(feature)) return;
      const current = Math.floor(now() / hour);
      for (const key of hours.keys()) if (key <= current - 24 || key > current) hours.delete(key);
      if (!hours.has(current)) hours.set(current, bucket());
      for (const row of [totals.all, totals[feature], hours.get(current)]) {
        record(row, success, usage, duration, reason);
      }
    },
    monitoring() {
      const at = now();
      const current = Math.floor(at / hour);
      const hourly = Array.from({ length: 24 }, (_, i) => {
        const key = current - 23 + i;
        const { requests, failed } = hours.get(key) ?? bucket();
        return { start: new Date(key * hour), requests, failed };
      }).filter(row => row.start.getTime() + hour > since.getTime());
      return { since, at: new Date(at), hourly, total: summarize(totals.all),
        features: features.map(feature => ({ feature, ...summarize(totals[feature]) })) };
    },
    snapshot() {
      const { requests, failed, tokens, metered, priced, estimatedUsd } = totals.all;
      return {
        since, api: { ...api, failurePercent: api.requests ? 100 * api.errors / api.requests : null },
        ai: { requests, failed, tokens, metered, priced, estimatedUsd,
          ...Object.fromEntries(features.map(key => [key, totals[key].requests])) },
      };
    },
  };
}

export const runtime = createMetrics();

export function countResponse(_req, res, next) {
  const started = process.hrtime.bigint();
  res.once('finish', () => runtime.response(res.statusCode, Number(process.hrtime.bigint() - started) / 1e6));
  res.once('close', () => {
    if (!res.writableFinished) runtime.response(null);
  });
  next();
}
