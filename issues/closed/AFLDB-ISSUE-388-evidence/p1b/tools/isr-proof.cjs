'use strict';
// ISSUE-388 P1b: plan 5.4 items 2-4 re-run with a NON-Classic design (cfg.design, default stats-desk): the preview
// witness is data-site-design="<design>" AND the banner; an anonymous answer must carry neither (copied from p1a).
// against the candidate served as a 4-worker loopback cluster with AFLDB_TRACE_REQUESTS=on.
// Usage: node isr-proof.cjs <config.json> [--after-window]
//   default: picks two cold player slugs, runs items 2, 3 and 4, writes isr-proof.json (and cold-slugs.json).
//   --after-window: repeats item 3 only (R's 3600 s window has expired), writes isr-proof-after-window.json.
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
const ISR_DIR = path.join(cfg.repo, '.next/standalone/.next/server/app');
const OUT = cfg.out;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DESIGN = cfg.design || 'stats-desk';
const WITNESS = 'data-preview-banner';
const DESIGN_WITNESS = `data-site-design="${DESIGN}"`;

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
  return { path: p, status: r.status(), worker: h['x-afldb-worker'] ?? null, cache: h['x-nextjs-cache'] ?? null,
    cacheControl: h['cache-control'] ?? null, witness: body.includes(WITNESS) && body.includes(DESIGN_WITNESS),
    anyWitness: body.includes(WITNESS) || body.includes('data-site-design='), at: new Date().toISOString() };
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
function isrEntries(slugPath) {
  const base = path.join(ISR_DIR, slugPath);
  const found = {};
  for (const ext of ['.html', '.rsc', '.meta', '.segments', '.prefetch.rsc']) found[ext] = fs.existsSync(base + ext);
  return found;
}
function onDiskWitness(slugPath) {
  const f = path.join(ISR_DIR, `${slugPath}.html`);
  if (!fs.existsSync(f)) return null;
  const t = fs.readFileSync(f, 'utf8');
  return t.includes(WITNESS) || t.includes('data-site-design=');
}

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
  const cookies = (await ctx.cookies()).filter((c) => c.name === '__prerender_bypass' || c.name === 'afldb_design_preview')
    .map(({ name, httpOnly, secure, sameSite, path: p, expires }) => ({ name, httpOnly, secure, sameSite, path: p, expires }));
  rec.preview = { design: DESIGN, bannerActiveOnHome: banner, designWitnessOnHome: designOnHome, cookies, startedAt: new Date().toISOString() };
  await page.close();
  return ctx;
}

