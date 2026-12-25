import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const task = process.argv.includes('--ai') ? ['--prefix', 'backend', 'run', 'test:ai'] : ['run', 'test:backend'];
const result = spawnSync(process.execPath, [process.env.npm_execpath, ...task], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/fridgechef_test',
    JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
    GEMINI_API_KEY: '',
    ACCOUNT_MONGO_TEST: '1',
    PANTRY_MONGO_TEST: '1',
    RECIPE_MONGO_TEST: '1',
    NUTRITION_MONGO_TEST: '1',
  },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
