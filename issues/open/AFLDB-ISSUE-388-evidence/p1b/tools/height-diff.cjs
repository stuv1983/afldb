'use strict';
// Which elements differ in height between two servers on one signed-in page (loopback only). Uses the capture spec's
// saved Playwright admin state; prints nothing secret. Usage: node height-diff.cjs <repo> <state.json> <path> <width> <urlA> <urlB>
const path = require('node:path');
const { createRequire } = require('node:module');
const [repo, state, route, width, urlA, urlB] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
async function snap(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: Number(width), height: 844 }, storageState: state });
  await ctx.route('**/*', (r) => { const h = new URL(r.request().url()).hostname; return h === '127.0.0.1' || h === 'localhost' ? r.continue() : r.abort(); });
  const page = await ctx.newPage();
  const resp = await page.goto(url + route, { waitUntil: 'networkidle' });
  const out = await page.evaluate(async () => {
    await document.fonts.ready;
    const rows = [];
    const walk = (el, p, depth) => {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      rows.push({ p, h: Math.round(r.height * 100) / 100, tag: el.tagName.toLowerCase(), cls: String(el.className || '').slice(0, 40),
        font: `${cs.fontFamily.split(',')[0]} ${cs.fontWeight} ${cs.fontSize}`, text: (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) ? el.textContent.trim().slice(0, 50) : '' });
      if (depth < 40) [...el.children].forEach((c, i) => walk(c, `${p}/${i}`, depth + 1));
    };
    walk(document.body, 'body', 0);
    return { rows, loaded: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}|${f.style}`))].sort() };
  });
  await ctx.close();
  return { status: resp && resp.status(), ...out };
}
(async () => {
  const browser = await chromium.launch();
  const a = await snap(browser, urlA); const b = await snap(browser, urlB);
  await browser.close();
  console.log('status', a.status, b.status, 'rows', a.rows.length, b.rows.length);
  console.log('loaded A', a.loaded.join('; ')); console.log('loaded B', b.loaded.join('; '));
  const bm = new Map(b.rows.map((r) => [r.p, r]));
  const diffs = a.rows.filter((r) => bm.has(r.p) && (bm.get(r.p).h !== r.h || bm.get(r.p).tag !== r.tag));
  // deepest differing elements whose children do not differ
  const leaf = diffs.filter((d) => !diffs.some((e) => e.p.startsWith(`${d.p}/`)));
  for (const d of leaf.slice(0, 15)) { const o = bm.get(d.p); console.log(d.p, d.tag, d.cls, '|', d.h, 'vs', o.h, o.tag, '|', d.font, '|', o.font, '|', JSON.stringify(d.text), JSON.stringify(o.text)); }
  console.log('differing rows', diffs.length, 'leaf', leaf.length, 'only-in-A', a.rows.filter((r) => !bm.has(r.p)).length);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
