import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const root = name => ['run', name];
const frontend = name => ['--prefix', 'frontend', 'run', name];
const checks = [
  ['Git index credential scan', null],
  ['Nutrition reference data', root('check:nutrition')],
  ['Backend lint and tests including simulated AI', root('verify:backend')],
  ['API integration', root('verify:integration')],
  ['Frontend lint', frontend('lint')],
  ['Frontend tests', frontend('test')],
  ['Production build', root('build')],
  ['Bundle metrics', frontend('metrics'), true],
  ['Frontend performance', frontend('test:performance'), true],
  ['Offline and PWA', frontend('test:pwa'), true],
  ['Landing page', frontend('test:landing'), true],
  ['Public browser checks', frontend('test:browsers'), true],
  ['Pantry', root('test:pantry')],
  ['UI audit', root('audit:ui')],
  ['Cross-browser journeys', root('verify:browsers')],
  ['Feedback workflow', root('verify:uat')],
  ['Backend performance', root('verify:performance')],
  ['Recovery drill', root('verify:recovery')],
];

function git(...args) {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : null;
}
const snapshot = () => ({
  commit: git('rev-parse', 'HEAD'),
  clean: git('status', '--porcelain') === '',
});
const report = {
  started: new Date().toISOString(), source: snapshot(), node: process.version,
  platform: process.platform, automation: 'incomplete', release: 'hold',
  results: checks.map(([name]) => ({ name, status: 'pending' })),
};
mkdirSync('release-results', { recursive: true });
function save() {
  writeFileSync('release-results/latest.json', JSON.stringify(report, null, 2) + '\n');
}
save();
let built = false;
for (const [i, [name, args, needsBuild]] of checks.entries()) {
  const row = report.results[i];
  if (needsBuild && !built) {
    row.status = 'blocked';
    save();
    continue;
  }
  console.log('\nChecking ' + name);
  const start = Date.now();
  const result = spawnSync(process.execPath, args ? [process.env.npm_execpath, ...args] :
    ['scripts/check-secrets.mjs'], { stdio: 'inherit', env: { ...process.env, GEMINI_API_KEY: '' } });
  row.seconds = Math.round((Date.now() - start) / 100) / 10;
  row.exitCode = result.status;
  row.status = result.status === 0 ? 'passed' : 'failed';
  if (args?.[1] === 'build') built = row.status === 'passed';
  save();
  if (result.signal || result.error) break;
}
report.finished = new Date().toISOString();
report.endSource = snapshot();
const passed = report.results.every(row => row.status === 'passed');
report.automation = passed ? 'passed' : 'failed';
const candidate = report.source.clean && report.endSource.clean && report.source.commit &&
  report.source.commit === report.endSource.commit;
if (passed && candidate) report.release = 'awaiting manual review';
save();
console.table(report.results);
console.log('Release decision — ' + report.release + '. See docs/release-verification.md');
if (!candidate) console.warn('A clean, unchanged Git commit is required for release evidence.');
if (!passed || !candidate) process.exitCode = 1;
