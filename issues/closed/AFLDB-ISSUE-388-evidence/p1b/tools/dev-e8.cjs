// deploy | ISSUE-388 P1b DEV E8 redeploy observation: mint a preview cookie jar, replay it after the deploy
'use strict';
// ISSUE-388 P1b DEV deploy (9 Dec 2026), criterion E8 (R-388-18 / R2-388-10) on the DEV cluster, through localhost only.
//   mint   <co> <base> <secret-dir> <out.json> <expect-build>
//       BEFORE the deploy, against the serving (old) build: sign in as the temporary admin (0600 files in <secret-dir>),
//       start a Stats Desk preview through the real /admin/settings control, land on `/` with the banner and the design
//       witness, and save the WHOLE cookie jar (values) to <secret-dir>/e8-jar.json (0600). <out.json> gets names and
//       attributes only. The old build's Start navigates from an effect, which P1b-F2 showed may not run for a non-Classic
//       design, so when the URL does not reach `/` a full load of `/` follows once the Draft Mode cookie is stored.
//   replay <co> <base> <secret-dir> <out.json> <expect-build>
//       AFTER the deploy: every cookie of the jar is sent explicitly as one Cookie header (P1b-T1: the Secure
//       __prerender_bypass included) to `/` over 4 fresh connections. OBSERVATION ONLY (plan 7b, owner 10 Dec 2026;
//       amendment review A-002): the outcome is classified `survived` (every answer shows a banner: Draft Mode stayed
//       on), `inert` (no banner and x-nextjs-cache on every answer), `mixed`, or `hashes-only` (no usable jar). Exit 0
//       whenever the run completes; exit 3 only for a non-200 or a build-header mismatch (recorded, never a STOP).
//   Mint also never judges a STOP: it reports `jar usable/unusable` and exits 0 when it completes (A-009).
// Chromium runs with the black-hole proxy and a route guard; any non-loopback request is aborted and counted.
// Never prints a secret, a password, a TOTP code, a cookie value or a DSN.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const [mode, co, base, secretDir, outFile, expectBuild] = process.argv.slice(2);
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base || '')) throw new Error('refuse: base must be localhost or 127.0.0.1');
if (!expectBuild) throw new Error('usage: dev-e8.cjs mint|replay <co> <base> <secret-dir> <out.json> <expect-build>');
const DESIGN = 'stats-desk';
const RUN_TAG = 'afldb-issue388-p1b-dev';
const JAR = path.join(secretDir, 'e8-jar.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rec = { mode, at: new Date().toISOString(), base, design: DESIGN, expectBuild, blocked: [] };
const hash12 = (v) => crypto.createHash('sha256').update(String(v), 'utf8').digest('hex').slice(0, 12);
let exitCode = 0;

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
const read = (f) => fs.readFileSync(path.join(secretDir, f), 'utf8').trim();

function witness(body) {
  return {
    banner: /data-preview-banner/.test(body),
    bannerActive: /data-preview-banner="active"/.test(body),
    bannerValue: (/data-preview-banner="([^"]*)"/.exec(body) || [])[1] ?? null,
    siteDesign: (/data-site-design="([^"]*)"/.exec(body) || [null, null])[1],
    classicHtmlMarker: /<html\b[^>]*\sdata-site-layout=/.test(body),
    classicHeaderMarker: /class="(?:[^"]*\s)?site-header(?:\s[^"]*)?"/.test(body),
  };
}

