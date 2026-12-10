'use strict';
// ISSUE-388 P2 (adapted 10 Dec 2026 from p1b: sign-in only when a route is staff; the P1.0 comparison only for routes
// P1.0 recorded, null otherwise, so the P2 Classic instances compare base vs candidate only).
// ISSUE-388 P1b Classic DOM comparison (copied from p1a/tools; runs on the DEV host against two loopback builds:
// cand = the P1b candidate, base = same-day build of the merge-base f76904ad, which already contains P1a's
// /admin/settings section, so cfg.stripSettingsSection is false for P1b and that page compares DOM-equal). Plan 5.1 / 3.6.
// Usage: node html-compare.cjs <config.json>
// Never prints a secret, a password, a TOTP code or a DSN. Staff HTML stays in the workspace (0600), hashes only.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const req = createRequire(path.join(cfg.builds.cand.repo, 'package.json'));
const { chromium } = req('@playwright/test');
const { normaliseHtml } = require(cfg.normaliser);
const { redactEmails } = require(cfg.redactor);

const OUT = cfg.out;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const mkdir = (p) => fs.mkdirSync(p, { recursive: true, mode: 0o700 });

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}
const env = readEnv(path.join(cfg.builds.cand.repo, '.env'));
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function betaCookie() {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600,
    epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  const mac = crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest();
  return `${b64u(payload)}.${b64u(mac)}`;
}
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function totp(secret, counter) {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bytes = []; let bits = 0; let value = 0;
  for (const ch of clean) { value = (value << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest();
  const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}

const meta = { startedAt: new Date().toISOString(), builds: {}, logins: [], fetch: [], blocked: [] };
const HEADERS = { 'x-afldb-run-tag': cfg.runTag };
async function guard(ctx) {
  await ctx.route('**/*', (route) => {
    const h = new URL(route.request().url()).hostname;
    if (h === '127.0.0.1' || h === 'localhost') return route.continue();
    meta.blocked.push(route.request().url().replace(/\?.*$/, ''));
    return route.abort();
  });
}
async function newCtx(browser, build, audience, state) {
  const base = cfg.builds[build].base;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: HEADERS,
    storageState: audience === 'admin' ? state : undefined });
  const cookies = [{ name: 'afldb_consent', value: 'declined', url: base }];
  if (audience === 'public') cookies.push({ name: 'afldb_beta', value: betaCookie(), url: base });
  await ctx.addCookies(cookies);
  await guard(ctx);
  return ctx;
}
async function login(browser, build) {
  const base = cfg.builds[build].base;
  await sleep(30000 - (Date.now() % 30000) + 1500); // fresh TOTP step per sign-in
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: HEADERS });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  await guard(ctx);
  const page = await ctx.newPage();
  const r = await page.goto(`${base}/admin/login`, { waitUntil: 'load' });
  if (r.status() !== 200) throw new Error(`login page ${build} status ${r.status()}`);
  await page.fill('input[name=email]', fs.readFileSync(cfg.admin.emailFile, 'utf8').trim());
  await page.fill('input[name=password]', fs.readFileSync(cfg.admin.passwordFile, 'utf8').trim());
  await page.fill('input[name=totp]', totp(fs.readFileSync(cfg.admin.totpFile, 'utf8').trim(), Math.floor(Date.now() / 30000)));
  await Promise.all([
    page.waitForURL((u) => new URL(u).pathname === '/admin', { timeout: 60000 }),
    page.click('button[type=submit]'),
  ]);
  const state = await ctx.storageState();
  meta.logins.push({ build, at: new Date().toISOString(), landed: new URL(page.url()).pathname });
  await ctx.close();
  return state;
}

// The one declared /admin/settings DOM difference (plan 3.6 item 3): the Site design section, a single element
// carrying data-site-design-settings. Removing that element from the candidate must give the base document.
function stripSiteDesignSection(html) {
  const open = html.search(/<(section|div)[^>]*\sdata-site-design-settings[\s=>]/);
  if (open < 0) return { html, found: false };
  const tag = html.slice(open + 1).match(/^(section|div)/)[1];
  const re = new RegExp(`<${tag}[\\s>]|</${tag}>`, 'g');
  re.lastIndex = open;
  let depth = 0; let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('</')) { depth -= 1; if (depth === 0) return { html: html.slice(0, open) + html.slice(re.lastIndex), found: true }; }
    else depth += 1;
  }
  throw new Error('unbalanced site-design settings section');
}

