import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Inspect the actual Git index. Never print matching lines or secret values.
const git = (args, input) => execFileSync('git', args, { input, maxBuffer: 64 * 1024 * 1024 });
const paths = git(['ls-files', '--cached', '-z']).toString().split('\0').filter(Boolean);
if (paths.some(path => /[\r\n]/.test(path))) throw new Error('Unexpected newline in staged filename');
const blobs = git(['cat-file', '--batch'], paths.map(path => ':' + path + '\n').join(''));
let offset = 0;
const secrets = new Set();
for (const file of ['.env', 'backend/.env', 'frontend/.env']) {
  if (!existsSync(file)) continue;
  for (const [key, value] of Object.entries(parseEnv(readFileSync(file, 'utf8')))) {
    if (value.length >= 8 && (/(?:SECRET|PASSWORD|API_KEY|PRIVATE_KEY|ACCESS_TOKEN)$/.test(key) ||
        /:\/\/[^/\s]+@/.test(value))) secrets.add(value);
  }
}
const sensitivePath = /(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|\.netrc|\.envrc|credentials.*\.json|.*\.(?:p12|key|pem|pfx|bson|dump|sqlite|db)|(?:secrets|node_modules|uploads|dist|\.aws|\.ssh)\/.*)$/i;
const credential = /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:mongodb(?:\+srv)?|https?):\/\/[^/\s:@]+:[^/\s@]+@|AIza[\w-]{35}|gh[pousr]_\w{30,}|github_pat_[\w]{40,}|(?:AKIA|ASIA)[A-Z0-9]{16}|sk-(?:proj-)?[\w-]{32,}/;
const blocked = [];
for (const path of paths) {
  const end = blobs.indexOf(10, offset);
  const [, type, size] = blobs.toString('utf8', offset, end).split(' ');
  if (type !== 'blob' || !/^\d+$/.test(size)) throw new Error('Cannot inspect staged file');
  const content = blobs.subarray(end + 1, end + 1 + Number(size));
  offset = end + 2 + Number(size);
  const template = /^(?:backend|frontend)\/\.env\.example$/.test(path);
  if (!template && sensitivePath.test(path)) {
    blocked.push(path);
    continue;
  }
  if ([...secrets].some(value => content.includes(value)) ||
      (!content.includes(0) && credential.test(content.toString()))) blocked.push(path);
}
if (blocked.length) {
  console.error('Review these staged paths before committing:', blocked.join(', '));
  process.exitCode = 1;
} else {
  console.log('Checked ' + paths.length + ' staged files for sensitive paths and credential patterns.');
}