async function mint() {
  if (fs.existsSync(JAR)) throw new Error('refuse: a jar already exists');
  const { chromium } = createRequire(path.join(co, 'package.json'))('@playwright/test');
  const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
  rec.browser = browser.version();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': RUN_TAG } });
    await ctx.route('**/*', (route) => {
      const h = new URL(route.request().url()).hostname;
      if (h === '127.0.0.1' || h === 'localhost') return route.continue();
      rec.blocked.push(route.request().url().replace(/\?.*$/, ''));
      return route.abort();
    });
    await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
    const page = await ctx.newPage();
    await sleep(30000 - (Date.now() % 30000) + 1500); // a fresh TOTP step
    await page.goto(`${base}/admin/login`, { waitUntil: 'load' });
    await page.fill('input[name=email]', read('admin.email'));
    await page.fill('input[name=password]', read('admin.secret'));
    await page.fill('input[name=totp]', totp(read('admin.totp'), Math.floor(Date.now() / 30000)));
    await Promise.all([page.waitForURL((u) => new URL(u).pathname === '/admin', { timeout: 60000 }), page.click('button[type=submit]')]);
    await page.goto(`${base}/admin/settings`, { waitUntil: 'load' });
    rec.insecureNote = await page.locator('[data-preview-insecure]').count();
    rec.startControls = await page.locator('[data-preview-start]').count();
    rec.startClickedAt = new Date().toISOString();
    await page.click(`[data-preview-start="${DESIGN}"]`);
    let navigatedByForm = false; let bypass = null;
    for (let i = 0; i < 60; i += 1) {
      await sleep(500);
      if (new URL(page.url()).pathname === '/') { navigatedByForm = true; break; }
      bypass = (await ctx.cookies()).find((c) => c.name === '__prerender_bypass');
      if (bypass) { await sleep(3000); navigatedByForm = new URL(page.url()).pathname === '/'; break; }
    }
    rec.navigatedByForm = navigatedByForm;
    if (!navigatedByForm) await page.goto(`${base}/`, { waitUntil: 'load' });
    else await page.waitForLoadState('load');
    rec.onHome = {
      url: new URL(page.url()).pathname,
      bannerActive: await page.locator('[data-preview-banner="active"]').count(),
      designWitness: await page.locator(`[data-site-design="${DESIGN}"]`).count(),
    };
    const r = await ctx.request.get(`${base}/`, { maxRedirects: 0, failOnStatusCode: false, headers: { accept: 'text/html' } });
    const h = r.headers();
    rec.request = { status: r.status(), build: h['x-afldb-build'] ?? null, worker: h['x-afldb-worker'] ?? null,
      cache: h['x-nextjs-cache'] ?? null, cacheControl: h['cache-control'] ?? null, ...witness((await r.body()).toString('utf8')) };
    const jar = await ctx.cookies();
    fs.writeFileSync(JAR, JSON.stringify(jar), { mode: 0o600 });
    rec.jar = jar.map(({ name, domain, path: p, httpOnly, secure, sameSite, expires }) => ({ name, domain, path: p, httpOnly, secure, sameSite,
      session: !(expires > 0), expiresAt: expires > 0 ? new Date(expires * 1000).toISOString() : null }));
    const bp = jar.find((c) => c.name === '__prerender_bypass');
    rec.bypassIdHash12 = bp ? hash12(bp.value) : null;
    const byName = Object.fromEntries(rec.jar.map((c) => [c.name, c]));
    rec.jarUsable = Boolean(byName.__prerender_bypass && byName.__prerender_bypass.secure);
    rec.pass = Boolean(byName.__prerender_bypass && byName.__prerender_bypass.secure && byName.afldb_design_preview && byName.afldb_admin)
      && rec.onHome.bannerActive >= 1 && rec.onHome.designWitness >= 1 && rec.request.status === 200 && rec.request.build === expectBuild
      && /private/.test(rec.request.cacheControl || '') && /no-store/.test(rec.request.cacheControl || '') && rec.blocked.length === 0;
    await ctx.close();
  } finally {
    await browser.close();
  }
}

function get(cookieHeader) {
  const u = new URL(`${base}/`);
  return new Promise((resolve, reject) => {
    http.get(u, { agent: false, headers: { connection: 'close', accept: 'text/html', cookie: cookieHeader, 'x-afldb-run-tag': RUN_TAG } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        const h = res.headers;
        resolve({ status: res.statusCode, build: h['x-afldb-build'] ?? null, worker: h['x-afldb-worker'] ?? null,
          cache: h['x-nextjs-cache'] ?? null, cacheControl: h['cache-control'] ?? null,
          setCookie: (h['set-cookie'] || []).map((c) => c.split('=')[0]), ...witness(body), at: new Date().toISOString() });
      });
    }).on('error', reject);
  });
}

async function replay() {
  if (!fs.existsSync(JAR)) { rec.outcome = 'hashes-only'; rec.reason = 'no jar'; return; }
  let jar;
  try { jar = JSON.parse(fs.readFileSync(JAR, 'utf8')); } catch { throw new Error('jar unreadable'); } // A-011: never quote the jar
  const bp = Array.isArray(jar) ? jar.find((c) => c && c.name === '__prerender_bypass') : null;
  if (!bp || !bp.secure) { rec.outcome = 'hashes-only'; rec.reason = 'jar has no Secure __prerender_bypass'; return; }
  rec.bypassIdHash12 = hash12(bp.value);
  rec.cookiesSent = jar.map((c) => c.name).sort();
  const header = jar.map((c) => `${c.name}=${c.value}`).join('; ');
  rec.answers = [];
  for (let i = 0; i < 4; i += 1) rec.answers.push(await get(header));
  rec.workers = [...new Set(rec.answers.map((a) => a.worker))].sort();
  const A = rec.answers;
  if (A.every((a) => a.banner)) rec.outcome = 'survived';
  else if (A.every((a) => !a.banner && Boolean(a.cache))) rec.outcome = 'inert';
  else rec.outcome = 'mixed';
  rec.bannerValues = [...new Set(A.map((a) => a.bannerValue))];
  rec.siteDesigns = [...new Set(A.map((a) => a.siteDesign))];
  rec.anomaly = A.some((a) => a.status !== 200 || a.build !== expectBuild);
  if (rec.anomaly) exitCode = 3;
}

(mode === 'mint' ? mint() : mode === 'replay' ? replay() : Promise.reject(new Error('mode must be mint or replay')))
  .then(() => {
    rec.finishedAt = new Date().toISOString();
    fs.writeFileSync(outFile, JSON.stringify(rec, null, 2), { mode: 0o600 });
    if (mode === 'mint') console.log(`E8 mint: jar ${rec.jarUsable ? 'usable' : 'unusable'}; positive control ${rec.pass ? 'met' : 'not met'}; blocked ${rec.blocked.length}`);
    else console.log(`E8 replay: OBSERVED ${rec.outcome}${rec.anomaly ? ' (anomaly: status or build)' : ''}; blocked ${rec.blocked.length}`);
    console.log(JSON.stringify(rec, null, 2));
    process.exit(exitCode);
  })
  .catch((e) => { rec.error = String(e && e.message); try { fs.writeFileSync(outFile, JSON.stringify(rec, null, 2), { mode: 0o600 }); } catch { /* */ } console.error('FAILED', rec.error); process.exit(1); });
