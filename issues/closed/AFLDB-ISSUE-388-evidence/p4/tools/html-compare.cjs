// deploy | ISSUE-388 P4 Classic normalised HTML compare of base against candidate
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 (adapted 11 Dec 2026 from p3/tools/html-compare.cjs; plan E1, E1-early, E1-mid (R9-388-05) and the S4a run): anonymous GET
// of every route instance of routes.cjs (default group: all = the P3 and P2 instances plus the fourteen P4 routes' instances) from
// the Classic CANDIDATE build and the same-day BASE build (033347cb), both over loopback with the beta cookie, normalised with the
// baseline normaliser. The documents must be identical once the declared added design stylesheet links are removed from BOTH
// sides; the link counts, the font preloads, the script-element counts and the distinct chunk counts of each side are recorded
// (an added script element or a changed chunk count stops S2 and goes to the owner, P4-I-6). A candidate with FEWER links than its
// base is reported, never silently accepted. Redirect routes (the two `brownlow-medal` 308s and the P3 `?from=` redirect) compare
// status and Location instead of a body, and a route that declares a Location must answer exactly it on both builds.
// Chunk counts come from the RAW html: distinct /_next/static/chunks/<name> files with the 16-hex content hash stripped.
// Usage: node html-compare.cjs <config.json>
//   config: { builds: { cand: { repo, base }, base: { repo, base } }, normaliser, redactor, out, runTag, group? }
// Never prints a secret or a DSN. Raw and normalised HTML stay in the workspace out/ (0600); the committable evidence is the JSON.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { pick, accepts, locationOk } = require('./routes.cjs');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const req = createRequire(path.join(cfg.builds.cand.repo, 'package.json'));
const { chromium } = req('@playwright/test');
const { normaliseHtml } = require(cfg.normaliser);
const { redactEmails } = require(cfg.redactor);

const OUT = cfg.out;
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

const meta = { startedAt: new Date().toISOString(), builds: {}, fetch: [], blocked: [] };
const HEADERS = { 'x-afldb-run-tag': cfg.runTag };
async function guard(ctx) {
  await ctx.route('**/*', (route) => {
    const h = new URL(route.request().url()).hostname;
    if (h === '127.0.0.1' || h === 'localhost') return route.continue();
    meta.blocked.push(route.request().url().replace(/\?.*$/, ''));
    return route.abort();
  });
}
async function newCtx(browser, build) {
  const base = cfg.builds[build].base;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: HEADERS });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }, { name: 'afldb_beta', value: betaCookie(), url: base }]);
  await guard(ctx);
  return ctx;
}

