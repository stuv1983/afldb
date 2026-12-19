// deploy | Measures console tray footer and frames for hall of fame and seasons
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5b(b) worker H5, on ONE loopback server (kit context; /search?q= and /api/search/* aborted and recorded; nothing is typed). Chromium only.
//   console   cold load of each page at 390 and 1440: console errors/warnings, pageerrors, response codes >= 400, React #418/#423/#425 flags (check 6)
//   footer    exact text of the third footer line at 390 and 1440 (ISSUE-395); lines holding an address are never recorded
//   hof       /hall-of-fame?q=zzzz-no-match and /hall-of-fame at 390 and 1440 (403-1)
//   grid      /grid-solver at 360 and 1440: what renders for an anonymous reader, label gap and accessible names; a SYNTHETIC label probe when nothing renders (403-2)
//   seasons   /aflw/seasons premier cells at 390 and 1440, light and dark (403-4)
//   tray      (label sd only) grid columns at 1024 and 1440 on AFLW and AFL pages; compare selection across soft navigation both ways (403-3, check 5)
// Usage: node probe-h5-checks.cjs <repo> <base-url 127.0.0.1:389x> <label cand|fr|sd|ca> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, base, label, out] = process.argv.slice(2);
if (!repo || !base || !label || !out) { console.error('usage: node probe-h5-checks.cjs <repo> <base-url> <label> <out-dir>'); process.exit(4); }
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = path.join(out, 'frames'); const aborted = []; const kitAbortedAll = []; const lines = []; const R = {};
const say = (l) => { lines.push(l); console.log(l); };
const NOT_FOUND_TEXT = 'Statistics that were not recorded are shown as “—”, “n/r” or “not rec.”, depending on the site design. A zero means the statistic was recorded and the result was zero.';

async function open(browser, route, { width, height = 900, theme = 'light', console: rec = null } = {}) {
  const ctx = await kitContext(browser, repo, base, { viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce' });
  await ctx.route(/\/api\/(search|suggest)|autocomplete/, (rt) => { aborted.push(rt.request().url().replace(/\?.*$/, '?<redacted>')); return rt.abort('blockedbyclient'); });
  if (theme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
  const origClose = ctx.close.bind(ctx); ctx.close = async () => { for (const u of ctx.kitAborted) kitAbortedAll.push(u.replace(/q=[^&]*/g, 'q=<redacted>')); return origClose(); };
  const page = await ctx.newPage(); const bad = [];
  if (rec) {
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') rec.push({ type: m.type(), text: m.text().slice(0, 260) }); });
    page.on('pageerror', (e) => rec.push({ type: 'pageerror', text: String(e.message).slice(0, 260) }));
  }
  page.on('response', (res) => { if (res.status() >= 400) bad.push(`${res.status()} ${new URL(res.url()).pathname}`); });
  const res = await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready); await sleep(1500);
  return { ctx, page, status: res ? res.status() : null, bad, finalPath: new URL(page.url()).pathname + new URL(page.url()).search.replace(/q=[^&]*/, 'q=<redacted>') };
}
const slug = (s) => s.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
const png = (page, name, opts = {}) => page.screenshot({ path: path.join(frames, `${name}.png`), ...opts });
const cls = (t) => (/#418\b|Hydration failed/i.test(t) ? 'react418' : /#423\b/.test(t) ? 'react423' : /#425\b/.test(t) ? 'react425' : /Failed to load resource/.test(t) ? 'resource' : 'other');

// ---- console ----
async function consoleCheck(browser) {
  const pages = ['/', '/search', '/aflw', '/players', '/hall-of-fame', '/aflw/players', '/aflw/seasons', '/aflw/clubs', '/aflw/venues']; R.console = [];
  for (const route of pages) for (const width of [390, 1440]) {
    const rec = []; const o = await open(browser, route, { width, console: rec });
    const e = { route, width, status: o.status, errors: rec.length, react418: 0, react423: 0, react425: 0, resource: 0, other: 0, bad: o.bad.slice(0, 5), samples: [], resourceText: [], kitAborted: 0 };
    for (const m of rec) { const c = cls(m.text); e[c] += 1; if (c !== 'resource' && e.samples.length < 3) e.samples.push(`${m.type}:${m.text.slice(0, 120)}`); if (c === 'resource' && e.resourceText.length < 2) e.resourceText.push(m.text.slice(0, 120)); }
    e.kitAborted = o.ctx.kitAborted.length; e.kitAbortedUrls = o.ctx.kitAborted.slice(0, 3).map((u) => u.replace(/q=[^&]*/g, 'q=<redacted>'));
    R.console.push(e); say(`console ${label} ${route} ${width}: status ${e.status} messages ${e.errors} react418 ${e.react418} react423 ${e.react423} react425 ${e.react425} resource ${e.resource} other ${e.other} bad ${JSON.stringify(e.bad)} kit-aborted-requests ${e.kitAborted} ${e.kitAborted ? JSON.stringify(e.kitAbortedUrls) : ''} ${e.resource ? JSON.stringify(e.resourceText) : ''} ${e.samples.length ? JSON.stringify(e.samples) : ''}`);
    if (route === '/players' || route === '/aflw') await png(o.page, `console-${label}-${slug(route)}-${width}`);
    await o.ctx.close();
  }
}

// ---- form stacking rule (Classic-only V-03) ----
async function stackCheck(browser) {
  R.stack = [];
  for (const route of ['/', '/search', '/aflw']) for (const width of [360, 390, 430]) {
    const o = await open(browser, route, { width });
    const f = await o.page.evaluate(() => [...document.querySelectorAll('form.search-box-form, form[action="/search"]')].map((form) => { const inp = form.querySelector('input[type=search]'); const btn = form.querySelector('button'); const ir = inp.getBoundingClientRect(); const br = btn ? btn.getBoundingClientRect() : null; const cs = getComputedStyle(form); return { cls: form.className, inDesign: !!form.closest('.ds-root'), matchesClassicStackRule: form.matches('.search-form.search-box-form:not(.ds-root .search-form)'), flexDirection: cs.flexDirection, flexWrap: cs.flexWrap, input: [ir.left, ir.top, ir.width, ir.height].map((n) => Math.round(n * 10) / 10), button: br ? [br.left, br.top, br.width, br.height].map((n) => Math.round(n * 10) / 10) : null, buttonBelowInput: br ? br.top >= ir.bottom - 1 : null }; }));
    R.stack.push({ route, width, forms: f }); say(`stack ${label} ${route} ${width}: ${JSON.stringify(f)}`); await png(o.page, `stack-${label}-${slug(route)}-${width}`); await o.ctx.close();
  }
}

// ---- footer ----
async function footerCheck(browser) {
  R.footer = [];
  for (const width of [390, 1440]) {
    const o = await open(browser, '/about', { width });
    const f = await o.page.evaluate(() => {
      const foot = [...document.querySelectorAll('footer')].pop(); if (!foot) return { found: false };
      const lines = [...foot.querySelectorAll('p')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter((t) => t && !/^Contact:/.test(t));
      const hit = lines.findIndex((t) => t.startsWith('Statistics that were not recorded'));
      const r = foot.getBoundingClientRect(); const doc = document.documentElement;
      return { found: true, lineCount: lines.length, hitIndex: hit, third: lines[2] || null, hitText: hit >= 0 ? lines[hit] : null, footerClientWidth: foot.clientWidth, footerScrollWidth: foot.scrollWidth, pageOverflows: doc.scrollWidth > innerWidth + 1, footerRect: [Math.round(r.left), Math.round(r.width)] };
    });
    const exact = f.found && f.hitText === NOT_FOUND_TEXT; const e = { width, ...f, equalsExpected: exact, thirdEqualsExpected: f.third === NOT_FOUND_TEXT };
    R.footer.push(e); say(`footer ${label} ${width}: lines ${f.lineCount} third-line index ${f.hitIndex} third equals expected ${e.thirdEqualsExpected}; footer overflow ${f.footerScrollWidth > f.footerClientWidth} page overflow ${f.pageOverflows}; text: ${f.hitText}`);
    await o.page.locator('footer').last().scrollIntoViewIfNeeded(); await png(o.page, `footer-${label}-${width}`); await o.ctx.close();
  }
}

// ---- hall of fame ----
const hofInfo = () => {
  const t = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();
  const tables = [...document.querySelectorAll('main table')];
  const clears = [...document.querySelectorAll('main a')].filter((a) => /clear all filters/i.test(t(a))).map((a) => ({ text: t(a), href: a.getAttribute('href') }));
  const empty = [...document.querySelectorAll('main *')].filter((e) => e.children.length === 0 && /No inductees/i.test(t(e))).map(t);
  return { h1: t(document.querySelector('h1') || document.body).slice(0, 60), headings: [...document.querySelectorAll('main h2, main h3')].map(t).slice(0, 8), tables: tables.length, tablesWithoutRows: tables.filter((x) => x.querySelectorAll('tbody tr').length === 0).length, rows: tables.reduce((n, x) => n + x.querySelectorAll('tbody tr').length, 0), emptyMessages: empty, clears };
};
async function hofCheck(browser) {
  R.hof = [];
  for (const [route, tag] of [['/hall-of-fame?q=zzzz-no-match', 'nomatch'], ['/hall-of-fame', 'unfiltered']]) for (const width of [390, 1440]) {
    const o = await open(browser, route, { width }); const info = await o.page.evaluate(hofInfo);
    R.hof.push({ route: route.replace(/q=.*/, 'q=<no-match>'), tag, width, status: o.status, ...info });
    say(`hof ${label} ${tag} ${width}: status ${o.status} tables ${info.tables} withoutRows ${info.tablesWithoutRows} rows ${info.rows} headings ${JSON.stringify(info.headings)} empty ${JSON.stringify(info.emptyMessages)} clear ${JSON.stringify(info.clears)}`);
    await png(o.page, `hof-${label}-${tag}-${width}`); await o.ctx.close();
  }
}

// ---- grid solver ----
const gridInfo = () => {
  const t = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();
  const labels = [...document.querySelectorAll('label.grid-solver-field')];
  return {
    h1: t(document.querySelector('h1') || document.body).slice(0, 60), mainText: t(document.querySelector('main') || document.body).slice(0, 120), labels: labels.length,
    rows: labels.slice(0, 12).map((l) => {
      const ctl = l.querySelector('input, select, textarea'); const clone = l.cloneNode(true); clone.querySelectorAll('input, select, textarea, option').forEach((n) => n.remove());
      const node = [...l.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); let textBottom = null;
      if (node) { const rg = document.createRange(); rg.selectNodeContents(node); textBottom = rg.getBoundingClientRect().bottom; }
      const cs = getComputedStyle(l); const cr = ctl ? ctl.getBoundingClientRect() : null;
      return { name: t(clone), control: ctl ? ctl.tagName : null, display: cs.display, flexDirection: cs.flexDirection, gap: cs.rowGap, gapPx: cr && textBottom !== null ? Math.round((cr.top - textBottom) * 10) / 10 : null, ownAriaLabel: ctl ? ctl.getAttribute('aria-label') : null, labelsLinked: ctl ? ctl.labels.length : 0 };
    }),
  };
};
async function gridCheck(browser) {
  R.grid = [];
  for (const width of [360, 1440]) {
    const o = await open(browser, '/grid-solver', { width }); const info = await o.page.evaluate(gridInfo);
    const e = { width, status: o.status, finalPath: o.finalPath, ...info };
    if (info.labels === 0) {
      e.synthetic = await o.page.evaluate(() => {
        const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:8px;top:8px;width:300px;background:var(--bg,#fff);z-index:99999;padding:8px'; host.innerHTML = '<label class="grid-solver-field">Games<input type="number" value="50"></label><label class="grid-solver-field">Rank answers by<select><option>Games</option></select></label>';
        document.body.appendChild(host);
        const out = [...host.querySelectorAll('label')].map((l) => { const ctl = l.querySelector('input, select'); const rg = document.createRange(); rg.selectNodeContents([...l.childNodes].find((n) => n.nodeType === 3)); const cs = getComputedStyle(l); return { display: cs.display, flexDirection: cs.flexDirection, gap: cs.rowGap, gapPx: Math.round((ctl.getBoundingClientRect().top - rg.getBoundingClientRect().bottom) * 10) / 10 }; });
        return out;
      });
      await png(o.page, `grid-${label}-${width}-synthetic`);
    } else await png(o.page, `grid-${label}-${width}`);
    R.grid.push(e); say(`grid ${label} ${width}: status ${o.status} final ${o.finalPath} h1 "${info.h1}" labels ${info.labels}; ${info.labels ? `first 3 of ${info.rows.length} labels ${JSON.stringify(info.rows.slice(0, 3))}; gap px min ${Math.min(...info.rows.map((r) => r.gapPx))} max ${Math.max(...info.rows.map((r) => r.gapPx))}` : `nothing renders for an anonymous reader (main: "${info.mainText.slice(0, 80)}"); SYNTHETIC probe ${JSON.stringify(e.synthetic)}`}`);
    await o.ctx.close();
  }
}

// ---- AFLW seasons ----
const seasonsInfo = () => {
  const t = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim(); const out = { tables: [], counts: { notYet: 0, notAwarded: 0 }, rows: [] };
  const body = document.body.innerText; out.counts.notYet = (body.match(/Not yet decided/g) || []).length; out.counts.notAwarded = (body.match(/No premiership awarded/g) || []).length;
  for (const table of document.querySelectorAll('main table')) {
    const heads = [...table.querySelectorAll('thead th')].map(t); const idx = heads.findIndex((h) => /premier/i.test(h)); if (idx < 0) continue;
    out.tables.push(heads);
    for (const tr of table.querySelectorAll('tbody tr')) { const cells = [...tr.children]; out.rows.push({ season: t(cells[0]).slice(0, 20), premier: cells[idx] ? t(cells[idx]).slice(0, 40) : null }); }
  }
  return out;
};
async function seasonsCheck(browser) {
  R.seasons = [];
  for (const theme of ['light', 'dark']) for (const width of [390, 1440]) {
    const o = await open(browser, '/aflw/seasons', { width, theme }); const info = await o.page.evaluate(seasonsInfo); const th = await o.page.evaluate(() => document.documentElement.dataset.theme || null);
    const distinct = [...new Set(info.rows.map((r) => r.premier))].filter((p) => !info.rows.some((r) => r.premier === p && /\d{4}/.test(p || '')) || true);
    R.seasons.push({ theme, dataTheme: th, width, status: o.status, ...info }); say(`seasons ${label} ${theme}(data-theme ${th}) ${width}: status ${o.status} rows ${info.rows.length} 'Not yet decided' ${info.counts.notYet} 'No premiership awarded' ${info.counts.notAwarded}; rows with those: ${JSON.stringify(info.rows.filter((r) => /Not yet|No premiership/.test(r.premier || '')))}; distinct premier cell texts ${distinct.length}`);
    const target = o.page.locator('main :text-is("Not yet decided"), main :text-is("No premiership awarded")').first();
    if (await target.count()) await target.scrollIntoViewIfNeeded();
    await png(o.page, `seasons-${label}-${width}-${theme}`); await o.ctx.close();
  }
}

// ---- Stats Desk tray ----
const gridCols = () => {
  const w = document.querySelector('[data-site-design="stats-desk"]'); const cs = getComputedStyle(w); const tray = document.querySelector('.ds-sd-tray'); const main = document.querySelector('main#main');
  const r = (e) => (e ? (({ left, width }) => [Math.round(left), Math.round(width)])(e.getBoundingClientRect()) : null);
  return { cols: cs.gridTemplateColumns, colCount: cs.gridTemplateColumns.trim().split(/\s+/).length, areas: cs.gridTemplateAreas.replace(/\s+/g, ' ').slice(0, 90), trayInDom: !!tray, trayAttrCount: tray ? tray.getAttribute('data-ds-compare-count') : null, trayText: tray ? (tray.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100) : null, mainLeftWidth: r(main), trayLeftWidth: r(tray), stored: localStorage.getItem('afldb-compare'), pageOverflows: document.documentElement.scrollWidth > innerWidth + 1 };
};
async function trayCheck(browser) {
  R.tray = [];
  for (const width of [1024, 1440]) {
    const o = await open(browser, '/aflw', { width }); const p = o.page; const e = { width, pages: {} };
    for (const route of ['/aflw', '/aflw/players', '/aflw/seasons', '/players']) {
      if (route !== '/aflw') { await p.goto(base + route, { waitUntil: 'load' }); await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await sleep(1200); }
      e.pages[route] = await p.evaluate(gridCols); await png(p, `tray-${label}-${slug(route)}-${width}`);
      say(`tray ${label} ${width} ${route}: columns ${e.pages[route].colCount} (${e.pages[route].cols}) areas "${e.pages[route].areas}" tray in DOM ${e.pages[route].trayInDom} main ${JSON.stringify(e.pages[route].mainLeftWidth)} tray ${JSON.stringify(e.pages[route].trayLeftWidth)} overflow ${e.pages[route].pageOverflows}`);
    }
    // selection: add a player on the profile reached by clicking, then soft-navigate to AFLW and back
    await p.evaluate(() => { localStorage.removeItem('afldb-compare'); }); await p.goto(`${base}/players`, { waitUntil: 'load' }); await sleep(1200);
    await p.evaluate(() => { window.__h5doc = 'same-document'; });
    await p.locator('main a[href^="/players/"]:not([href^="/players/compare"])').first().click(); await p.waitForURL(/\/players\/.+/, { timeout: 20000 }); await sleep(1200);
    e.profile = { path: new URL(p.url()).pathname, sameDocument: await p.evaluate(() => window.__h5doc === 'same-document') };
    await p.locator('[data-ds-compare-add]').first().click(); await sleep(600);
    e.afterAdd = await p.evaluate(gridCols); await png(p, `tray-${label}-after-add-${width}`);
    await p.locator('a[href="/aflw"]:visible').first().click(); await p.waitForURL(/\/aflw$/, { timeout: 20000 }); await sleep(1200);
    e.onAflw = { path: new URL(p.url()).pathname, sameDocument: await p.evaluate(() => window.__h5doc === 'same-document'), ...(await p.evaluate(gridCols)) }; await png(p, `tray-${label}-soft-aflw-${width}`);
    let backHref = null; for (const h of ['/players', '/', '/seasons', '/clubs']) { if (await p.locator('a[href="' + h + '"]:visible').count()) { backHref = h; break; } }
    await p.locator('a[href="' + backHref + '"]:visible').first().click(); await p.waitForURL((u) => u.pathname === backHref, { timeout: 20000 }); await sleep(1200);
    e.backOnAfl = { viaLink: backHref, path: new URL(p.url()).pathname, sameDocument: await p.evaluate(() => window.__h5doc === 'same-document'), ...(await p.evaluate(gridCols)) }; await png(p, `tray-${label}-soft-back-${width}`);
    R.tray.push(e);
    say(`tray ${label} ${width} selection: profile ${e.profile.path} sameDoc ${e.profile.sameDocument}; after add stored ${e.afterAdd.stored} trayCount ${e.afterAdd.trayAttrCount} text "${e.afterAdd.trayText}"; soft to /aflw sameDoc ${e.onAflw.sameDocument} stored ${e.onAflw.stored} tray in DOM ${e.onAflw.trayInDom} cols ${e.onAflw.colCount}; soft back sameDoc ${e.backOnAfl.sameDocument} stored ${e.backOnAfl.stored} trayCount ${e.backOnAfl.trayAttrCount} text "${e.backOnAfl.trayText}" cols ${e.backOnAfl.colCount}`);
    await p.evaluate(() => { localStorage.removeItem('afldb-compare'); }); await o.ctx.close();
  }
}

(async () => {
  fs.mkdirSync(frames, { recursive: true }); const browser = await chromium.launch();
  const only = (process.env.H5_ONLY || 'console,stack,footer,hof,grid,seasons,tray').split(',');
  const steps = { console: consoleCheck, stack: stackCheck, footer: footerCheck, hof: hofCheck, grid: gridCheck, seasons: seasonsCheck, tray: trayCheck };
  for (const [name, fn] of Object.entries(steps)) {
    if (!only.includes(name) || (name === 'tray' && label !== 'sd')) continue;
    try { await fn(browser); } catch (e) { say(`${name} ${label}: ERROR ${String(e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e).slice(0, 400)}`); R[`${name}Error`] = String(e && e.message).slice(0, 300); }
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify({ at: new Date().toISOString(), label, base, aborted, kitAbortedAll, ...R }, null, 1));
  fs.writeFileSync(path.join(out, 'checks.txt'), `${lines.join('\n')}\naborted api search/suggest requests: ${aborted.length}; kit-aborted /search?q= requests across contexts: ${kitAbortedAll.length}\n`);
  console.log(`DONE checks ${label}; aborted api search requests ${aborted.length}`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
