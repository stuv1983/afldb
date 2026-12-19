// deploy | S5b H4 theme and AFLW context frames across builds
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5b(a) check 2 (ISSUE-401): ONE loopback server of one build (started behind fault-proxy.cjs so the error frame can be forced), kit browser contexts
// (lib-telemetry.cjs kitContext: beta cookie in memory, /api/health-event answered 204 locally and recorded, /search?q= aborted). Writes nothing to any database.
// Frames: error (proxy refuse, /aflw/clubs), route-level notFound() (/players/zz-no-such-player-sf, /aflw/players/zz-no-such), unmatched (/zz-not-a-page-sf, /aflw/zz-not-a-page).
// Themes: stored dark (OS emulated LIGHT), stored light (OS emulated DARK), none + OS dark, none + OS light. Widths 360, 390, 1440 (WIDTHS env overrides, e.g. 390,1440).
// Per frame: final data-theme, html attributes, computed body background and its luminance with the verdict against the expectation, every nav with its aria-current links,
// h1, the "AFLW home" link, the Tab order from the top of the document to the actions (each stop: :focus-visible and computed outline / box-shadow), console classes, page errors,
// swallowed beacons. A PNG for a representative subset (390: stored dark and stored light; 1440: stored dark and none+OS light).
// Usage: node s5b-theme.cjs <label> <workspace> <base-url> <proxy-control-file> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [label, ws, base, control, out] = process.argv.slice(2);
if (!label || !ws || !base || !control || !out) { console.error('usage: node s5b-theme.cjs <label> <workspace> <base-url> <control-file> <out-dir>'); process.exit(4); }
const repo = path.join(ws, 'repo');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTHS = (process.env.WIDTHS || '360,390,1440').split(',').map(Number);
const FRAMES = [
  { key: 'error-aflw-clubs', route: '/aflw/clubs', fault: true, aflw: true },
  { key: 'nf-player', route: '/players/zz-no-such-player-sf', aflw: false },
  { key: 'nf-aflw-player', route: '/aflw/players/zz-no-such', aflw: true },
  { key: 'unmatched', route: '/zz-not-a-page-sf', aflw: false },
  { key: 'unmatched-aflw', route: '/aflw/zz-not-a-page', aflw: true, settle: 2500 },
];
const THEMES = [
  { key: 'stored-dark', stored: 'dark', os: 'light', expect: 'dark' },
  { key: 'stored-light', stored: 'light', os: 'dark', expect: 'light' },
  { key: 'none-osdark', stored: null, os: 'dark', expect: 'dark' },
  { key: 'none-oslight', stored: null, os: 'light', expect: 'light' },
];
const PNG = (w, t) => (w === 390 && (t === 'stored-dark' || t === 'stored-light')) || (w === 1440 && (t === 'stored-dark' || t === 'none-oslight'));

async function setMode(mode) {
  fs.writeFileSync(control, `${mode}\n`);
  for (let i = 0; i < 40; i += 1) {
    try { if (JSON.parse(fs.readFileSync(`${control}.stats.json`, 'utf8')).mode === mode) break; } catch { /* not yet */ }
    await sleep(100);
  }
  await sleep(400);
}

