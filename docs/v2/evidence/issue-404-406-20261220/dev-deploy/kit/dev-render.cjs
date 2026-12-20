// ISSUE-404 S8: render checks of the corrected data on the DEV service (loopback 3100, beta claim). Adapted from validation/tools/val-render.cjs:
// the port guard, the beta claim and NO /search page loads (they write nl_search_log); the autocomplete API (no telemetry) is kept.
// usage: node dev-render.cjs <repo-with-playwright> 3100 <out.json> <label> <env-file> [--shots dir]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, port, outFile, label, envFile] = process.argv.slice(2);
const crypto = require("node:crypto");
const argv = process.argv.slice(2); const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
if (String(port) !== '3100') { console.error('REFUSE port'); process.exit(4); }
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const beta = (() => { const p = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'i404-dev-render', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) })); return `${p.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(p).digest('base64url')}`; })();
const base = `http://127.0.0.1:${port}`; const SHOTS = flag('--shots');
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const out = { label, base, at: new Date().toISOString(), checks: [], notes: {} };
const ok = (name, pass, detail) => { out.checks.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + String(detail).slice(0, 220) : ''}`); };
(async () => {
  const browser = await chromium.launch(); out.browser = browser.version();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }, { name: 'afldb_beta', value: beta, url: base }]);
  const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
  const go = async (p) => { const r = await page.goto(base + p, { waitUntil: 'networkidle' }); return r; };
  const text = () => page.evaluate(() => document.body.innerText);
  const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${label}-${n}.png`), fullPage: false }); } };

  // ---------- /hall-of-fame
  let r = await go('/hall-of-fame'); ok('hof status 200', r.status() === 200, r.status());
  const hof = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('tr')].map((tr) => ({ table: (tr.closest('table') || {}).id || '', cap: ((tr.closest('details,section') || {}).querySelector && (tr.closest('details,section').querySelector('summary,h2,h3,caption') || {}).textContent || '').trim().slice(0, 30),
      text: tr.innerText.replace(/\s+/g, ' ').trim(), hrefs: [...tr.querySelectorAll('a')].map((a) => a.getAttribute('href')) }));
    const tables = [...document.querySelectorAll('table')].map((t, i) => ({ i, rows: t.querySelectorAll('tbody tr').length, head: [...t.querySelectorAll('thead th')].map((h) => h.innerText.trim()).join('|'), cap: ((t.closest('details,section') || document).querySelector('summary,h2,h3,caption') || {}).textContent?.trim().slice(0, 40) }));
    return { rows, tables, body: document.body.innerText };
  });
  out.notes.hofTables = hof.tables;
  const find = (re) => hof.rows.filter((x) => re.test(x.text));
  const jr = find(/Bunton Jr/);
  ok('hof Bunton Jr row present', jr.length >= 1, JSON.stringify(jr.map((x) => ({ text: x.text.slice(0, 80), hrefs: x.hrefs }))));
  ok('hof Bunton Jr row NOT linked to /players/haydn-bunton*', jr.length >= 1 && jr.every((x) => !x.hrefs.some((h) => /^\/players\/haydn-bunton/.test(h || ''))), JSON.stringify(jr.map((x) => x.hrefs)));
  const bunton = hof.rows.filter((x) => /Bunton/.test(x.text));
  out.notes.buntonRows = bunton.map((x) => ({ cap: x.cap, text: x.text.slice(0, 120), hrefs: x.hrefs }));
  for (const [nm, re, legendYear] of [['Farmer', /Polly. Farmer/, '1996'], ['Bunton Sr', /Bunton Sr/, '1996'], ['Kennedy Sr', /Kennedy Sr/, '2020']]) {
    const rs = hof.rows.filter((x) => re.test(x.text) && !/^(Name|Player)\b/.test(x.text));
    out.notes[`rows_${nm}`] = rs.map((x) => ({ cap: x.cap, text: x.text.slice(0, 140), hrefs: x.hrefs }));
    const legendRows = rs.filter((x) => /Legends/i.test(x.cap) || /Legends/i.test(x.table));
    const allRows = rs.filter((x) => /All inductees/i.test(x.cap));
    ok(`hof ${nm}: appears once in Legends table with ${legendYear}`, legendRows.length === 1 && new RegExp(legendYear).test(legendRows[0].text), JSON.stringify(legendRows.map((x) => x.text.slice(0, 100))));
    ok(`hof ${nm}: appears once in All inductees with 1996`, allRows.length === 1 && /1996/.test(allRows[0].text), JSON.stringify(allRows.map((x) => x.text.slice(0, 100))));
  }
  const hud = find(/Peter Hudson/); out.notes.hudson = hud.map((x) => x.text.slice(0, 260));
  ok('hof Hudson career includes 1977', hud.some((x) => /1977/.test(x.text)), hud.map((x) => x.text.slice(0, 200)).join(' || '));
  const lee = find(/Debbie Lee/); ok('hof Lee club separator', lee.some((x) => /East Brunswick Scorpions \(VWFL\)\s*[|·,;/]\s*St Albans Spurs/.test(x.text) || /Scorpions \(VWFL\).{0,6}St Albans/.test(x.text)), lee.map((x) => x.text.slice(0, 220)).join(' || '));
  const phi = find(/Erin Phillips/); ok('hof Phillips clubs/career separators, S6/S7 kept', phi.some((x) => /\(S6\)/.test(x.text) && /\(S7\)/.test(x.text)), phi.map((x) => x.text.slice(0, 260)).join(' || '));
  ok('hof summary: 340 inductees, 34 Legends', /340 inductees, of whom 34 are Legends/.test(hof.body), (hof.body.match(/[0-9,]+ inductees, of whom [0-9]+ are Legends/) || ['no match'])[0]);
  const voids = ['Graham Farmer', 'Haydn Bunton Sr.', 'John Kennedy Sr.'].map((n) => hof.rows.filter((x) => x.text.startsWith(n)).length);
  ok('hof void duplicates not listed (Graham Farmer / Haydn Bunton Sr. / John Kennedy Sr. undated rows)', voids.every((n) => n === 0), voids.join(','));
  await shot('hof');

  // ---------- /coaches
  r = await go('/coaches'); ok('coaches status 200', r.status() === 200, r.status());
  const co = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('tbody tr')].map((tr) => ({ cells: [...tr.children].map((c) => ({ t: c.innerText.trim(), aria: c.getAttribute('aria-label') || (c.querySelector('[aria-label]') || {}).getAttribute?.('aria-label') || '' })), href: (tr.querySelector('a') || {}).getAttribute?.('href') || '' }));
    return { rows, body: document.body.innerText, headers: [...document.querySelectorAll('thead th')].map((h) => h.innerText.trim()) };
  });
  out.notes.coachHeaders = co.headers;
  const rowOf = (re) => co.rows.find((x) => re.test(x.cells.map((c) => c.t).join(' ')));
  const adam = rowOf(/Adamson/); ok('coaches Adamson row shows 11 games', adam && adam.cells.some((c) => c.t === '11'), JSON.stringify(adam));
  for (const n of ['Carr', 'Fraser']) { const x = co.rows.find((q) => new RegExp(`Josh ${n}`).test(q.cells.map((c) => c.t).join(' '))); ok(`coaches Josh ${n} games cell prints "not recorded"`, x && x.cells.some((c) => /not recorded/i.test(c.t) || /not recorded/i.test(c.aria)), JSON.stringify(x)); out.notes[`coaches_${n}`] = x; }
  const sent = (co.body.match(/[0-9,]+ people have coached a VFL\/AFL match\.[^\n]*/) || ['no match'])[0]; out.notes.coachesSentence = sent;
  ok('coaches summary sentence names the unrecorded', /more are listed with no match recorded/.test(co.body), sent);
  await shot('coaches');

  // ---------- coach pages
  r = await go('/coaches/jim-adamson-315'); const adp = await text(); ok('coach page jim-adamson-315 200 + 11 games + 1940', r.status() === 200 && /\b11\b/.test(adp) && /1940/.test(adp), `${r.status()} ${(adp.match(/Games[^\n]*\n?[^\n]*/) || [''])[0]}`); out.notes.adamsonHead = adp.slice(0, 500);
  await shot('coach-adamson');
  const four = [['paddy-o-brien-350', "Paddy O'Brien", 'paddy-obrien-10180'], ['peter-o-donohue-270', "Peter O'Donohue", 'peter-odonohue-10597'], ['gary-o-donnell-368', "Gary O'Donnell", 'gary-odonnell-4738'], ['john-o-neill-363', "John O'Neill", 'john-oneill-7673']];
  for (const [cs, nm, ps] of four) {
    r = await go(`/coaches/${cs}`); const t = await text(); const h = await page.evaluate(() => (document.querySelector('h1') || {}).innerText || '');
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href^="/players/"]')].map((a) => a.getAttribute('href')));
    ok(`coach page ${cs}: 200, h1 "${nm}"`, r.status() === 200 && h.toLowerCase().includes(nm.toLowerCase()), `${r.status()} h1=${h} playerLinks=${links.slice(0, 3)}`);
    r = await go(`/players/${ps}`); const ph = await page.evaluate(() => (document.querySelector('h1') || {}).innerText || ''); const links2 = await page.evaluate(() => [...document.querySelectorAll('a[href^="/coaches/"]')].map((a) => a.getAttribute('href')));
    ok(`player page ${ps}: ${r.status()} h1 "${nm}" + coach link`, r.status() === 200 && ph.toLowerCase().includes(nm.toLowerCase()), `${r.status()} h1=${ph} coachLinks=${[...new Set(links2)].slice(0, 3)}`);
  }
  // old coach slug redirects (do not follow)
  for (const [oldp, expect] of [['/coaches/paddy-obrien-350', '/coaches/paddy-o-brien-350'], ['/coaches/john-oneil-363', '/coaches/john-o-neill-363'], ['/coaches/gary-odonnell-368', '/coaches/gary-o-donnell-368'], ['/coaches/peter-odonohue-270', '/coaches/peter-o-donohue-270']]) {
    const rr = await ctx.request.get(base + oldp, { maxRedirects: 0 }); const loc = rr.headers().location || '';
    ok(`old slug ${oldp} redirects`, [307, 308].includes(rr.status()) && loc.endsWith(expect), `${rr.status()} -> ${loc}`);
  }
  // ---------- search: autocomplete API only (the /search page writes nl_search_log on DEV)
  for (const q of ["o'brien", 'obrien']) {
    const ac = await ctx.request.get(`${base}/api/search/autocomplete?q=${encodeURIComponent(q)}`); const acj = await ac.text(); ok(`autocomplete q=${q}: finds Paddy O'Brien`, ac.status() === 200 && /Paddy O.?Brien/.test(acj), `${ac.status()} ${acj.slice(0, 160)}`);
  }
  for (const [q, re] of [["gary o'donnell", /Gary O.?Donnell/], ["gary odonnell", /Gary O.?Donnell/], ["peter o'donohue", /Peter O.?Donohue/], ["peter odonohue", /Peter O.?Donohue/], ["john o'neill", /John O.?Neill/], ["john oneill", /John O.?Neill/]]) {
    const ac = await ctx.request.get(`${base}/api/search/autocomplete?q=${encodeURIComponent(q)}`); const acj = await ac.text(); ok(`autocomplete q=${q}: finds ${re.source}`, ac.status() === 200 && re.test(acj), `${ac.status()} ${acj.slice(0, 160)}`);
  }
  await browser.close(); out.pass = out.checks.every((c) => c.pass); out.counts = { pass: out.checks.filter((c) => c.pass).length, fail: out.checks.filter((c) => !c.pass).length };
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); console.log(`RESULT ${label}: ${out.counts.pass} pass, ${out.counts.fail} fail`);
})().catch((e) => { console.error(e); process.exit(1); });
