// deploy | ISSUE-388 P4 ISR witness proof with Stats Desk on season, club and Brownlow routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 (adapted 11 Dec 2026 from p3/tools/isr-proof.cjs; plan 15.2 E8, P4-I-14 / R9-388-14): plan 5.4 items 2-4 re-run with
// a NON-Classic design (cfg.design, default stats-desk): the preview witness is data-site-design="<design>" AND the banner AND,
// on the witness routes (cfg.witnessRoutes: `/seasons/1964`, `/clubs/fitzroy` and `/brownlow/2003`, all design BODIES), the page-body
// witness data-ds-page="<route-id>" on the preview answer; an anonymous answer must carry none of the three, from the cache and on
// disk. The Brownlow witness is a past accepted year (2003), never the current season (settle revalidates /brownlow/<current season>).
// Item 2 runs on cfg.isrRoute (hourly, /seasons/1964) and cfg.clubPath (daily, /clubs/fitzroy). Item 4 runs on the first cold PLAYER
// slug in cfg.coldSlugs that has no ISR entry of any kind yet on this build (the P2 profile body, id player-profile).
// The after-window repeat (3,600 s) runs on cfg.afterWindowRoutes (P4: `/seasons/1964` and `/brownlow/2003`, both revalidate = 3600;
// default: cfg.isrRoute only). /clubs/fitzroy (86,400 s) is declared NOT repeated; its on-disk ISR entry is still checked for a
// witness (rec.steps.notRepeated).
// Against a candidate served as a 4-worker loopback cluster with AFLDB_TRACE_REQUESTS=on (or the DEV cluster, cfg.isrDir).
// Usage: node isr-proof.cjs <config.json> [--after-window | --item2-only]
//   default: item 2, item 3 (preview request then anonymous request on the SAME worker, for every item-3 route), item 4;
//            writes isr-proof.json and cold-slugs.json.
//   --after-window: repeats item 3 only (the 3,600 s window has expired) on cfg.afterWindowRoutes, writes isr-proof-after-window.json.
//   --item2-only: item 2 alone (no sign-in), writes isr-proof-item2.json.
//   config: { repo, base, out, isrDir?, isrRoute, clubPath, witnessRoutes[], afterWindowRoutes?[], coldSlugs[], runTag, design,
//             admin: { emailFile, passwordFile, totpFile } }
// Never prints a secret, a password, a TOTP code or a DSN. Nothing leaves loopback.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const AFTER = process.argv.includes('--after-window');
const req = createRequire(path.join(cfg.repo, 'package.json'));
const { chromium } = req('@playwright/test');
const BASE = cfg.base;
// P2PR-03 (kept): every request of this tool carries a beta or admin cookie, so the base itself must be loopback.
if (!['127.0.0.1', 'localhost'].includes(new URL(BASE).hostname)) throw new Error('refuse: cfg.base is not loopback');
// cfg.isrDir (DEV cluster run): the serving release's server/app directory when the server is not the repo's own standalone
// build (the DEV release route serves from a release directory, not from a checkout).
const ISR_DIR = cfg.isrDir || path.join(cfg.repo, '.next/standalone/.next/server/app');
const OUT = cfg.out;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DESIGN = cfg.design || 'stats-desk';
const WITNESS = 'data-preview-banner';
const DESIGN_WITNESS = `data-site-design="${DESIGN}"`;
const PAGE_WITNESS = 'data-ds-page="';
const WITNESS_ROUTES = cfg.witnessRoutes || [];