// Declared difference 3.6 item 1 (LQ-1): the design CSS and the inert @font-face rules ship as added hashed
// stylesheet links on every route. The normaliser already reduces every href to [hashed], so the links are removed
// from BOTH sides and their counts recorded; the documents must then be identical (no new font preload, no other
// change). A candidate with FEWER links than its base is reported, never silently accepted.
const SHEET_LINK = /<link rel="stylesheet" href="\/_next\/static\/\[hashed\]" data-precedence="next"\/>/g;
function sheetLinks(html) { return (html.match(SHEET_LINK) || []).length; }
function stripSheetLinks(html) { return html.replace(SHEET_LINK, ''); }

function firstDiff(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0; while (i < n && a[i] === b[i]) i += 1;
  if (i === n && a.length === b.length) return null;
  return { at: i, cand: a.slice(Math.max(0, i - 120), i + 200), base: b.slice(Math.max(0, i - 120), i + 200) };
}

async function main() {
  mkdir(OUT);
  for (const b of ['cand', 'base']) {
    meta.builds[b] = { base: cfg.builds[b].base, buildId: fs.readFileSync(path.join(cfg.builds[b].repo, '.next/BUILD_ID'), 'utf8').trim() };
  }
  const p10Sums = fs.readFileSync(cfg.p10Sums, 'utf8');
  const p10StaffNorm = {};
  for (const line of p10Sums.split('\n')) {
    const m = line.match(/^([0-9a-f]{64}) \*\/mnt\/ssd\/.*\/norm\/a\/staff-private\/(.+)\.html$/);
    if (m) p10StaffNorm[m[2]] = m[1];
  }
  const browser = await chromium.launch();
  meta.browser = { name: 'chromium', version: browser.version() };
  const state = {};
  const needsAdmin = cfg.routes.some((r) => r.audience === 'admin');
  if (needsAdmin) for (const b of ['cand', 'base']) state[b] = await login(browser, b);
  const ctxs = {};
  for (const b of ['cand', 'base']) {
    ctxs[b] = {};
    for (const aud of needsAdmin ? ['public', 'anon', 'admin'] : ['public', 'anon']) ctxs[b][aud] = await newCtx(browser, b, aud, state[b]);
  }
  const results = [];
  let searchRenders = 0;
  for (const route of cfg.routes) {
    const rec = { name: route.name, path: route.path, audience: route.audience };
    const norm = {};
    for (const b of ['cand', 'base']) {
      const resp = await ctxs[b][route.audience].request.get(cfg.builds[b].base + route.path, {
        maxRedirects: 0, failOnStatusCode: false,
        headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
      });
      const status = resp.status();
      const body = await resp.body();
      if (route.path.startsWith('/search?q=')) searchRenders += 1;
      meta.fetch.push({ build: b, name: route.name, status, at: new Date().toISOString(),
        cache: resp.headers()['x-nextjs-cache'] ?? null, cacheControl: resp.headers()['cache-control'] ?? null });
      if (status !== route.expect) throw new Error(`${b} ${route.path} status ${status}, expected ${route.expect}`);
      const n = normaliseHtml(body.toString('utf8'), { buildId: meta.builds[b].buildId });
      const kind = route.audience === 'admin' ? 'staff-private' : 'committable';
      mkdir(path.join(OUT, 'html', b, kind)); mkdir(path.join(OUT, 'norm', b, kind));
      fs.writeFileSync(path.join(OUT, 'html', b, kind, `${route.name}.html`), body, { mode: 0o600 });
      fs.writeFileSync(path.join(OUT, 'norm', b, kind, `${route.name}.html`), n, { mode: 0o600 });
      if (kind === 'committable') {
        mkdir(path.join(OUT, 'norm-redacted', b));
        fs.writeFileSync(path.join(OUT, 'norm-redacted', b, `${route.name}.html`), redactEmails(n), { mode: 0o600 });
      }
      norm[b] = n;
      rec[b] = { status, rawSha256: sha256(body), normSha256: sha256(Buffer.from(n)), bytes: body.length,
        stylesheetLinks: sheetLinks(n), fontPreloads: (n.match(/<link[^>]*\sas="font"/g) || []).length };
    }
    rec.equalCandBaseExact = norm.cand === norm.base;
    rec.addedStylesheetLinks = rec.cand.stylesheetLinks - rec.base.stylesheetLinks;
    for (const b of ['cand', 'base']) norm[b] = stripSheetLinks(norm[b]);
    if (route.name === 'admin-settings' && cfg.stripSettingsSection) {
      const s = stripSiteDesignSection(norm.cand);
      rec.siteDesignSectionFound = s.found;
      rec.candMinusSectionSha256 = sha256(Buffer.from(s.html));
      rec.equalCandBase = s.html === norm.base;
      rec.firstDiff = rec.equalCandBase ? null : firstDiff(s.html, norm.base);
    } else {
      rec.equalCandBase = norm.cand === norm.base;
      rec.firstDiff = rec.equalCandBase || route.audience === 'admin' ? null : firstDiff(norm.cand, norm.base);
      if (!rec.equalCandBase && route.audience === 'admin') rec.firstDiffOffset = (firstDiff(norm.cand, norm.base) || {}).at;
    }
    if (route.audience === 'admin') {
      rec.p10NormSha256 = p10StaffNorm[route.name] ?? null;
      const candForP10 = route.name === 'admin-settings' ? stripSiteDesignSection(norm.cand).html : norm.cand;
      rec.equalCandP10Hash = rec.p10NormSha256 === sha256(Buffer.from(candForP10));
      rec.equalBaseP10Hash = rec.p10NormSha256 === rec.base.normSha256;
      // Secondary (R4-388-05): staff pages carry the signed-in account's address, so the P1.0 hashes can only be
      // reproduced with the P1.0 account's address substituted for this run's. Any other drift stays visible.
      if (cfg.p10AdminEmail) {
        const mine = fs.readFileSync(cfg.admin.emailFile, 'utf8').trim();
        const subst = (s) => s.split(mine).join(cfg.p10AdminEmail);
        rec.addressSubstituted = { occurrences: norm.cand.split(mine).length - 1 };
        rec.equalCandP10HashSubst = rec.p10NormSha256 === sha256(Buffer.from(subst(candForP10)));
        rec.equalBaseP10HashSubst = rec.p10NormSha256 === sha256(Buffer.from(subst(norm.base)));
      }
    } else {
      const p10File = path.join(cfg.p10Dir, 'html', 'normalised-redacted', `${route.name}.html`);
      if (!fs.existsSync(p10File)) { rec.equalCandP10 = null; rec.equalBaseP10 = null; results.push(rec); continue; }
      const p10Raw = fs.readFileSync(p10File, 'utf8');
      rec.p10StylesheetLinks = sheetLinks(p10Raw);
      const p10 = stripSheetLinks(p10Raw);
      rec.equalCandP10 = redactEmails(norm.cand) === p10;
      rec.equalBaseP10 = redactEmails(norm.base) === p10;
    }
    results.push(rec);
  }
  for (const b of ['cand', 'base']) for (const aud of Object.keys(ctxs[b])) await ctxs[b][aud].close();
  await browser.close();
  meta.searchRenders = searchRenders;
  meta.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'html-compare.json'), JSON.stringify({ meta, results }, null, 2));
  for (const r of results) {
    console.log(`${r.name.padEnd(16)} cand=base(declared links removed):${r.equalCandBase} exact:${r.equalCandBaseExact} `
      + `links cand/base:${r.cand.stylesheetLinks}/${r.base.stylesheetLinks} fontPreload cand/base:${r.cand.fontPreloads}/${r.base.fontPreloads} ` + (r.audience === 'admin'
      ? `candP10hash:${r.equalCandP10Hash} baseP10hash:${r.equalBaseP10Hash} subst cand/base:${r.equalCandP10HashSubst}/${r.equalBaseP10HashSubst}${r.name === 'admin-settings' ? ` section:${r.siteDesignSectionFound}` : ''}`
      : `candP10:${r.equalCandP10} baseP10:${r.equalBaseP10}`));
  }
  console.log(`search renders: ${searchRenders}; blocked: ${meta.blocked.length}`);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