// Declared difference (LQ-1): the design CSS and the inert @font-face rules ship as added hashed stylesheet links on every route.
// The normaliser reduces every href to [hashed], so the links are removed from BOTH sides and their counts recorded; the
// documents must then be identical (no new font preload, no other change).
const SHEET_LINK = /<link rel="stylesheet" href="\/_next\/static\/\[hashed\]" data-precedence="next"\/>/g;
const sheetLinks = (html) => (html.match(SHEET_LINK) || []).length;
const stripSheetLinks = (html) => html.replace(SHEET_LINK, '');
const scriptTags = (html) => (html.match(/<script\b/g) || []).length;
// E1-mid (R9-388-05): the distinct chunk files a page loads, content hash stripped so two builds of the same code compare equal by name.
const chunkNames = (raw) => [...new Set([...raw.matchAll(/\/_next\/static\/chunks\/([^"'\s)<>,?]+)/g)]
  .map((m) => m[1].replace(/-[0-9a-f]{16}(?=\.js$)/, '')))].sort();

function firstDiff(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0; while (i < n && a[i] === b[i]) i += 1;
  if (i === n && a.length === b.length) return null;
  return { at: i, cand: a.slice(Math.max(0, i - 120), i + 200), base: b.slice(Math.max(0, i - 120), i + 200) };
}

async function main() {
  mkdir(OUT);
  const routes = pick(cfg.group || 'all');
  for (const b of ['cand', 'base']) {
    meta.builds[b] = { base: cfg.builds[b].base, buildId: fs.readFileSync(path.join(cfg.builds[b].repo, '.next/BUILD_ID'), 'utf8').trim() };
  }
  const browser = await chromium.launch();
  meta.browser = { name: 'chromium', version: browser.version() };
  const ctxs = { cand: await newCtx(browser, 'cand'), base: await newCtx(browser, 'base') };
  const results = [];
  for (const route of routes) {
    const rec = { name: route.name, path: route.path, group: route.group };
    const norm = {}; const loc = {}; const chunks = {};
    for (const b of ['cand', 'base']) {
      const resp = await ctxs[b].request.get(cfg.builds[b].base + route.path, {
        maxRedirects: 0, failOnStatusCode: false,
        headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
      });
      const status = resp.status();
      const body = await resp.body();
      loc[b] = resp.headers().location ?? null;
      meta.fetch.push({ build: b, name: route.name, status, at: new Date().toISOString(),
        cache: resp.headers()['x-nextjs-cache'] ?? null, cacheControl: resp.headers()['cache-control'] ?? null });
      if (!accepts(route).includes(status)) throw new Error(`${b} ${route.path} status ${status}, expected ${accepts(route).join('|')}`);
      const n = normaliseHtml(body.toString('utf8'), { buildId: meta.builds[b].buildId });
      mkdir(path.join(OUT, 'html', b)); mkdir(path.join(OUT, 'norm', b)); mkdir(path.join(OUT, 'norm-redacted', b));
      fs.writeFileSync(path.join(OUT, 'html', b, `${route.name}.html`), body, { mode: 0o600 });
      fs.writeFileSync(path.join(OUT, 'norm', b, `${route.name}.html`), n, { mode: 0o600 });
      fs.writeFileSync(path.join(OUT, 'norm-redacted', b, `${route.name}.html`), redactEmails(n), { mode: 0o600 });
      norm[b] = n;
      chunks[b] = chunkNames(body.toString('utf8'));
      rec[b] = { status, location: loc[b], rawSha256: sha256(body), normSha256: sha256(Buffer.from(n)), bytes: body.length,
        stylesheetLinks: sheetLinks(n), fontPreloads: (n.match(/<link[^>]*\sas="font"/g) || []).length, scriptTags: scriptTags(n),
        chunkCount: chunks[b].length };
    }
    rec.equalCandBaseExact = norm.cand === norm.base;
    rec.addedStylesheetLinks = rec.cand.stylesheetLinks - rec.base.stylesheetLinks;
    rec.addedScriptTags = rec.cand.scriptTags - rec.base.scriptTags;
    rec.addedChunks = rec.cand.chunkCount - rec.base.chunkCount;
    rec.chunksOnlyCand = chunks.cand.filter((c) => !chunks.base.includes(c));
    rec.chunksOnlyBase = chunks.base.filter((c) => !chunks.cand.includes(c));
    for (const b of ['cand', 'base']) norm[b] = stripSheetLinks(norm[b]);
    rec.equalCandBase = norm.cand === norm.base && rec.cand.status === rec.base.status && loc.cand === loc.base;
    rec.redirectOk = !route.location || (locationOk(route, loc.cand) && locationOk(route, loc.base));
    rec.firstDiff = rec.equalCandBase ? null : firstDiff(norm.cand, norm.base);
    rec.ok = rec.equalCandBase && rec.addedStylesheetLinks >= 0 && rec.addedScriptTags === 0 && rec.addedChunks === 0
      && rec.cand.fontPreloads === rec.base.fontPreloads && rec.redirectOk;
    results.push(rec);
  }
  for (const b of ['cand', 'base']) await ctxs[b].close();
  await browser.close();
  meta.finishedAt = new Date().toISOString();
  const failing = results.filter((r) => !r.ok).length;
  const linkCounts = [...new Set(results.map((r) => `${r.cand.stylesheetLinks}/${r.base.stylesheetLinks}`))].sort();
  fs.writeFileSync(path.join(OUT, 'html-compare.json'), JSON.stringify({ meta, summary: { routes: results.length, failing, linkCountsCandBase: linkCounts,
    routesWithChunkOrScriptDifference: results.filter((r) => r.addedChunks !== 0 || r.addedScriptTags !== 0).map((r) => r.name) }, results }, null, 2));
  for (const r of results) {
    console.log(`${r.name.padEnd(42)} ${r.ok ? 'EQUAL' : 'DIFFERENT'} cand=base(declared links removed):${r.equalCandBase} exact:${r.equalCandBaseExact} `
      + `links cand/base:${r.cand.stylesheetLinks}/${r.base.stylesheetLinks} fontPreload cand/base:${r.cand.fontPreloads}/${r.base.fontPreloads} `
      + `scripts cand/base:${r.cand.scriptTags}/${r.base.scriptTags} chunks cand/base:${r.cand.chunkCount}/${r.base.chunkCount} `
      + `status:${r.cand.status}/${r.base.status}${r.cand.location || r.base.location ? ` location:${r.cand.location}|${r.base.location} ok:${r.redirectOk}` : ''}`);
  }
  console.log(`html-compare: ${results.length} routes, ${failing} different; stylesheet links cand/base seen: ${linkCounts.join(', ')}; blocked ${meta.blocked.length}`);
  process.exit(failing ? 1 : 0);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