// The data-ds-page id a design presentation of this route carries (plan 8.2 / artefact 3.7), or null for a route with none.
// The P2 and P3 ids are kept; the fourteen P4 ids are added. The query string is ignored; the static record pages and the compare
// routes come before the [slug] routes.
function expectedPageId(p) {
  const pathname = p.split('?')[0];
  if (pathname === '/') return 'home';
  if (/^\/players\/[^/]+$/.test(pathname)) return 'player-profile';
  if (pathname === '/seasons') return 'seasons-index';
  if (/^\/seasons\/\d{4}$/.test(pathname)) return 'season-year';
  if (pathname === '/clubs') return 'clubs-index';
  if (pathname === '/clubs/compare') return 'club-compare';
  if (/^\/clubs\/[^/]+$/.test(pathname)) return 'club-hub';
  if (pathname === '/venues') return 'venues-index';
  if (/^\/venues\/[^/]+$/.test(pathname)) return 'venue';
  if (pathname === '/coaches') return 'coaches-index';
  if (pathname === '/coaches/compare') return 'coach-compare';
  if (/^\/coaches\/[^/]+$/.test(pathname)) return 'coach';
  if (pathname === '/records') return 'records-index';
  if (pathname === '/records/after-the-siren') return 'records-after-siren';
  if (pathname === '/records/coaches') return 'records-coaches';
  if (pathname === '/records/family') return 'records-family';
  if (pathname === '/records/father-son') return 'records-father-son';
  if (pathname === '/records/first-kick-goal') return 'records-first-kick-goal';
  if (/^\/records\/[^/]+$/.test(pathname)) return 'record-category';
  if (pathname === '/awards') return 'awards-index';
  if (/^\/awards\/[^/]+$/.test(pathname)) return 'award';
  if (/^\/awards\/[^/]+\/[^/]+$/.test(pathname)) return 'award-season';
  if (pathname === '/brownlow') return 'brownlow-index';
  if (/^\/brownlow\/\d{4}$/.test(pathname)) return 'brownlow-year';
  if (pathname === '/hall-of-fame') return 'hall-of-fame';
  if (/^\/honour-teams\/[^/]+$/.test(pathname)) return 'honour-team';
  return null;
}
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
const env = readEnv(path.join(cfg.repo, '.env'));
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function betaCookie() {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  return `${b64u(payload)}.${b64u(crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest())}`;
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
const rec = { startedAt: new Date().toISOString(), base: BASE, mode: AFTER ? 'after-window' : 'main', blocked: [], steps: {} };
async function guard(ctx) {
  await ctx.route('**/*', (route) => {
    const h = new URL(route.request().url()).hostname;
    if (h === '127.0.0.1' || h === 'localhost') return route.continue();
    rec.blocked.push(route.request().url().replace(/\?.*$/, ''));
    return route.abort();
  });
}
const HEADERS = { 'x-afldb-run-tag': cfg.runTag };
async function ctxFor(browser, kind, state) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: HEADERS, storageState: state });
  const cookies = [{ name: 'afldb_consent', value: 'declined', url: BASE }];
  if (kind === 'anon') cookies.push({ name: 'afldb_beta', value: betaCookie(), url: BASE });
  await ctx.addCookies(cookies);
  await guard(ctx);
  return ctx;
}
async function get(ctx, p) {
  const r = await ctx.request.get(BASE + p, { maxRedirects: 0, failOnStatusCode: false, headers: { accept: 'text/html' } });
  const body = (await r.body()).toString('utf8');
  const h = r.headers();
  const pageId = (body.match(/data-ds-page="([a-z-]+)"/) || [])[1] ?? null;
  return { path: p, status: r.status(), worker: h['x-afldb-worker'] ?? null, cache: h['x-nextjs-cache'] ?? null,
    cacheControl: h['cache-control'] ?? null, witness: body.includes(WITNESS) && body.includes(DESIGN_WITNESS),
    pageWitness: pageId, expectedPageId: expectedPageId(p),
    anyWitness: body.includes(WITNESS) || body.includes('data-site-design=') || body.includes(PAGE_WITNESS), at: new Date().toISOString() };
}
// One fresh TCP connection per request (agent:false, Connection: close): the cluster balances per connection, so a
// keep-alive client (Playwright's request context) only ever reaches one worker. Used for item 2.
function fresh(p) {
  const http = require('node:http');
  const u = new URL(BASE + p);
  if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') throw new Error('refuse non-loopback');
  return new Promise((resolve, reject) => {
    http.get(u, { agent: false, headers: { connection: 'close', accept: 'text/html', 'x-afldb-run-tag': cfg.runTag,
      cookie: `afldb_beta=${betaCookie()}; afldb_consent=declined` } }, (res) => {
      res.resume();
      res.on('end', () => resolve({ path: p, status: res.statusCode, worker: res.headers['x-afldb-worker'] ?? null,
        cache: res.headers['x-nextjs-cache'] ?? null, at: new Date().toISOString() }));
    }).on('error', reject);
  });
}
async function item2() {
  const out = {};
  for (const p of [cfg.isrRoute, cfg.clubPath]) {
    const seen = {}; const answers = [];
    for (let i = 0; i < 40 && Object.keys(seen).length < 4; i += 1) {
      const r = await fresh(p); answers.push(r);
      if (r.cache === 'HIT' && r.worker) seen[r.worker] = r.cache;
    }
    out[p] = { workersHit: Object.keys(seen).sort(), requests: answers.length, pass: Object.keys(seen).length >= 2 };
  }
  return out;
}
// `/` is stored as index.html, every other route under its own path.
const diskBase = (slugPath) => path.join(ISR_DIR, slugPath === '' ? 'index' : slugPath);
function isrEntries(slugPath) {
  const base = diskBase(slugPath);
  const found = {};
  for (const ext of ['.html', '.rsc', '.meta', '.segments', '.prefetch.rsc']) found[ext] = fs.existsSync(base + ext);
  return found;
}
function onDiskWitness(slugPath) {
  const f = `${diskBase(slugPath)}.html`;
  if (!fs.existsSync(f)) return null;
  const t = fs.readFileSync(f, 'utf8');
  return t.includes(WITNESS) || t.includes('data-site-design=') || t.includes(PAGE_WITNESS);
}
const slugOf = (R) => (R === '/' ? '' : R.replace(/^\//, ''));

async function login(browser) {
  await sleep(30000 - (Date.now() % 30000) + 1500);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: HEADERS });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: BASE }]);
  await guard(ctx);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/admin/login`, { waitUntil: 'load' });
  await page.fill('input[name=email]', fs.readFileSync(cfg.admin.emailFile, 'utf8').trim());
  await page.fill('input[name=password]', fs.readFileSync(cfg.admin.passwordFile, 'utf8').trim());
  await page.fill('input[name=totp]', totp(fs.readFileSync(cfg.admin.totpFile, 'utf8').trim(), Math.floor(Date.now() / 30000)));
  await Promise.all([page.waitForURL((u) => new URL(u).pathname === '/admin', { timeout: 60000 }), page.click('button[type=submit]')]);
  // Start a preview of DESIGN through the real settings control (full load to /).
  await page.goto(`${BASE}/admin/settings`, { waitUntil: 'load' });
  await Promise.all([
    page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 60000 }),
    page.click(`[data-preview-start="${DESIGN}"]`),
  ]);
  await page.waitForLoadState('load');
  const banner = await page.locator('[data-preview-banner="active"]').count();
  const designOnHome = await page.locator(`[data-site-design="${DESIGN}"]`).count();
  const pageBodyOnHome = await page.locator('[data-ds-page="home"]').count();
  const cookies = (await ctx.cookies()).filter((c) => c.name === '__prerender_bypass' || c.name === 'afldb_design_preview')
    .map(({ name, httpOnly, secure, sameSite, path: p, expires }) => ({ name, httpOnly, secure, sameSite, path: p, expires }));
  rec.preview = { design: DESIGN, bannerActiveOnHome: banner, designWitnessOnHome: designOnHome, pageBodyWitnessOnHome: pageBodyOnHome, cookies, startedAt: new Date().toISOString() };
  await page.close();
  return ctx;
}

// Item 3: admin in preview requests R; anonymous request straight after on the SAME worker: no witness of any kind.
// A route with no ISR entry yet answers its first anonymous request MISS and fills the cache; that answer must already carry no
// witness, and the next answer on the same worker must be HIT (or STALE). On a witness route the PREVIEW answer must carry
// data-ds-page equal to the route's id (P4: the design bodies of /seasons/1964, /clubs/fitzroy and /brownlow/2003).
async function item3(admin, anon, R) {
  const p = await get(admin, R);
  const wantsBody = p.expectedPageId !== null && WITNESS_ROUTES.includes(R);
  const out = {
    preview: p,
    previewOk: p.status === 200 && p.witness && /private/.test(p.cacheControl || '') && /no-store/.test(p.cacheControl || '')
      && (!wantsBody || p.pageWitness === p.expectedPageId),
  };
  const answers = [];
  for (let i = 0; i < 80 && answers.length < 2; i += 1) {
    const a = await get(anon, R);
    if (a.worker === p.worker) answers.push(a);
  }
  out.anonSameWorker = answers;
  const [first, second] = answers;
  const noWitness = answers.length > 0 && answers.every((a) => a.status === 200 && !a.anyWitness);
  const cached = Boolean(first && (first.cache === 'HIT' || first.cache === 'STALE'
    || (first.cache === 'MISS' && second && (second.cache === 'HIT' || second.cache === 'STALE'))));
  out.anonOk = Boolean(noWitness && cached);
  out.onDiskWitness = onDiskWitness(slugOf(R));
  out.pass = out.previewOk && out.anonOk && out.onDiskWitness === false;
  return out;
}
const item3Routes = () => [...new Set([cfg.isrRoute, ...WITNESS_ROUTES])];
async function item3All(admin, anon, routes) {
  const out = {};
  for (const R of routes) out[R] = await item3(admin, anon, R);
  out.pass = Object.values(out).every((v) => v.pass);
  return out;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true, mode: 0o700 });
  const browser = await chromium.launch();
  rec.browser = browser.version();
  const anon = await ctxFor(browser, 'anon');

  if (process.argv.includes('--item2-only')) {
    // Re-run of item 2 alone (no sign-in).
    rec.mode = 'item2-only';
    rec.steps.item2 = await item2();
    rec.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, 'isr-proof-item2.json'), JSON.stringify(rec, null, 2));
    console.log(`item 2: ${Object.entries(rec.steps.item2).map(([p, v]) => `${p} ${v.pass ? 'PASS' : 'FAIL'} [${v.workersHit}] in ${v.requests}`).join('; ')}`);
    await browser.close();
    return;
  }

  if (AFTER) {
    // The 3,600 s window has expired for cfg.afterWindowRoutes only (P4: /seasons/1964 and /brownlow/2003). Every other item-3 route
    // is declared not repeated (its revalidate is longer than the window); its on-disk entry is still checked: no witness of any
    // kind may be stored.
    const repeat = cfg.afterWindowRoutes || [cfg.isrRoute];
    const admin = await login(browser);
    rec.steps.item3AfterWindow = await item3All(admin, anon, repeat);
    rec.steps.notRepeated = item3Routes().filter((R) => !repeat.includes(R)).map((R) => {
      const w = onDiskWitness(slugOf(R));
      return { route: R, declared: 'not repeated: its revalidate is longer than the window', entries: isrEntries(slugOf(R)), onDiskWitness: w, pass: w === false };
    });
    rec.steps.afterWindowPass = rec.steps.item3AfterWindow.pass && rec.steps.notRepeated.every((n) => n.pass);
    rec.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, 'isr-proof-after-window.json'), JSON.stringify(rec, null, 2));
    console.log(`item 3 after window: ${rec.steps.afterWindowPass ? 'PASS' : 'FAIL'} (repeated: ${repeat.join(', ')}; not repeated, on-disk checked: ${rec.steps.notRepeated.map((n) => `${n.route} ${n.pass ? 'PASS' : 'FAIL'}`).join(', ') || 'none'}); blocked ${rec.blocked.length}`);
    await browser.close();
    return;
  }

  // Cold slug for item 4: the first of cfg.coldSlugs with NO ISR entry of any kind yet (outside the prebuilt set and never
  // requested or prefetched since the build). Picked before any browser capture runs; none cold is an error, not a pass.
  const cold = (cfg.coldSlugs || []).filter((s) => Object.values(isrEntries(`players/${s}`)).every((v) => !v));
  if (cold.length === 0) throw new Error(`none of ${(cfg.coldSlugs || []).join(', ')} is cold on this build`);
  rec.coldSlugs = { candidates: cfg.coldSlugs, cold, chosen: cold[0] };
  fs.writeFileSync(path.join(OUT, 'cold-slugs.json'), JSON.stringify({ forIsrProof: cold[0], candidates: cfg.coldSlugs, cold }, null, 2));

  // Item 2: two or more workers each answer HIT for the hourly and the daily route (fresh connections).
  rec.steps.item2 = await item2();

  const admin = await login(browser);
  rec.steps.item3 = await item3All(admin, anon, item3Routes());

  // Item 4: cold path, with the page-body witness (the P2 profile body) on the preview answer only.
  const coldPath = `/players/${cold[0]}`;
  const i4 = { slug: cold[0], before: isrEntries(`players/${cold[0]}`) };
  i4.preview = await get(admin, coldPath);
  await sleep(2000);
  i4.afterPreview = isrEntries(`players/${cold[0]}`);
  i4.anon = await get(anon, coldPath);
  await sleep(2000);
  i4.afterAnon = isrEntries(`players/${cold[0]}`);
  i4.onDiskWitness = onDiskWitness(`players/${cold[0]}`);
  i4.pass = i4.preview.status === 200 && i4.preview.witness && i4.preview.pageWitness === 'player-profile'
    && !i4.afterPreview['.html'] && !i4.afterPreview['.rsc']
    && i4.anon.status === 200 && !i4.anon.anyWitness && i4.afterAnon['.html'] && i4.onDiskWitness === false;
  rec.steps.item4 = i4;

  rec.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'isr-proof.json'), JSON.stringify(rec, null, 2));
  console.log(`item 2: ${Object.entries(rec.steps.item2).map(([p, v]) => `${p} ${v.pass ? 'PASS' : 'FAIL'} [${v.workersHit}]`).join('; ')}`);
  console.log(`item 3: ${rec.steps.item3.pass ? 'PASS' : 'FAIL'} (${item3Routes().map((r) => `${r} ${rec.steps.item3[r].pass ? 'PASS' : 'FAIL'}`).join('; ')}); item 4 (${cold[0]}): ${i4.pass ? 'PASS' : 'FAIL'}`);
  console.log(`preview banner on /: ${rec.preview.bannerActiveOnHome}, design witness on /: ${rec.preview.designWitnessOnHome}, page-body witness on /: ${rec.preview.pageBodyWitnessOnHome}; blocked ${rec.blocked.length}`);
  console.log(`cookies: ${JSON.stringify(rec.preview.cookies.map((c) => ({ ...c, expires: c.expires > 0 ? 'set' : c.expires })))}`);
  await browser.close();
}
main().catch((e) => { rec.error = String(e && e.message); try { fs.writeFileSync(path.join(OUT, AFTER ? 'isr-proof-after-window.json' : 'isr-proof.json'), JSON.stringify(rec, null, 2)); } catch { /* */ } console.error('FAILED', e && e.message); process.exit(1); });
