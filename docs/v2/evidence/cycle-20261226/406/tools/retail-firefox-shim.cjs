// Lets the Playwright-style probes drive Mozilla's own Firefox release (unpacked, not installed) over WebDriver BiDi through
// puppeteer-core. Only the calls the probes use. Copy to <dir>/node_modules/@playwright/test/index.js, put puppeteer-core and
// axe-core beside it, and pass <dir> as the probes' <repo>. AFLDB_FF_EXE names firefox.exe; AFLDB_FF_HEADED=1 shows the window.
'use strict';
const puppeteer = require('puppeteer-core');
const scheme = { light: 1, dark: 0 }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const once = async (fn, ms = 20000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('timeout'); await sleep(100); } };
// a CSS selector with an optional trailing :has-text("..."), resolved each time it is used
class Loc {
  constructor(page, sel, i = 0) { const m = /^(.*):has-text\("(.*)"\)$/.exec(sel); this.page = page; this.css = m ? m[1] : sel; this.text = m ? m[2] : null; this.i = i; }
  first() { return new Loc(this.page, this.text === null ? this.css : `${this.css}:has-text("${this.text}")`, 0); }
  nth(i) { return new Loc(this.page, this.text === null ? this.css : `${this.css}:has-text("${this.text}")`, i); }
  async all() { const h = await this.page.p.$$(this.css); if (this.text === null) return h; const r = []; for (const x of h) if (await x.evaluate((e, t) => e.textContent.includes(t), this.text)) r.push(x); return r; }
  async count() { return (await this.all()).length; }
  handle() { return once(async () => (await this.all())[this.i]); }
  async getAttribute(n) { return (await this.handle()).evaluate((e, k) => e.getAttribute(k), n); }
  async evaluate(f, a) { return (await this.handle()).evaluate(f, a); }
  async focus() { await (await this.handle()).focus(); }
  async click() { await (await this.handle()).click(); }
  async hover() { await (await this.handle()).hover(); }
  async boundingBox() { return (await this.handle()).boundingBox(); }
  async scrollIntoViewIfNeeded() { await (await this.handle()).evaluate((e) => { const r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) e.scrollIntoView({ block: 'center', inline: 'center' }); }); }
}
class Page {
  constructor(p, ctx) {
    this.p = p; this.ctx = ctx;
    this.keyboard = { press: async (k) => { const parts = k.split('+'); const key = parts.pop(); for (const m of parts) await p.keyboard.down(m); await p.keyboard.press(key); for (const m of parts.reverse()) await p.keyboard.up(m); }, type: (t) => p.keyboard.type(t) };
    this.mouse = { move: (x, y) => p.mouse.move(x, y), click: (x, y) => p.mouse.click(x, y) };
  }
  async goto(u, o = {}) { const r = await this.p.goto(u, { waitUntil: o.waitUntil || 'load', timeout: o.timeout || 60000 }); return r && { status: () => r.status() }; }
  reload() { return this.p.reload({ waitUntil: 'load' }); }
  url() { return this.p.url(); }
  evaluate(f, a) { return typeof f === 'string' ? this.p.evaluate(f) : this.p.evaluate(f, a); }
  waitForTimeout(ms) { return sleep(ms); }
  async fill(s, v) { const h = await this.p.waitForSelector(s); await h.click(); await this.p.evaluate((q) => { document.querySelector(q).select?.(); }, s); await this.p.keyboard.type(v); }
  async click(s) { await (await this.p.waitForSelector(s)).click(); }
  async waitForURL(f, o = {}) { await once(() => f(new URL(this.p.url())), o.timeout); }
  locator(s) { return new Loc(this, s); }
  viewportSize() { return this.ctx.o.viewport; }
  async setViewportSize(v) { this.ctx.o.viewport = v; await this.p.setViewport({ ...v, deviceScaleFactor: this.ctx.o.deviceScaleFactor || 1 }); }
  screenshot(o) { return this.p.screenshot({ path: o.path, fullPage: !!o.fullPage, clip: o.clip }); }
  waitForSelector(s, o = {}) { return this.p.waitForSelector(s, { timeout: o.timeout || 10000, hidden: o.state === 'detached' || o.state === 'hidden' }); }
}
class Ctx {
  constructor(b, c, o) { this.b = b; this.c = c; this.o = o; this.scripts = []; this.cook = o.storageState ? o.storageState.cookies : []; }
  async addCookies(l) { this.cook = this.cook.concat(l.map((c) => (c.url ? { name: c.name, value: c.value, domain: new URL(c.url).hostname, path: '/' } : c))); }
  async addInitScript(f, a) { this.scripts.push([f, a]); }
  async route() { /* the health beacon only reaches the isolated database */ }
  async newPage() {
    const p = await this.c.newPage(); const { viewport = { width: 1280, height: 720 }, deviceScaleFactor = 1 } = this.o;
    await p.setViewport({ ...viewport, deviceScaleFactor }).catch(() => p.setViewport({ ...viewport }));
    if (this.cook.length) await this.c.setCookie(...this.cook.map(({ name, value, domain, path, httpOnly, secure, sameSite }) => ({ name, value, domain, path, httpOnly: !!httpOnly, secure: !!secure, ...(sameSite && sameSite !== 'None' ? { sameSite } : {}) })));
    for (const [f, a] of this.scripts) await p.evaluateOnNewDocument(f, a);
    return new Page(p, this);
  }
  cookies() { return this.c.cookies(); }
  async storageState() { return { cookies: await this.c.cookies(), origins: [] }; }
  close() { return this.c.close(); }
}
exports.firefox = {
  async launch() {
    // the colour scheme is a browser-wide preference in stock Firefox, so light and dark contexts use separate browser processes
    const open = {}; const get = (s) => (open[s] ??= puppeteer.launch({ browser: 'firefox', executablePath: process.env.AFLDB_FF_EXE, headless: process.env.AFLDB_FF_HEADED !== '1', extraPrefsFirefox: { 'layout.css.prefers-color-scheme.content-override': scheme[s], ...(process.env.AFLDB_FF_REDUCED === '1' ? { 'ui.prefersReducedMotion': 1 } : {}) } }));
    const first = await get('light'); const v = await first.version();
    return { version: () => v.replace(/^firefox\//i, ''), newContext: async (o = {}) => { const b = await get(o.colorScheme === 'dark' ? 'dark' : 'light'); return new Ctx(b, await b.createBrowserContext(), o); }, close: async () => { for (const b of Object.values(open)) await (await b).close(); } };
  },
};
