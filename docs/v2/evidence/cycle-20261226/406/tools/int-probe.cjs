// Keyboard interaction probe: sort controls, disclosures and dialogs, and the search box, operated with real key presses.
// usage: node int-probe.cjs <repo> <baseURL> <out.json> <routes.json from crawl> [--parts sort,open,search,dialogs] [--sem sem.json]
//        [--engine chromium|firefox] [--widths 390,1440] [--admin-dir d] [--sort-routes a,b] [--open-routes a,b]
'use strict';
const { argv, flag, guardBase, requireFrom, adminState, writeJson } = require('./lib.cjs');
const [repo, b, out, routesFile] = argv; const base = guardBase(b); const ADMIN = flag('--admin-dir'); const engine = flag('--engine', 'chromium');
const PARTS = new Set(flag('--parts', 'sort,open,search,dialogs').split(',')); const WIDTHS = flag('--widths', '390,1440').split(',').map(Number);
const path = require('node:path');
const focusInfo = () => { const a = document.activeElement; if (!a || a === document.body) return { body: true }; const s = getComputedStyle(a); const r = a.getBoundingClientRect(); return { el: `${a.tagName.toLowerCase()}.${a.classList[0] || ''}`, t: (a.getAttribute('aria-label') || a.innerText || a.id || '').trim().replace(/\s+/g, ' ').slice(0, 50), fv: a.matches(':focus-visible'), ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0, inView: r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0, inDialog: !!a.closest('[role=dialog],dialog') }; };
(async () => {
  const eng = requireFrom(repo)('@playwright/test')[engine]; const browser = await eng.launch(); const { found, all } = require(path.resolve(routesFile));
  const st = ADMIN ? await adminState(browser, base, ADMIN) : undefined; const res = { engine, version: browser.version(), platform: process.platform, base, at: new Date().toISOString(), sort: [], open: [], search: [], dialogs: [], errors: [] };
  const open = async (w, r) => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 700 ? 800 : 900 }, storageState: st, colorScheme: 'light' }); if (!st) await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]); await ctx.route('**/api/health-event', (x) => x.abort()); const p = await ctx.newPage(); await p.goto(base + r, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(900); return { ctx, p }; };
  const guard = async (what, fn) => { try { await fn(); } catch (e) { res.errors.push(`${what}: ${String(e).slice(0, 200)}`); } };
  if (PARTS.has('sort')) {
    const routes = flag('--sort-routes') ? flag('--sort-routes').split(',') : require(path.resolve(flag('--sem'))).pages.filter((x) => x.sort > 0).map((x) => x.r);
    for (const w of WIDTHS) for (const r of routes) await guard(`sort ${w} ${r}`, async () => {
      const { ctx, p } = await open(w, r);
      await p.evaluate(() => { for (const c of document.querySelectorAll('.sort-control')) for (let d = c.closest('details:not([open])'); d; d = d.parentElement.closest('details:not([open])')) d.open = true; });
      const n = await p.evaluate(() => { let k = 0; const per = new Map(); for (const c of document.querySelectorAll('.sort-control')) { if (!c.getClientRects().length) continue; const t = c.closest('table'); const m = per.get(t) || 0; if (m >= 3 || per.size >= 3 && !per.has(t)) continue; per.set(t, m + 1); c.closest('th').dataset.probeSort = String(k); k += 1; } return k; });
      const labels = await p.evaluate(() => [...document.querySelectorAll('[data-probe-sort]')].map((h) => { const t = [...document.querySelectorAll('table')].indexOf(h.closest('table')); return { t, c: [...h.parentNode.children].indexOf(h), label: h.textContent.replace(/[↑↓↕]/g, '').trim() }; }));
      const read = (q) => p.evaluate((x) => { const t = document.querySelectorAll('table')[x.t]; if (!t) return null; const h = t.tHead.rows[t.tHead.rows.length - 1].children[x.c]; const rows = [...t.tBodies[0].rows].slice(0, 120); const v = rows.map((q2) => (q2.children[x.c]?.innerText || '').trim()); const num = v.map((s) => parseFloat(s.replace(/,/g, ''))); const ok = num.length > 2 && num.every((z, i) => !Number.isNaN(z) && /^[-+]?[\d,.]+%?$/.test(v[i])); let ord = null; if (ok) { const up = num.every((z, i) => !i || num[i - 1] <= z); const dn = num.every((z, i) => !i || num[i - 1] >= z); ord = up && dn ? 'flat' : up ? 'ascending' : dn ? 'descending' : 'mixed'; } return { s: h.getAttribute('aria-sort'), active: [...t.querySelectorAll('[aria-sort=ascending],[aria-sort=descending]')].length, ord, onIt: h.contains(document.activeElement) }; }, q);
      for (const q of labels.slice(0, n)) {
        const row = { w, r, ...q, before: await read(q), presses: [] };
        // focus the control in document order: focus() then a Tab away and back, so :focus-visible is the keyboard state
        await p.evaluate((x) => { const t = document.querySelectorAll('table')[x.t]; t.tHead.rows[t.tHead.rows.length - 1].children[x.c].querySelector('.sort-control').focus(); }, q);
        await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab'); row.focus = await p.evaluate(focusInfo);
        for (let k = 0; k < 2; k += 1) { const was = (await read(q)).s; await p.keyboard.press('Enter'); let now = null; for (let i = 0; i < 80; i += 1) { await p.waitForTimeout(100); now = await read(q).catch(() => null); if (now && now.s !== was) break; } await p.waitForTimeout(250); now = await read(q); row.presses.push({ was, ...now, focus: await p.evaluate(focusInfo) }); }
        row.ok = row.presses.every((x) => x.s !== x.was && /ending/.test(x.s) && x.active === 1 && x.onIt && (x.ord === null || x.ord === 'flat' || x.ord === x.s)); res.sort.push(row);
      }
      await ctx.close();
    });
  }
  if (PARTS.has('open')) for (const w of WIDTHS) for (const r of (flag('--open-routes', '/,/players,/coaches')).split(',')) await guard(`open ${w} ${r}`, async () => {
    const { ctx, p } = await open(w, r);
    const n = await p.evaluate(() => { let k = 0; for (const e of document.querySelectorAll('button[aria-expanded],summary')) if (e.getClientRects().length && k < 12) { e.dataset.probeOpen = String(k); k += 1; } return k; });
    for (let i = 0; i < n; i += 1) {
      const S = (id) => p.evaluate((x) => { const e = document.querySelector(`[data-probe-open="${x}"]`); if (!e) return null; const c = e.getAttribute('aria-controls'); const t = c && document.getElementById(c); return { name: (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 50), tag: e.tagName, exp: e.tagName === 'SUMMARY' ? String(e.parentNode.open) : e.getAttribute('aria-expanded'), pop: e.getAttribute('aria-haspopup'), target: c ? !!t : null, targetShown: t ? !!t.getClientRects().length : null, on: document.activeElement === e, dlg: !!document.querySelector('[role=dialog]') }; }, id);
      if (!(await S(i))) continue; await p.evaluate((x) => document.querySelector(`[data-probe-open="${x}"]`).focus(), i);
      const row = { w, r, i, start: await S(i) }; await p.keyboard.press('Enter'); await p.waitForTimeout(350); row.enter = await S(i); row.enterFocus = await p.evaluate(focusInfo);
      if (row.start.tag === 'SUMMARY') { await p.keyboard.press('Enter'); await p.waitForTimeout(200); row.again = await S(i); row.ok = row.enter.exp !== row.start.exp && row.again.exp === row.start.exp && row.again.on; } else {
        await p.keyboard.press('Tab'); await p.waitForTimeout(80); row.nextFocus = await p.evaluate(focusInfo); await p.keyboard.press('Escape'); await p.waitForTimeout(350); row.escape = await S(i); row.escFocus = await p.evaluate(focusInfo);
        row.ok = !!row.enter && row.enter.exp !== row.start.exp && (row.start.exp === 'true' || (row.enter.target !== false && !row.nextFocus.body)); row.escCloses = row.escape?.exp === 'false'; row.escReturns = !!row.escape?.on;
      }
      res.open.push(row); if (row.escape && row.escape.exp === 'true' && row.start.exp === 'false') { await p.evaluate((x) => document.querySelector(`[data-probe-open="${x}"]`).click(), i); await p.waitForTimeout(200); }
    }
    await ctx.close();
  });
  if (PARTS.has('search')) for (const w of WIDTHS) await guard(`search ${w}`, async () => {
    const { ctx, p } = await open(w, flag('--search-route', '/')); const has = await p.evaluate(() => { const e = document.querySelector('[role=combobox]'); if (e) e.focus(); return !!e; }); if (!has) { res.search.push({ w, combobox: false }); await ctx.close(); return; }
    const S = () => p.evaluate(() => { const e = document.querySelector('[role=combobox]'); const l = document.getElementById(e.getAttribute('aria-controls')); const id = e.getAttribute('aria-activedescendant'); const a = id && document.getElementById(id); return { exp: e.getAttribute('aria-expanded'), listExists: !!l, options: l ? l.querySelectorAll('[role=option]').length : 0, active: id, activeExists: !!a, activeSel: a?.getAttribute('aria-selected') ?? null, activeText: a?.innerText.replace(/\s+/g, ' ').slice(0, 60) ?? null, on: document.activeElement === e, v: e.value, live: [...document.querySelectorAll('[aria-live],[role=status]')].map((x) => x.textContent.trim()).filter(Boolean) }; });
    for (const c of 'bontemp') await p.keyboard.press(c); await p.waitForTimeout(1500); const typed = await S(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150); const down = await S(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(100); await p.keyboard.press('Escape'); await p.waitForTimeout(150); const esc = await S(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(200); await p.keyboard.press('ArrowDown'); const again = await S(); const u0 = p.url(); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
    res.search.push({ w, typed, down, esc, again, went: p.url().replace(base, ''), moved: p.url() !== u0 }); await ctx.close();
  });
  if (PARTS.has('dialogs')) {
    const cases = [{ r: '/', w: 390, sel: '.tab-more' }, { r: '/coaches', w: 1440, sel: '.table-expand-toggle' }, { r: '/coaches', w: 390, sel: '.table-expand-toggle' }]; if (ADMIN) cases.push({ r: '/admin/player-links', w: 1440, sel: '[data-resolve-trigger]' }, { r: '/admin/player-links', w: 390, sel: '[data-resolve-trigger]' });
    for (const c of cases) await guard(`dialog ${c.w} ${c.sel}`, async () => {
      const { ctx, p } = await open(c.w, c.r); const has = await p.evaluate((s) => { const all = [...document.querySelectorAll(s)]; const e = all.find((x) => x.getClientRects().length) || all[0]; if (!e) return false; for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; e.dataset.probeTrigger = '1'; e.focus(); return e.getClientRects().length > 0; }, c.sel); if (!has) { res.dialogs.push({ ...c, present: false }); await ctx.close(); return; }
      await p.keyboard.press('Enter'); await p.waitForTimeout(500); const row = { ...c, present: true, dialog: await p.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d ? { name: d.getAttribute('aria-label'), modal: d.getAttribute('aria-modal'), scrollLocked: document.body.style.overflow === 'hidden' } : null; }), focusOnOpen: await p.evaluate(focusInfo) };
      let outside = 0; const stops = []; for (let i = 0; i < 40; i += 1) { await p.keyboard.press('Tab'); await p.waitForTimeout(30); const f = await p.evaluate(focusInfo); if (!f.inDialog) outside += 1; if (i < 4) stops.push(f.t || f.el); } row.tabSteps = 40; row.focusOutsideDialog = outside; row.firstStops = stops;
      let back = 0; for (let i = 0; i < 10; i += 1) { await p.keyboard.press('Shift+Tab'); if (!(await p.evaluate(focusInfo)).inDialog) back += 1; } row.shiftOutside = back;
      await p.keyboard.press('Escape'); await p.waitForTimeout(400); Object.assign(row, await p.evaluate(() => ({ closed: !document.querySelector('[role=dialog]'), returned: document.activeElement?.dataset?.probeTrigger === '1' }))); row.after = await p.evaluate(focusInfo);
      row.ok = !!row.dialog && row.focusOnOpen.inDialog && !outside && !back && row.closed && row.returned; res.dialogs.push(row); await ctx.close();
    });
  }
  await browser.close(); writeJson(out, res); const c = (l) => `${l.filter((x) => x.ok).length}/${l.length}`;
  console.log(`int ${engine} ${res.version} ${process.platform}: sort ${c(res.sort)} open ${c(res.open)} dialogs ${c(res.dialogs)} errors ${res.errors.length}`);
  for (const x of res.sort.filter((y) => !y.ok)) console.log('  sort', x.w, x.r, x.label, JSON.stringify(x.presses.map((z) => [z.was, z.s, z.active, z.ord, z.onIt, z.focus.el || 'body'])));
  for (const x of res.open) if (!x.ok || x.escCloses === false || x.escReturns === false) console.log('  open', x.w, x.r, JSON.stringify([x.start.name, x.ok, 'esc', x.escCloses, x.escReturns, x.nextFocus?.t]));
  for (const x of res.dialogs) console.log('  dialog', JSON.stringify(x)); for (const x of res.search) console.log('  search', JSON.stringify(x)); for (const e of res.errors) console.log('  ERR', e);
})().catch((e) => { console.error(e); process.exit(1); });
