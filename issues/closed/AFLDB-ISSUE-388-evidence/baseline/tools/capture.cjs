'use strict';
// ISSUE-388 P1.0 baseline capture (throwaway; runs on the DEV host against two loopback builds).
// Usage: node capture.cjs <config.json>
// Never prints a secret, a password, a TOTP code or a DSN.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const req = createRequire(path.join(cfg.builds.a.repo, 'package.json'));
const { chromium } = req('@playwright/test');
const { normaliseHtml } = require(cfg.normaliser);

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
const env = readEnv(path.join(cfg.builds.a.repo, '.env'));

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function betaCookie() {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600,
    epoch: Number(env.AFLDB_BETA_EPOCH ?? 1) };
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

const ROUTES = cfg.routes; // [{name, path, audience: public|anon|admin, expect}]
const VIEWPORTS = [{ w: 1440, h: 900 }, { w: 834, h: 1112 }, { w: 390, h: 844 }];
const THEMES = ['light', 'dark'];
const STYLE_SELECTORS = [
  ['html', 'html'], ['body', 'body'], ['.site-header', '.site-header'], ['.brand', '.brand'],
  ['first h1', 'h1'], ['first table header', 'th'], ['first table cell', 'td'], ['first link', 'a'],
  ['.site-footer', '.site-footer'], ['.tab-bar', '.tab-bar'],
];
const STYLE_PROPS = [
  'display', 'position', 'visibility', 'color', 'background-color', 'background-image',
  'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
  'text-transform', 'text-decoration-line', 'text-align',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top-width', 'border-top-style', 'border-top-color', 'border-bottom-width', 'border-bottom-style',
  'border-bottom-color', 'border-radius', 'box-shadow', 'width', 'height', 'max-width', 'gap',
  'grid-template-columns', 'flex-direction', 'z-index', 'opacity',
];

const meta = { startedAt: new Date().toISOString(), builds: {}, logins: [], fetch: [], captures: [], consoleErrors: [] };
const COMMON_HEADERS = { 'x-afldb-run-tag': cfg.runTag };

// Nothing leaves loopback: any request to another host (e.g. a gate redirect to AFLDB_BASE_URL) is aborted.
async function guard(ctx) {
  await ctx.route('**/*', (route) => {
    const h = new URL(route.request().url()).hostname;
    if (h === '127.0.0.1') return route.continue();
    meta.blocked = (meta.blocked ?? 0) + 1;
    return route.abort();
  });
}
// load, then a bounded wait for network quiet (gate-redirected prefetches never finish), then fonts.
async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => { meta.idleTimeouts = (meta.idleTimeouts ?? 0) + 1; });
  await page.evaluate(() => document.fonts.ready);
  await sleep(500);
}

async function newCtx(browser, build, audience, viewport, theme, adminState) {
  const base = cfg.builds[build].base;
  const ctx = await browser.newContext({
    viewport: { width: viewport.w, height: viewport.h }, deviceScaleFactor: 1,
    extraHTTPHeaders: COMMON_HEADERS,
    storageState: audience === 'admin' ? adminState[build] : undefined,
  });
  const cookies = [{ name: 'afldb_consent', value: 'declined', url: base }];
  if (audience === 'public') cookies.push({ name: 'afldb_beta', value: betaCookie(), url: base });
  await ctx.addCookies(cookies);
  await guard(ctx);
  if (theme) await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch (e) { /* */ } }, theme);
  return ctx;
}

async function login(browser, build) {
  const base = cfg.builds[build].base;
  // Each sign-in uses a fresh TOTP step (the app refuses a replayed step).
  await sleep(30000 - (Date.now() % 30000) + 1500);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: COMMON_HEADERS });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  await guard(ctx);
  const page = await ctx.newPage();
  const r = await page.goto(`${base}/admin/login`, { waitUntil: 'load' });
  await settle(page);
  if (r.status() !== 200) throw new Error(`login page ${build} status ${r.status()}`);
  await page.fill('input[name=email]', cfg.admin.email);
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

