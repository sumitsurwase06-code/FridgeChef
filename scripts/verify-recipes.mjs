import { spawnSync } from 'node:child_process';

// Reuse npm's JS entry point so the same command works on Windows and Unix.
for (const task of ['lint', 'test:backend', 'test:frontend', 'build', 'test:pantry']) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', task], {
    stdio: 'inherit',
    env: { ...process.env, ACCOUNT_MONGO_TEST: '1', RECIPE_MONGO_TEST: '1', PANTRY_MONGO_TEST: '1', NUTRITION_MONGO_TEST: '1' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('PASS Phase 6 recipe verification');
