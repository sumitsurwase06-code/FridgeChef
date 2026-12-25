import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const widths = [[320, 568], [375, 812], [768, 1024], [1360, 950]];
const folder = resolve('ui-audit');
const rows = [];
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

async function checkAccessibility(page) {
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations'],
    });
    return result.violations.map(({ id, impact, helpUrl, nodes }) => ({
      id, impact, helpUrl,
      nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    }));
  });
}

// Review hints only. Small targets, for example, may have adequate surrounding space.
function inspect() {
  const visible = node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
  const all = selector => [...document.querySelectorAll(selector)].filter(visible);
  const controls = all('button, a[href], input, textarea, select, summary, [role="button"]');
  const label = node => node.getAttribute('aria-label') || node.getAttribute('aria-labelledby') ||
    node.innerText?.trim() || node.labels?.[0]?.innerText.trim() || node.title || node.querySelector('img')?.alt;
  const describe = node => (label(node) || node.placeholder || node.tagName).slice(0, 44);
  const small = controls.filter(node => {
    const rect = node.getBoundingClientRect();
    return (rect.width < 24 || rect.height < 24) && rect.width > 1 && rect.height > 1;
  });
  const unnamed = controls.filter(node => !label(node));
  const outside = controls.filter(node => {
    const rect = node.getBoundingClientRect();
    return rect.right > innerWidth + 1 || rect.left < -1;
  });
  return {
    title: document.title, headings: all('h1').map(node => node.innerText),
    height: document.documentElement.scrollHeight,
    overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
    controls: controls.length, small: small.map(describe), unnamed: unnamed.map(describe),
    outside: outside.map(describe), missingAlt: all('img:not([alt])').length,
  };
}

export async function capture(page, name) {
  await mkdir(folder, { recursive: true });
  if (name.startsWith('onboarding-')) {
    const steps = ['Choose your diet', 'Preferred Cuisines', 'Allergies & Exclusions', 'Cooking Preferences', 'Review & Confirm'];
    await page.getByRole('heading', { level: 1, name: new RegExp(steps[Number(name.at(-1)) - 1], 'i') }).waitFor();
    await page.waitForFunction(() => {
      for (let node = document.querySelector('h1'); node; node = node.parentElement) {
        if (Number(getComputedStyle(node).opacity) < 0.99) return false;
      }
      return true;
    });
  }
  if (name === 'admin-users') await page.getByText('Loading accounts...').waitFor({ state: 'hidden' });
  const original = page.viewportSize();
  const position = await page.evaluate(() => [scrollX, scrollY]);
  try {
    for (const [width, height] of widths) {
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
      const file = name + '-' + width + '.jpg';
      await page.screenshot({ path: resolve(folder, file), quality: 78, animations: 'disabled' });
      const info = await page.evaluate(inspect);
      if (width === 375 || width === 1360) {
        info.accessibility = await checkAccessibility(page);
        if (info.accessibility.length) console.log('AXE', name, width, info.accessibility.map(v => v.id).join(', '));
      }
      rows.push({ name, width, file, ...info });
      console.log('AUDIT', name, width, 'overflow', info.overflow, 'small', info.small.length, 'unnamed', info.unnamed.length);
    }
    await writeFile(resolve(folder, 'results.json'), JSON.stringify(rows, null, 2));
  } finally {
    await page.setViewportSize(original);
    await page.evaluate(([left, top]) => window.scrollTo({ left, top, behavior: 'instant' }), position);
  }
}

export async function visit(page, path, name, selector) {
  await page.goto(path);
  await page.locator(selector).first().waitFor();
  await page.waitForLoadState('networkidle');
  assert.equal(new URL(page.url()).pathname, path);
  await capture(page, name);
}

export async function finish() {
  const names = new Set(rows.map(row => row.name));
  assert.equal(names.size, 40, 'Expected every audited state');
  for (const name of names) assert.deepEqual(rows.filter(row => row.name === name).map(row => row.width), widths.map(([width]) => width));
  const cards = rows.map(row => {
    const flags = [row.accessibility?.length && row.accessibility.length + " accessibility issues", row.overflow && row.overflow + 'px overflow', row.small.length && row.small.length + ' small',
      row.unnamed.length && row.unnamed.length + ' name checks', row.headings.length !== 1 && row.headings.length + ' H1s'].filter(Boolean);
    return '<article data-width="' + row.width + '"><a href="' + row.file + '"><img loading="lazy" src="' + row.file +
      '" alt="' + row.name + ' ' + row.width + '"></a><h2>' + row.name + ' / ' + row.width + 'px</h2><p>' +
      (flags.join(' &middot; ') || 'No automatic flags') + '</p></article>';
  });
  await writeFile(resolve(folder, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>FridgeChef UI audit</title>
<style>body{background:#101016;color:white;font:16px system-ui;margin:4%}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:20px}
article{background:#1c1d25;border-radius:18px;padding:16px}img{width:100%;height:320px;object-fit:contain}
h2{font-size:17px}p{color:#ffda45}select{padding:10px;margin:0 0 24px 10px}</style>
<h1>FridgeChef UI audit</h1><p>${names.size} views / ${rows.length} captures</p>
<label>Viewport<select><option value="">All widths</option><option>320</option><option>375</option><option>768</option><option>1360</option></select></label>
<main>${cards.join('')}</main><script>document.querySelector('select').onchange = e => {
for(const card of document.querySelectorAll('article')) card.hidden = !!e.target.value && e.target.value !== card.dataset.width;
}</script></html>`);
  assert.deepEqual(rows.filter(row => row.overflow > 0).map(row => row.file), [], 'Horizontal page overflow');
  assert.deepEqual(rows.filter(row => row.missingAlt).map(row => row.file), [], 'Images missing alt attributes');
  const scanned = rows.filter(row => row.accessibility);
  assert.equal(scanned.length, names.size * 2);
  assert.deepEqual(scanned.flatMap(row => row.accessibility.map(issue => row.file + ' ' + issue.id)), [],
    'Accessibility violations. Inspect ui-audit/results.json for affected elements.');
  console.log('PASS axe accessibility checks', scanned.length, 'views');
  console.log('PASS UI audit', rows.length, 'captures in', folder);
}
