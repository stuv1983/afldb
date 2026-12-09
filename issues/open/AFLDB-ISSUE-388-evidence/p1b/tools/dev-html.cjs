// deploy | ISSUE-388 P1b DEV ordinary-session Classic witness and normalised HTML comparison
'use strict';
// ISSUE-388 P1b DEV deploy (9 Dec 2026; adapted from p1a/tools/dev-html.cjs): an ORDINARY session against the deployed
// DEV cluster, through localhost only. `/` and `/about` with a minted beta claim (src/lib/auth/tokens.ts format), `/beta`
// and `/admin/login` with no claim; every request declines consent and sends x-afldb-run-tag. For each route: status,
// cache headers, build and worker headers, the Classic witness (data-site-layout on <html>, class site-header, no
// data-site-design, no data-preview-banner). PASS needs every route 200 with the Classic witness and the expected build.
// INFO only: the frozen P1.0 normaliser's output hashed and compared with the P1b candidate's normSha256 (fonts run,
// results/fonts-be3591b2/e1/html-compare.json); data or Classic settings may have moved since. Public pages only: no staff
// HTML is written. Never prints a secret.
// Usage: node dev-html.cjs <co> <base-url> <build-id> <normaliser.cjs> <html-compare.json> <out-dir> <run-tag>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const [co, base, buildId, normaliserFile, candFile, outDir, runTag] = process.argv.slice(2);
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base)) throw new Error('refuse: base must be localhost or 127.0.0.1');
const { chromium } = createRequire(path.join(co, 'package.json'))('@playwright/test');
const { normaliseHtml } = require(path.resolve(normaliserFile));
const cand = Object.fromEntries(JSON.parse(fs.readFileSync(candFile, 'utf8')).results.map((r) => [r.name, r]));
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const b64u = (buf) => Buffer.from(buf).toString('base64url');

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
const env = readEnv(path.join(co, '.env'));
function betaCookie() {
  const payload = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'probe',
    exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
  const mac = crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest();
  return `${b64u(payload)}.${b64u(mac)}`;
}

const ROUTES = [
  { name: 'home', path: '/', audience: 'public', expect: 200 },
  { name: 'about', path: '/about', audience: 'public', expect: 200 },
  { name: 'beta', path: '/beta', audience: 'anon', expect: 200 },
  { name: 'admin-login', path: '/admin/login', audience: 'anon', expect: 200 },
];

async function main() {
  fs.mkdirSync(path.join(outDir, 'norm'), { recursive: true, mode: 0o700 });
  const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
  const out = { at: new Date().toISOString(), base, buildId, browser: { name: 'chromium', version: browser.version() },
    reference: 'p1b/results/fonts-be3591b2/e1/html-compare.json (cand)', routes: [] };
  try {
    for (const route of ROUTES) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': runTag } });
      const cookies = [{ name: 'afldb_consent', value: 'declined', url: base }];
      if (route.audience === 'public') cookies.push({ name: 'afldb_beta', value: betaCookie(), url: base });
      await ctx.addCookies(cookies);
      const resp = await ctx.request.get(base + route.path, { maxRedirects: 0, failOnStatusCode: false,
        headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
      const h = resp.headers();
      const body = (await resp.body()).toString('utf8');
      const norm = normaliseHtml(body, { buildId });
      fs.writeFileSync(path.join(outDir, 'norm', `${route.name}.html`), norm, { mode: 0o600 });
      const witness = {
        classicHtmlMarker: /<html\b[^>]*\sdata-site-layout=/.test(body),
        classicHeaderMarker: /class="(?:[^"]*\s)?site-header(?:\s[^"]*)?"/.test(body),
        siteDesignMarker: (/data-site-design="([^"]*)"/.exec(body) || [null, null])[1],
        previewBanner: /data-preview-banner/.test(body),
        stylesheetLinks: (body.match(/<link\b[^>]*rel="stylesheet"/g) || []).length,
      };
      const classic = witness.classicHtmlMarker && witness.classicHeaderMarker && witness.siteDesignMarker === null && !witness.previewBanner;
      const normSha256 = sha256(Buffer.from(norm));
      const candNorm = cand[route.name]?.cand?.normSha256 ?? null;
      out.routes.push({ ...route, status: resp.status(), statusOk: resp.status() === route.expect,
        cache: h['x-nextjs-cache'] ?? null, cacheControl: h['cache-control'] ?? null, build: h['x-afldb-build'] ?? null,
        worker: h['x-afldb-worker'] ?? null, bytes: Buffer.byteLength(body), rawSha256: sha256(Buffer.from(body)), witness, classic,
        normSha256, candNormSha256: candNorm, equalToP1bCandidate: candNorm !== null && candNorm === normSha256 });
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  out.pass = out.routes.every((r) => r.statusOk && r.classic && r.build === buildId);
  out.infoAllEqualToP1bCandidate = out.routes.every((r) => r.equalToP1bCandidate);
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.pass ? 0 : 1);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