// Item 3: admin in preview requests R; anonymous request straight after on the SAME worker: no witness, HIT.
async function item3(admin, anon, R) {
  const p = await get(admin, R);
  const out = { preview: p, previewOk: p.status === 200 && p.witness && /private/.test(p.cacheControl || '') && /no-store/.test(p.cacheControl || '') };
  let same = null;
  for (let i = 0; i < 40 && !same; i += 1) {
    const a = await get(anon, R);
    if (a.worker === p.worker) same = a;
  }
  out.anonSameWorker = same;
  out.anonOk = Boolean(same && same.status === 200 && !same.anyWitness && (same.cache === 'HIT' || same.cache === 'STALE'));
  out.onDiskWitness = onDiskWitness(R.replace(/^\//, ''));
  out.pass = out.previewOk && out.anonOk && out.onDiskWitness === false;
  return out;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true, mode: 0o700 });
  const browser = await chromium.launch();
  rec.browser = browser.version();
  const anon = await ctxFor(browser, 'anon');
  const R = cfg.isrRoute; // e.g. /seasons/1964 (3600 s)

  if (process.argv.includes('--item2-only')) {
    // Re-run of item 2 alone (the first run's item 2 used a keep-alive client and reached one worker only).
    rec.mode = 'item2-only';
    rec.steps.item2 = await item2();
    rec.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, 'isr-proof-item2.json'), JSON.stringify(rec, null, 2));
    console.log(`item 2: ${Object.entries(rec.steps.item2).map(([p, v]) => `${p} ${v.pass ? 'PASS' : 'FAIL'} [${v.workersHit}] in ${v.requests}`).join('; ')}`);
    await browser.close();
    return;
  }

  // E8 (R-388-18, R2-388-10): a preview started on the candidate, then the SAME cookie jar (cookies are not port-scoped)
  // replayed against another build on the host: Draft Mode must not be enabled (the bypass id belongs to the other build),
  // so no banner, that build's live witness, and x-nextjs-cache present.
  const ri = process.argv.indexOf('--redeploy');
  if (ri > 0) {
    const otherBase = process.argv[ri + 1];
    const otherDesign = process.argv[ri + 2];
    const u = new URL(otherBase);
    if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') throw new Error('refuse non-loopback');
    rec.mode = 'redeploy';
    const admin = await login(browser);
    const onCand = await get(admin, '/');
    // The whole jar is replayed explicitly: on DEV the new build answers on the SAME https origin, so the browser sends
    // every cookie, including the Secure __prerender_bypass that Playwright's URL filter drops for a plain-http port.
    const jar = await admin.cookies();
    const sent = jar.map((c) => c.name).sort();
    const cookieHeader = jar.map((c) => `${c.name}=${c.value}`).join('; ');
    const replay = await req('@playwright/test').request.newContext();
    const r = await replay.get(`${otherBase}/`, { maxRedirects: 0, failOnStatusCode: false, headers: { accept: 'text/html', cookie: cookieHeader } });
    const body = (await r.body()).toString('utf8');
    const h = r.headers();
    await replay.dispose();
    rec.steps.redeploy = {
      otherBase, otherDesign, onCandidate: onCand, cookiesSentToOther: sent,
      other: { status: r.status(), cache: h['x-nextjs-cache'] ?? null, cacheControl: h['cache-control'] ?? null,
        banner: body.includes(WITNESS), liveWitness: body.includes(`data-site-design="${otherDesign}"`),
        previewWitness: body.includes(DESIGN_WITNESS) && DESIGN !== otherDesign },
    };
    const o = rec.steps.redeploy.other;
    rec.steps.redeploy.pass = onCand.witness && sent.includes('__prerender_bypass') && o.status === 200 && !o.banner
      && o.liveWitness && !o.previewWitness && Boolean(o.cache);
    rec.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, 'redeploy-proof.json'), JSON.stringify(rec, null, 2));
    console.log(`redeploy: ${rec.steps.redeploy.pass ? 'PASS' : 'FAIL'} ${JSON.stringify(o)} cookies ${sent.join(',')}; blocked ${rec.blocked.length}`);
    await browser.close();
    return;
  }

  if (AFTER) {
    const admin = await login(browser);
    rec.steps.item3AfterWindow = await item3(admin, anon, R);
    rec.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, 'isr-proof-after-window.json'), JSON.stringify(rec, null, 2));
    console.log(`item 3 after window: ${rec.steps.item3AfterWindow.pass ? 'PASS' : 'FAIL'}; blocked ${rec.blocked.length}`);
    await browser.close();
    return;
  }

  // Cold slugs: player links on the club page with NO ISR entry of any kind yet (outside the prebuilt 500 and never
  // requested or prefetched since the build). Picked before any browser capture runs.
  const club = await anon.request.get(`${BASE}${cfg.clubPath}`, { headers: { accept: 'text/html' } });
  const slugs = [...new Set([...(await club.text()).matchAll(/href="\/players\/([a-z0-9-]+-\d+)"/g)].map((m) => m[1]))];
  const cold = slugs.filter((s) => Object.values(isrEntries(`players/${s}`)).every((v) => !v)).slice(0, 2);
  if (cold.length < 2) throw new Error('fewer than two cold player slugs');
  rec.coldSlugs = cold;
  fs.writeFileSync(path.join(OUT, 'cold-slugs.json'), JSON.stringify({ forIsrProof: cold[0], forSiteDesignCheck: cold[1] }, null, 2));

  // Item 2: two or more workers each answer HIT for the hourly and the daily route (fresh connections).
  rec.steps.item2 = await item2();

  const admin = await login(browser);
  rec.steps.item3 = await item3(admin, anon, R);

  // Item 4: cold path.
  const coldPath = `/players/${cold[0]}`;
  const i4 = { slug: cold[0], before: isrEntries(`players/${cold[0]}`) };
  i4.preview = await get(admin, coldPath);
  await sleep(2000);
  i4.afterPreview = isrEntries(`players/${cold[0]}`);
  i4.anon = await get(anon, coldPath);
  await sleep(2000);
  i4.afterAnon = isrEntries(`players/${cold[0]}`);
  i4.onDiskWitness = onDiskWitness(`players/${cold[0]}`);
  i4.pass = i4.preview.status === 200 && i4.preview.witness && !i4.afterPreview['.html'] && !i4.afterPreview['.rsc']
    && i4.anon.status === 200 && !i4.anon.anyWitness && i4.afterAnon['.html'] && i4.onDiskWitness === false;
  rec.steps.item4 = i4;

  rec.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'isr-proof.json'), JSON.stringify(rec, null, 2));
  console.log(`item 2: ${Object.entries(rec.steps.item2).map(([p, v]) => `${p} ${v.pass ? 'PASS' : 'FAIL'} [${v.workersHit}]`).join('; ')}`);
  console.log(`item 3: ${rec.steps.item3.pass ? 'PASS' : 'FAIL'}; item 4: ${i4.pass ? 'PASS' : 'FAIL'}; preview banner on /: ${rec.preview.bannerActiveOnHome}, design witness on /: ${rec.preview.designWitnessOnHome}; blocked ${rec.blocked.length}`);
  console.log(`cookies: ${JSON.stringify(rec.preview.cookies.map((c) => ({ ...c, expires: c.expires > 0 ? 'set' : c.expires })))}`);
  await browser.close();
}
main().catch((e) => { rec.error = String(e && e.message); try { fs.writeFileSync(path.join(OUT, AFTER ? 'isr-proof-after-window.json' : 'isr-proof.json'), JSON.stringify(rec, null, 2)); } catch { /* */ } console.error('FAILED', e && e.message); process.exit(1); });