async function main() {
  mkdir(OUT);
  for (const b of ['a', 'b']) {
    meta.builds[b] = { base: cfg.builds[b].base, buildId: fs.readFileSync(path.join(cfg.builds[b].repo, '.next/BUILD_ID'), 'utf8').trim() };
  }
  const browser = await chromium.launch();
  meta.browser = { name: 'chromium', version: browser.version() };
  const adminState = {};
  for (const b of ['a', 'b']) adminState[b] = await login(browser, b);

  // (b) served HTML, A and B interleaved per route.
  const vp = VIEWPORTS[0];
  const ctxs = {};
  for (const b of ['a', 'b']) {
    ctxs[b] = {};
    for (const aud of ['public', 'anon', 'admin']) ctxs[b][aud] = await newCtx(browser, b, aud, vp, null, adminState);
  }
  const control = [];
  for (const route of ROUTES) {
    const rec = { name: route.name, path: route.path, audience: route.audience };
    for (const b of ['a', 'b']) {
      const resp = await ctxs[b][route.audience].request.get(cfg.builds[b].base + route.path, {
        maxRedirects: 0, failOnStatusCode: false,
        headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
      });
      const status = resp.status();
      const body = await resp.body();
      meta.fetch.push({ build: b, name: route.name, status, at: new Date().toISOString(),
        cacheHeader: resp.headers()['x-nextjs-cache'] ?? null, cacheControl: resp.headers()['cache-control'] ?? null });
      if (status !== route.expect) throw new Error(`${b} ${route.path} status ${status}, expected ${route.expect}`);
      const html = body.toString('utf8');
      const norm = normaliseHtml(html, { buildId: meta.builds[b].buildId });
      const kind = route.audience === 'admin' ? 'staff-private' : 'committable';
      mkdir(path.join(OUT, 'html', b, kind)); mkdir(path.join(OUT, 'norm', b, kind));
      fs.writeFileSync(path.join(OUT, 'html', b, kind, `${route.name}.html`), body, { mode: 0o600 });
      fs.writeFileSync(path.join(OUT, 'norm', b, kind, `${route.name}.html`), norm, { mode: 0o600 });
      rec[b] = { status, rawSha256: sha256(body), normSha256: sha256(Buffer.from(norm)), bytes: body.length };
    }
    rec.equal = rec.a.normSha256 === rec.b.normSha256;
    control.push(rec);
  }
  fs.writeFileSync(path.join(OUT, 'control.json'), JSON.stringify(control, null, 2));
  for (const b of ['a', 'b']) for (const aud of Object.keys(ctxs[b])) await ctxs[b][aud].close();
  const unequal = control.filter((r) => !r.equal).map((r) => r.name);
  meta.controlUnequal = unequal;
  if (cfg.htmlOnly) { meta.finishedAt = new Date().toISOString(); fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2)); await browser.close(); return; }

  // (c) captures and computed styles from build A.
  mkdir(path.join(OUT, 'images'));
  const styles = {};
  for (const theme of THEMES) {
    for (const v of VIEWPORTS) {
      const c = {};
      for (const aud of ['public', 'anon', 'admin']) c[aud] = await newCtx(browser, 'a', aud, v, theme, adminState);
      for (const route of ROUTES) {
        const page = await c[route.audience].newPage();
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
        page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 300)}`));
        const resp = await page.goto(cfg.builds.a.base + route.path, { waitUntil: 'load' });
        if (resp.status() !== route.expect) throw new Error(`capture ${route.path} status ${resp.status()}`);
        await settle(page);
        const dataTheme = await page.evaluate(() => document.documentElement.dataset.theme ?? null);
        if (dataTheme !== theme) throw new Error(`capture ${route.path} theme ${dataTheme}, expected ${theme}`);
        const file = `${route.name}__${v.w}x${v.h}__${theme}.png`;
        await page.screenshot({ path: path.join(OUT, 'images', file), fullPage: true, animations: 'disabled', caret: 'hide' });
        const computed = await page.evaluate(([sels, props]) => {
          const o = {};
          for (const [label, sel] of sels) {
            const el = document.querySelector(sel);
            if (!el) { o[label] = null; continue; }
            const cs = getComputedStyle(el);
            const p = {};
            for (const k of props) p[k] = cs.getPropertyValue(k);
            o[label] = p;
          }
          return o;
        }, [STYLE_SELECTORS, STYLE_PROPS]);
        styles[`${route.name}__${v.w}x${v.h}__${theme}`] = computed;
        meta.captures.push({ file, status: resp.status(), at: new Date().toISOString() });
        if (errors.length) meta.consoleErrors.push({ file, errors });
        await page.close();
      }
      for (const aud of Object.keys(c)) await c[aud].close();
    }
  }
  fs.writeFileSync(path.join(OUT, 'computed-style.json'), JSON.stringify({ selectors: STYLE_SELECTORS, properties: STYLE_PROPS, captures: styles }, null, 2));

  // (d) CSS transfer bytes of `/` (build A, fresh context, 1440x900, stored light).
  const cssCtx = await newCtx(browser, 'a', 'public', VIEWPORTS[0], 'light', adminState);
  const page = await cssCtx.newPage();
  const sheets = [];
  page.on('response', (r) => { if (r.request().resourceType() === 'stylesheet') sheets.push(r); });
  await page.goto(cfg.builds.a.base + '/', { waitUntil: 'load' });
  await settle(page);
  const css = [];
  for (const r of sheets) {
    const sizes = await r.request().sizes();
    const body = await r.body();
    css.push({ path: new URL(r.url()).pathname, status: r.status(), contentEncoding: r.headers()['content-encoding'] ?? null,
      transferBodyBytes: sizes.responseBodySize, headerBytes: sizes.responseHeadersSize, decodedBytes: body.length });
  }
  await cssCtx.close();
  fs.writeFileSync(path.join(OUT, 'css-bytes.json'), JSON.stringify({ route: '/', build: 'a', stylesheets: css,
    totalTransferBodyBytes: css.reduce((s, x) => s + x.transferBodyBytes, 0),
    totalDecodedBytes: css.reduce((s, x) => s + x.decodedBytes, 0) }, null, 2));

  await browser.close();
  meta.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2));
  console.log('DONE control unequal:', JSON.stringify(unequal));
}

main().catch((e) => {
  meta.error = String(e && e.message);
  try { fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2)); } catch { /* */ }
  console.error('FAILED', e && e.message);
  process.exit(1);
});
