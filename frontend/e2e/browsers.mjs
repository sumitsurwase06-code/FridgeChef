import { chromium, firefox, webkit } from 'playwright-core';

const engines = new Map([
  ['chrome', chromium], ['msedge', chromium], ['firefox', firefox], ['webkit', webkit],
]);

export function browserNames(args) {
  const names = args.length ? [...new Set(args)] : [...engines.keys()];
  for (const name of names) {
    if (!engines.has(name)) throw new Error('Unknown browser ' + name);
  }
  return names;
}

export function launchBrowser(name, fakeCamera = false) {
  const engine = engines.get(name);
  if (!engine) throw new Error('Unknown browser ' + name);
  return engine.launch(engine === chromium ? {
    channel: name,
    args: fakeCamera ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] : [],
  } : {});
}
