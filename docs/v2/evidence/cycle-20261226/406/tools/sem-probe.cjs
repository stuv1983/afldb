// Semantics probe: for each address, axe-core (WCAG A/AA, best-practice and experimental kept apart) and own checks on what a screen
// reader is given: title, language, landmarks, heading order, table names and header cells, aria-sort, broken ARIA references,
// unnamed controls, visible label in name, duplicate ids, live regions, dialogs, scroll regions with no keyboard route.
// Automated: not a screen reader and not a certification.
// usage: node sem-probe.cjs <repo> <baseURL> <out.json> <routes.json from crawl> [--admin-dir d] [--only public|admin] [--width 1440] [--theme light] [--engine chromium]
'use strict';
const { argv, flag, guardBase, requireFrom, adminState, writeJson } = require('./lib.cjs');
const [repo, b, out, routesFile] = argv; const base = guardBase(b); const ADMIN = flag('--admin-dir'); const only = flag('--only', 'public');
const W = Number(flag('--width', '1440')); const theme = flag('--theme', 'light'); const engine = flag('--engine', 'chromium');
function CHECK() {
  const vis = (e) => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && !e.closest('[aria-hidden=true]') && !e.closest('[hidden]'); };
  const txt = (e) => (e?.textContent || '').trim().replace(/\s+/g, ' ');
  const byIds = (ids) => ids.split(/\s+/).map((i) => txt(document.getElementById(i))).join(' ').trim();
  const nm = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.classList[0] ? `.${e.classList[0]}` : ''}`;
  const where = (e) => { const p = []; for (let n = e; n && n !== document.body && p.length < 4; n = n.parentElement) p.unshift(nm(n)); return p.join('>'); };
  const aria = (e) => (e.getAttribute('aria-labelledby') ? byIds(e.getAttribute('aria-labelledby')) : '') || (e.getAttribute('aria-label') || '').trim();
  const nameOf = (e) => aria(e) || (e.labels && e.labels.length ? [...e.labels].map(txt).join(' ') : '') || txt(e) || [...e.querySelectorAll('img[alt],svg title')].map((x) => x.getAttribute('alt') || txt(x)).join(' ').trim() || (e.getAttribute('title') || '').trim() || (e.type === 'submit' ? e.value : '');
  const issues = []; const add = (k, e, d) => issues.push({ k, at: e ? where(e) : '', d: String(d ?? '').slice(0, 140) });
  if (!document.documentElement.lang) add('no-lang'); if (!document.title) add('no-title');
  const marks = {}; const land = (sel, role) => [...document.querySelectorAll(sel)].filter(vis).forEach((e) => { if ((role === 'banner' || role === 'contentinfo') && e.closest('main,article,section,aside,nav')) return; (marks[role] ??= []).push({ n: aria(e), at: where(e) }); });
  land('main,[role=main]', 'main'); land('header,[role=banner]', 'banner'); land('footer,[role=contentinfo]', 'contentinfo'); land('nav,[role=navigation]', 'navigation'); land('aside,[role=complementary]', 'complementary'); land('[role=region],section[aria-label],section[aria-labelledby]', 'region'); land('[role=search],search', 'search');
  if ((marks.main || []).length !== 1) add('main-count', null, (marks.main || []).length);
  for (const [r, l] of Object.entries(marks)) if (l.length > 1) { const names = l.map((x) => x.n.toLowerCase()); names.forEach((n, i) => { if (names.indexOf(n) !== i) add('landmark-same-name', null, `${r} "${l[i].n}" ${l[i].at}`); }); }
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter(vis).map((e) => ({ l: Number(e.getAttribute('aria-level') || e.tagName[1]), t: txt(e).slice(0, 60), e }));
  if (hs.filter((h) => h.l === 1).length !== 1) add('h1-count', null, hs.filter((h) => h.l === 1).map((h) => h.t).join(' | ') || 0);
  hs.forEach((h, i) => { if (!h.t) add('empty-heading', h.e); if (i && h.l > hs[i - 1].l + 1) add('heading-skip', h.e, `h${hs[i - 1].l} "${hs[i - 1].t}" -> h${h.l} "${h.t}"`); });
  const tables = [...document.querySelectorAll('table')].filter((t) => t.getClientRects().length || t.closest('details'));
  const tnames = tables.map((t) => aria(t) || txt(t.caption));
  tables.forEach((t, i) => {
    const heads = [...t.querySelectorAll('th')]; const shown = !!t.getClientRects().length;
    const region = t.closest('[role=region],section[aria-label],section[aria-labelledby],figure'); const near = region ? aria(region) || txt(region.querySelector('figcaption')) : '';
    if (!tnames[i]) add(near ? 'table-name-only-on-region' : 'table-unnamed', t, near || `${heads.slice(0, 5).map(txt).join(',')}${shown ? '' : ' (closed panel)'}`);
    if (!heads.length && t.rows.length) add('table-no-th', t);
    heads.forEach((h) => { if (!txt(h) && !aria(h)) add('th-empty', h, `col ${h.cellIndex}`); if (!h.scope && t.tHead && h.closest('thead')) add('th-no-scope', h, txt(h)); if (!h.scope && !h.closest('thead')) add('th-row-no-scope', h, txt(h)); });
    const body = [...t.tBodies].flatMap((x) => [...x.rows]); if (t.tHead && body.length > 1 && !body.some((r) => r.querySelector('th'))) add('table-no-row-header', t, tnames[i]);
    const active = heads.filter((h) => /ascending|descending/.test(h.getAttribute('aria-sort') || '')); if (active.length > 1) add('aria-sort-many', t, active.map(txt).join('|'));
    if (heads.some((h) => h.hasAttribute('aria-sort')) && !active.length) add('aria-sort-none-active', t, tnames[i]);
  });
  document.querySelectorAll('[aria-sort]').forEach((e) => { if (!/^(TH)$/.test(e.tagName) && !/columnheader|rowheader/.test(e.getAttribute('role') || '')) add('aria-sort-misplaced', e); });
  for (const a of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'aria-owns', 'aria-activedescendant', 'aria-errormessage']) document.querySelectorAll(`[${a}]`).forEach((e) => { if (!vis(e)) return; for (const id of e.getAttribute(a).split(/\s+/).filter(Boolean)) if (!document.getElementById(id)) add('aria-ref-missing', e, `${a}=${id}${e.getAttribute('aria-expanded') === 'false' ? ' (collapsed)' : ''}`); });
  const ids = {}; document.querySelectorAll('[id]').forEach((e) => { (ids[e.id] ??= []).push(e); }); for (const [i, l] of Object.entries(ids)) if (l.length > 1) add('dup-id', l[1], `${i} x${l.length}`);
  document.querySelectorAll('a[href],button,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=option]').forEach((e) => { if (!vis(e)) return; const n = nameOf(e); if (!n) add('unnamed-control', e); const lab = aria(e); const v = (e.innerText || '').trim().replace(/\s+/g, ' ').toLowerCase(); if (lab && v && /[a-z0-9]{2}/.test(v) && !lab.toLowerCase().replace(/[^a-z0-9]+/g, ' ').includes(v.replace(/[^a-z0-9]+/g, ' ').trim())) add('label-not-in-name', e, `shown "${v}" name "${lab}"`); });
  document.querySelectorAll('input:not([type=hidden]),select,textarea').forEach((e) => { if (!vis(e)) return; const n = aria(e) || (e.labels?.length ? [...e.labels].map(txt).join(' ') : ''); if (!n && !/submit|button/.test(e.type)) add('field-unlabelled', e, `${e.name} placeholder="${e.placeholder || ''}" title="${e.title || ''}"`); if (e.getAttribute('aria-invalid') === 'true' && !e.getAttribute('aria-describedby') && !e.getAttribute('aria-errormessage')) add('invalid-no-description', e); });
  document.querySelectorAll('[role=radiogroup],[role=group],fieldset').forEach((e) => { if (vis(e) && !aria(e) && !txt(e.querySelector('legend'))) add('group-unnamed', e); });
  document.querySelectorAll('dialog,[role=dialog],[aria-modal=true]').forEach((e) => { if (!aria(e)) add('dialog-unnamed', e); });
  document.querySelectorAll('[tabindex]').forEach((e) => { if (e.tabIndex > 0) add('positive-tabindex', e, e.tabIndex); });
  document.querySelectorAll('img').forEach((e) => { if (!e.hasAttribute('alt')) add('img-no-alt', e, e.src); });
  document.querySelectorAll('main *').forEach((e) => { if (!vis(e)) return; const s = getComputedStyle(e); if (/auto|scroll/.test(s.overflowX + s.overflowY) && (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(s.overflowX) || e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(s.overflowY)) && e.tabIndex < 0 && !e.querySelector('a[href],button,input,select,textarea,[tabindex="0"]') && e.tagName !== 'TEXTAREA') add('scroller-not-focusable', e); if (e.tabIndex === 0 && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(e.tagName) && !e.getAttribute('role')) add('tabstop-no-role', e, aria(e)); else if (e.tabIndex === 0 && e.getAttribute('role') === 'region' && !aria(e)) add('region-unnamed', e); });
  document.querySelectorAll('[onclick],tr[role],td[role=button]').forEach((e) => add('inline-click', e));
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) add('page-scrolls-sideways', null, document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const live = [...document.querySelectorAll('[aria-live],[role=status],[role=alert],[role=log]')].map((e) => ({ at: where(e), live: e.getAttribute('aria-live') || e.getAttribute('role'), t: txt(e).slice(0, 80) }));
  const sort = [...document.querySelectorAll('.sort-control')].filter(vis).length; const design = document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic';
  return { title: document.title, design, marks: Object.fromEntries(Object.entries(marks).map(([k, l]) => [k, l.map((x) => x.n)])), headings: hs.map((h) => `${h.l} ${h.t}`), tables: tables.length, tnames, sort, live, issues };
}
(async () => {
  const rq = requireFrom(repo); const eng = rq('@playwright/test')[engine]; const axeSrc = require('node:fs').readFileSync(rq.resolve('axe-core/axe.min.js'), 'utf8');
  const { found } = require(require('node:path').resolve(routesFile)); const browser = await eng.launch(); const isAdmin = only === 'admin';
  const st = isAdmin ? await adminState(browser, base, ADMIN) : undefined;
  const ctx = await browser.newContext({ storageState: st, viewport: { width: W, height: W < 700 ? 800 : 900 }, colorScheme: theme });
  if (!st) await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  await ctx.route('**/api/health-event', (r) => r.abort()); await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
  const page = await ctx.newPage(); const pages = []; const WC = /^wcag(2|21|22)a{1,2}$/;
  for (const [pattern, r] of Object.entries(found).filter(([p]) => p.startsWith('/admin') === isAdmin || (isAdmin && p === '/admin'))) {
    const rec = { pattern, r }; pages.push(rec);
    try {
      const resp = await page.goto(base + r, { waitUntil: 'load', timeout: 90000 }); rec.status = resp.status(); await page.waitForTimeout(700);
      if (flag('--open', '1') === '1') await page.evaluate(() => { const d = [...document.querySelectorAll('main details:not([open])')]; if (d.length <= 30) d.forEach((x) => { x.open = true; }); else d.slice(0, 5).forEach((x) => { x.open = true; }); });
      Object.assign(rec, await page.evaluate(CHECK));
      await page.evaluate(axeSrc + ';0');
      const a = await page.evaluate(async () => { const x = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice', 'experimental'] }, resultTypes: ['violations', 'incomplete'] }); const f = (v) => ({ id: v.id, impact: v.impact, tags: v.tags, n: v.nodes.length, nodes: v.nodes.slice(0, 5).map((q) => ({ t: q.target.join(' '), h: q.html.slice(0, 160), s: (q.failureSummary || '').split('\n').slice(1).join(' ').trim().slice(0, 220) })) }); return { v: x.violations.map(f), i: x.incomplete.map(f) }; });
      rec.axeWcag = a.v.filter((v) => v.tags.some((t) => WC.test(t)) && !v.tags.includes('experimental')); rec.axeExperimental = a.v.filter((v) => v.tags.includes('experimental')); rec.axeAdvice = a.v.filter((v) => !v.tags.some((t) => WC.test(t)) && !v.tags.includes('experimental')); rec.incomplete = a.i;
    } catch (e) { rec.error = String(e).slice(0, 300); }
  }
  await browser.close(); writeJson(out, { base, engine, version: browser.version(), width: W, theme, at: new Date().toISOString(), pages });
  const by = {}; const put = (k, r, d) => { (by[k] ??= { n: 0, pages: new Set(), eg: d }).n += 1; by[k].pages.add(r); };
  for (const p of pages) { for (const i of p.issues || []) put(i.k, p.r, `${i.at} ${i.d}`); for (const [g, l] of [['AXE-WCAG', p.axeWcag], ['axe-experimental', p.axeExperimental], ['axe-advice', p.axeAdvice]]) for (const v of l || []) put(`${g}:${v.id}`, p.r, v.nodes[0].h); if (p.error) put('ERROR', p.r, p.error); if (p.status !== 200) put('STATUS', p.r, p.status); }
  console.log(`${pages.length} pages ${pages[0]?.design} ${engine} ${browser.version()} ${W} ${theme}`); for (const [k, v] of Object.entries(by).sort()) console.log(`${k}: ${v.n} on ${v.pages.size} [${[...v.pages].slice(0, 6).join(' ')}] e.g. ${v.eg}`);
})().catch((e) => { console.error(e); process.exit(1); });
