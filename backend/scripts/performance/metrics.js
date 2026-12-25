export function distribution(samples) {
  if (!samples.length) throw new Error('Missing timing samples');
  const sorted = [...samples].sort((a, b) => a - b);
  const percentile = fraction => Number(sorted[Math.ceil(fraction * sorted.length) - 1].toFixed(2));
  return { count: sorted.length, p50Ms: percentile(0.5), p95Ms: percentile(0.95),
    p99Ms: percentile(0.99), maxMs: percentile(1) };
}

export function summarize(samples, elapsedMs) {
  const routes = {};
  for (const name of new Set(samples.map(row => row.name))) {
    const rows = samples.filter(row => row.name === name);
    routes[name] = { ...distribution(rows.map(row => row.ms)), failures: rows.filter(row => row.error).length };
  }
  const errors = {};
  for (const { error } of samples) {
    if (error) errors[error] = (errors[error] || 0) + 1;
  }
  const failures = Object.values(errors).reduce((a, b) => a + b, 0);
  return {
    ...distribution(samples.map(row => row.ms)), elapsedMs: Math.round(elapsedMs),
    successfulPerSecond: Number(((samples.length - failures) * 1000 / elapsedMs).toFixed(2)),
    failures, errors, routes,
  };
}