const snapshot = () => {
  const attrs = Object.fromEntries([...document.documentElement.attributes].map((a) => [a.name, a.value]));
  const navs = [...document.querySelectorAll('nav')].map((n) => ({
    label: n.getAttribute('aria-label') || n.className || null,
    links: [...n.querySelectorAll('a')].map((a) => `${a.getAttribute('href')}${a.getAttribute('aria-current') ? ` [${a.getAttribute('aria-current')}]` : ''}`),
  }));
  const h1s = [...document.querySelectorAll('h1')].map((h) => h.textContent.trim());
  const empty = document.querySelector('.empty');
  const acts = [...document.querySelectorAll('a,button')].filter((e) => /^(Try again|Search AFLDB|AFLW home)$/.test((e.textContent || '').trim())).map((e) => `${e.tagName.toLowerCase()}:${(e.textContent || '').trim()}${e.getAttribute('href') ? `->${e.getAttribute('href')}` : ''}`);
  const cs = getComputedStyle(document.body);
  const m = cs.backgroundColor.match(/[\d.]+/g) || [];
  const [r, g, b] = m.map(Number);
  const luma = Math.round(((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * 1000) / 1000;
  const rootBg = getComputedStyle(document.documentElement).backgroundColor;
  return {
    dataTheme: attrs['data-theme'] || null, htmlAttrs: attrs, title: document.title, bodyBg: cs.backgroundColor, rootBg, luma, bodyColor: cs.color, colorScheme: cs.colorScheme,
    prefersDark: matchMedia('(prefers-color-scheme: dark)').matches, navs, h1: h1s, boundaryText: empty ? empty.innerText.replace(/\s+/g, ' ').slice(0, 200) : null, actions: acts,
    aflwHome: acts.some((a) => /AFLW home/.test(a)), scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
  };
};

const focusStop = () => {
  const e = document.activeElement; if (!e || e === document.body) return { tag: 'body' };
  const cs = getComputedStyle(e);
  const ow = parseFloat(cs.outlineWidth) || 0;
  let fv = null; try { fv = e.matches(':focus-visible'); } catch { /* old */ }
  const name = ((e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ')).slice(0, 28);
  return { tag: e.tagName.toLowerCase(), name, href: e.getAttribute('href'), fv, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`, shadow: cs.boxShadow === 'none' ? null : cs.boxShadow.slice(0, 40),
    ring: fv === true && ((cs.outlineStyle !== 'none' && ow > 0) || cs.boxShadow !== 'none') };
};

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  fs.mkdirSync(path.join(out, 'frames-h4'), { recursive: true });
  const browser = await chromium.launch();
  const results = []; const txt = []; const classes = {};
  const say = (l) => { txt.push(l); console.log(l); };
  let mode = null;
  for (const fr of FRAMES) for (const th of THEMES) for (const width of WIDTHS) {
    if (process.env.ONLY && !new RegExp(process.env.ONLY).test(`${label}-${fr.key}-${width}-${th.key}`)) continue;
    const want = fr.fault ? 'refuse' : 'forward';
    if (mode !== want) { await setMode(want); mode = want; }
    const id = `${label}-${fr.key}-${width}-${th.key}`;
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 }, colorScheme: th.os });
    if (th.stored) await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* ignore */ } }, th.stored);
    const page = await ctx.newPage();
    const cons = []; const perrs = [];
    page.on('console', (m) => { const k = `${m.type()}: ${m.text().replace(/https?:\/\/(127\.0\.0\.1|localhost):\d+/g, '<origin>').replace(/\d{6,}/g, 'N').slice(0, 90)}`; cons.push(k); classes[k] = (classes[k] || 0) + 1; });
    page.on('pageerror', (e) => perrs.push(String(e && e.message).slice(0, 160)));
    const f = { id, label, frame: fr.key, route: fr.route, width, theme: th.key };
    try {
      let resp = null; f.gotoAttempts = 0;
      for (; f.gotoAttempts < 3 && !resp; ) { f.gotoAttempts += 1; try { resp = await page.goto(base + fr.route, { waitUntil: 'load', timeout: f.gotoAttempts === 1 ? 30000 : 60000 }); } catch (e) { f.gotoError = String(e && e.message).slice(0, 60); if (f.gotoAttempts >= 3) throw e; } }
      f.status = resp ? resp.status() : null;
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await sleep(1500 + (fr.settle || 0));
      f.dom = await page.evaluate(snapshot);
      f.verdict = { expectTheme: th.expect, themeOk: (f.dom.luma < 0.35 ? 'dark' : 'light') === th.expect, dataThemeOk: th.stored ? f.dom.dataTheme === th.stored : f.dom.dataTheme === null };
      // Tab order from the top
      await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
      const stops = [];
      for (let k = 0; k < 30; k += 1) {
        await page.keyboard.press('Tab');
        const s = await page.evaluate(focusStop); stops.push(s);
        const names = stops.map((x) => x.name || '');
        const required = fr.fault ? ['Try again', 'Search AFLDB'] : ['Search AFLDB', ...(f.dom.aflwHome ? ['AFLW home'] : [])];
        if (required.every((n) => names.includes(n))) break;
      }
      f.tab = { stops: stops.map((s, i) => `${i + 1}:${s.tag}:${s.name || ''}${s.fv ? ' fv' : ''}${s.ring ? ' ring' : ''}`), actionStops: stops.map((s, i) => ({ i: i + 1, ...s })).filter((s) => /^(Try again|Search AFLDB|AFLW home)$/.test(s.name || '')) };
      f.tab.actionsAllRing = f.tab.actionStops.length > 0 && f.tab.actionStops.every((s) => s.ring);
      f.tab.actionsFound = f.tab.actionStops.map((s) => s.name);
      f.beacons = ctx.kitBeacons.map((b) => (b.body && b.body.eventType ? `${b.body.eventType}${b.body.detail ? ` ${String(b.body.detail).slice(0, 40)}` : ''}` : String(b.body).slice(0, 40)));
      f.console = cons; f.pageErrors = perrs;
      if (PNG(width, th.key)) { await page.screenshot({ path: path.join(out, 'frames-h4', `${id}.png`), fullPage: true }); f.png = `${id}.png`; }
      const nav = (f.dom.navs.find((n) => n.links.some((l) => /aria|current|\[page\]/.test(l))) || f.dom.navs[0] || { links: [] });
      say(`${id}: status ${f.status} data-theme ${f.dom.dataTheme} bg ${f.dom.bodyBg} luma ${f.dom.luma} (expect ${th.expect}: ${f.verdict.themeOk ? 'OK' : 'WRONG'}; data-theme ${f.verdict.dataThemeOk ? 'OK' : 'MISMATCH'}) h1 ${JSON.stringify(f.dom.h1)} aflwHome ${f.dom.aflwHome} current [${f.dom.navs.flatMap((n) => n.links.filter((l) => /\[/.test(l))).join(', ')}] actions ${JSON.stringify(f.dom.actions)} tabRing ${f.tab.actionsAllRing} (${f.tab.actionsFound.join('|')}) console ${cons.length} perr ${perrs.length} beacons ${JSON.stringify(f.beacons)} navs ${f.dom.navs.length} firstNavLinks ${JSON.stringify(nav.links.slice(0, 4))}`);
    } catch (e) { f.error = String(e && e.message).slice(0, 200); say(`${id}: ERROR ${f.error}`); }
    results.push(f);
    await ctx.close();
  }
  await setMode('forward');
  await browser.close();
  fs.writeFileSync(path.join(out, `s5b-theme-${label}${process.env.ONLY ? "-only" : ""}.json`), JSON.stringify({ label, base, widths: WIDTHS, at: new Date().toISOString(), consoleClasses: classes, results }, null, 1));
  fs.writeFileSync(path.join(out, `s5b-theme-${label}${process.env.ONLY ? "-only" : ""}.txt`), `${txt.join('\n')}\n`);
  console.log(`DONE ${label}: ${results.length} frames`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
