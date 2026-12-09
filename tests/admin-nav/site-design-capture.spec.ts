// tests | Playwright spec capturing ISSUE-388 screenshots, computed styles and design checks per viewport
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

import {
  AFLW_PRIMARY_NAV,
  PRIMARY_NAV,
  toolNavFor,
  type GridNavAudience,
} from '../../src/lib/site-nav-model';
import { SITE_LAYOUTS, SITE_THEMES } from '../../src/lib/site-settings';

/**
 * AFLDB-ISSUE-388 plan 5.3 / 5.6: the visual evidence capture, one project per
 * viewport (capture-1440, capture-834, capture-390).
 *
 * `classic` mode (the default) mirrors
 * issues/open/AFLDB-ISSUE-388-evidence/baseline/tools/capture.cjs (same
 * selectors, same 39 properties, same settle rules, same JSON shape) so a P1a
 * capture stays comparable to the P1.0 baseline. The two P1b modes add the
 * design shells (preview as a super admin, or live on an env-unready build).
 *
 *   AFLDB_E2E_EVIDENCE_DIR        required: images/ and the JSON files go here
 *   AFLDB_E2E_CAPTURE_ROUTES      JSON [{name,path,audience:'public'|'anon'|'admin',expect}]
 *   AFLDB_E2E_SESSION_SECRET      mints the beta cookie for `public` routes (never printed)
 *   AFLDB_E2E_BETA_EPOCH          beta epoch for that cookie (default 1)
 *   AFLDB_E2E_CAPTURE_BANNER      "1" also runs the classic banner-on pass (classic mode only)
 *   AFLDB_E2E_CAPTURE_MODE        classic (default) | preview | live
 *   AFLDB_E2E_CAPTURE_DESIGNS     preview mode, required: comma list of footy-record,stats-desk,club-archive
 *   AFLDB_E2E_CAPTURE_EXPECT_DESIGN
 *                                 live mode, required: the design the env-unready build serves
 *   AFLDB_E2E_CONSENT             declined (default) | unanswered. unanswered sets NO afldb_consent
 *                                 cookie (plan 5.6 item 3); the consent-banner styles are then recorded
 *   AFLDB_E2E_RUN_TAG             (config) x-afldb-run-tag header on every request, every context
 *   AFLDB_E2E_LOOPBACK_ONLY       (config) black-hole proxy; every context also has a route guard
 *
 * Modes:
 *   classic  Classic captures, P1.0-compatible. `public` routes get a minted beta cookie, `anon` get
 *            nothing, `admin` uses the project's signed-in state. The banner pass (admin previewing
 *            Classic) is unchanged.
 *   preview  Per design: an admin context starts the preview through /admin/settings, then every
 *            route is captured as the previewing admin. Public routes must carry exactly one
 *            [data-site-design="<design>"] and the active banner; staff routes (audience `admin`)
 *            must carry no design wrapper and no element with a `ds-` class token; `anon` routes
 *            are skipped (a signed-in admin is redirected from /admin/login; /beta and /admin/login
 *            are covered by live mode). Also per design: states (consent, menu-open, tray-empty and
 *            tray-two for Stats Desk, toggled, system-dark, system-light, ended), nav parity
 *            (including the AFLW swap and the Grid Solver audience) and preset/layout equality.
 *   live     No admin, no preview, no sign-in: run with `--no-deps` (the `setup` project needs admin
 *            credentials). `public` routes get the beta cookie, `anon` none, `admin` routes are
 *            skipped. Public routes must carry exactly one [data-site-design="<design>"] and no
 *            banner; `anon` routes must carry no design. The route named `unmatched` also proves
 *            plan 5.6 item 4: no React hydration error in the console and no
 *            RECOVERABLE_HYDRATION_ERROR health event (the beacon is answered 204 inside the
 *            browser, so nothing is written). The verdict is recorded in capture-meta.
 *
 * Outputs (<w> is the viewport width, <d> the design):
 *   classic: images/<name>__<w>x<h>__<theme>.png (+ __banner), computed-style[-banner].<w>.json,
 *            capture-meta.<w>.json (unchanged)
 *   preview/live: images/<mode>/<d>/<name>__<w>x<h>__<theme>[__<state>].png,
 *            computed-style.<mode>.<d>.<w>.json, capture-meta.<mode>.<d>.<w>.json
 *   Theme token: light | dark | unset (system frames: nothing stored, colorScheme emulated). The
 *   `toggled` frame is named for the stored scheme it STARTED from (light) and ends dark.
 *   capture-meta also carries `skipped`, `navParity` and `presetLayoutEquality` (preview mode) and,
 *   on every capture, `hydration` (console matches and health-event types).
 *
 * Every context declines (or leaves unanswered) the consent banner, keeps the loopback route guard
 * and the run-tag header, and never sends a request off loopback.
 */

const STATE_PATH = resolve('tests/admin-nav/.auth/state.json');
const LOOPBACK = new Set(['127.0.0.1', 'localhost']);
const CLAIM_COOKIE = 'afldb_design_preview';
const CONSENT_COOKIE = 'afldb_consent';
const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];
type Audience = 'public' | 'anon' | 'admin';
type Mode = 'classic' | 'preview' | 'live';
type Consent = 'declined' | 'unanswered';
type CaptureRoute = { name: string; path: string; audience: Audience; expect: number };
type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;
type Styles = Record<string, Record<string, string> | null>;
type Selectors = Array<[string, string]>;

const DESIGNS = ['footy-record', 'stats-desk', 'club-archive'] as const;
type DesignName = (typeof DESIGNS)[number];

// Same element list and properties as capture.cjs:57-71 (classic mode only).
const STYLE_SELECTORS: Selectors = [
  ['html', 'html'], ['body', 'body'], ['.site-header', '.site-header'], ['.brand', '.brand'],
  ['first h1', 'h1'], ['first table header', 'th'], ['first table cell', 'td'], ['first link', 'a'],
  ['.site-footer', '.site-footer'], ['.tab-bar', '.tab-bar'],
];
// R5-388-03: the element list for a design frame. The consent entries are null unless the banner shows.
const DESIGN_STYLE_SELECTORS: Selectors = [
  ['html', 'html'], ['body', 'body'], ['.site-design', '.site-design'], ['main#main', 'main#main'],
  ['first h1', 'h1'], ['first table header', 'th'], ['first table cell', 'td'], ['first main link', 'main a'],
  ['first .split', '.split'], ['first .panel', '.panel'],
  ['.consent-banner', '.consent-banner'], ['.consent-banner button', '.consent-banner button'],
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
const HYDRATION_RE = /hydrat|react error #418/i;

const aborted: string[] = [];
const healthLog: Array<{ eventType: string | null; route: string | null }> = [];
let idleTimeouts = 0;

// ---------------------------------------------------------------------------
// Inputs and outputs
// ---------------------------------------------------------------------------

function readMode(): Mode {
  const raw = process.env.AFLDB_E2E_CAPTURE_MODE ?? 'classic';
  if (raw !== 'classic' && raw !== 'preview' && raw !== 'live') {
    throw new Error(`AFLDB_E2E_CAPTURE_MODE must be classic, preview or live (got "${raw}")`);
  }
  return raw;
}

function readDesign(value: string, variable: string): DesignName {
  if (!(DESIGNS as readonly string[]).includes(value)) {
    throw new Error(`${variable}: "${value}" is not one of ${DESIGNS.join(', ')}`);
  }
  return value as DesignName;
}

function readTargets(mode: Mode): string[] {
  if (mode === 'classic') return ['classic'];
  if (mode === 'live') {
    const design = process.env.AFLDB_E2E_CAPTURE_EXPECT_DESIGN;
    if (!design) throw new Error('AFLDB_E2E_CAPTURE_EXPECT_DESIGN is required in live mode');
    return [readDesign(design, 'AFLDB_E2E_CAPTURE_EXPECT_DESIGN')];
  }
  const raw = process.env.AFLDB_E2E_CAPTURE_DESIGNS;
  if (!raw) throw new Error('AFLDB_E2E_CAPTURE_DESIGNS is required in preview mode');
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean)
    .map((s) => readDesign(s, 'AFLDB_E2E_CAPTURE_DESIGNS'));
  if (list.length === 0) throw new Error('AFLDB_E2E_CAPTURE_DESIGNS is empty');
  return [...new Set(list)];
}

function readConsent(): Consent {
  const raw = process.env.AFLDB_E2E_CONSENT ?? 'declined';
  if (raw !== 'declined' && raw !== 'unanswered') {
    throw new Error(`AFLDB_E2E_CONSENT must be declined or unanswered (got "${raw}")`);
  }
  return raw;
}

const MODE = readMode();
const TARGETS = readTargets(MODE);
const CONSENT = readConsent();

function evidenceDir(): string {
  const dir = process.env.AFLDB_E2E_EVIDENCE_DIR;
  expect(dir, 'AFLDB_E2E_EVIDENCE_DIR is not set').toBeTruthy();
  mkdirSync(dir!, { recursive: true });
  return dir!;
}

function readRoutes(): CaptureRoute[] {
  const raw = process.env.AFLDB_E2E_CAPTURE_ROUTES;
  expect(raw, 'AFLDB_E2E_CAPTURE_ROUTES is not set').toBeTruthy();
  const parsed: unknown = JSON.parse(raw!);
  expect(Array.isArray(parsed) && parsed.length > 0, 'AFLDB_E2E_CAPTURE_ROUTES must be a non-empty JSON array').toBe(true);
  return (parsed as CaptureRoute[]).map((r) => {
    expect(
      typeof r.name === 'string' && typeof r.path === 'string' && typeof r.expect === 'number'
        && ['public', 'anon', 'admin'].includes(r.audience),
      `bad capture route ${JSON.stringify(r)}`,
    ).toBe(true);
    return r;
  });
}

/** `/` as the capture list names it, for the state frames. */
function homeRoute(): CaptureRoute {
  return readRoutes().find((r) => r.path === '/' && r.audience === 'public')
    ?? { name: 'home', path: '/', audience: 'public', expect: 200 };
}

/** Read-modify-write a JSON evidence file, so a worker restart cannot drop earlier entries. */
function mergeJson(file: string, update: (current: Record<string, unknown>) => void): void {
  const path = join(evidenceDir(), file);
  let current: Record<string, unknown> = {};
  if (existsSync(path)) {
    try {
      current = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    } catch {
      current = {};
    }
  }
  update(current);
  writeFileSync(path, `${JSON.stringify(current, null, 2)}\n`);
}

function viewport(): { width: number; height: number } {
  const vp = test.info().project.use.viewport;
  expect(vp, 'the capture project must set a viewport').toBeTruthy();
  return vp!;
}

type Shot = {
  design: string;
  name: string;
  /** light | dark | unset */
  themeLabel: string;
  state?: string;
  /** classic banner pass only */
  banner?: boolean;
};

/** File names for one capture; classic mode keeps the P1a names exactly. */
function sinks(shot: Shot, vp: { width: number; height: number }) {
  const key = `${shot.name}__${vp.width}x${vp.height}__${shot.themeLabel}${shot.state ? `__${shot.state}` : ''}`;
  if (MODE === 'classic') {
    const file = `${key}${shot.banner ? '__banner' : ''}.png`;
    return {
      key,
      file,
      image: join('images', file),
      styleFile: `computed-style${shot.banner ? '-banner' : ''}.${vp.width}.json`,
      metaFile: `capture-meta.${vp.width}.json`,
    };
  }
  const tag = `${MODE}.${shot.design}.${vp.width}`;
  const file = `${key}.png`;
  return {
    key,
    file,
    image: join('images', MODE, shot.design, file),
    styleFile: `computed-style.${tag}.json`,
    metaFile: `capture-meta.${tag}.json`,
  };
}

function metaFileFor(design: string, vp = viewport()): string {
  return MODE === 'classic' ? `capture-meta.${vp.width}.json` : `capture-meta.${MODE}.${design}.${vp.width}.json`;
}

// ---------------------------------------------------------------------------
// Contexts
// ---------------------------------------------------------------------------

const b64u = (buf: Buffer) => buf.toString('base64url');

/** Beta cookie exactly as capture.cjs:34-41. */
function betaCookieValue(): string {
  const secret = process.env.AFLDB_E2E_SESSION_SECRET;
  expect(secret, 'AFLDB_E2E_SESSION_SECRET is not set (needed for `public` routes)').toBeTruthy();
  const claim = {
    v: 1,
    kind: 'beta',
    sub: 'probe',
    exp: Math.floor(Date.now() / 1000) + 6 * 3600,
    epoch: Number(process.env.AFLDB_E2E_BETA_EPOCH ?? 1),
  };
  const payload = Buffer.from(JSON.stringify(claim));
  const mac = createHmac('sha256', secret!).update(payload).digest();
  return `${b64u(payload)}.${b64u(mac)}`;
}

async function installGuard(context: BrowserContext): Promise<void> {
  await context.route('**/*', (route) => {
    let url: URL;
    try {
      url = new URL(route.request().url());
    } catch {
      return route.continue();
    }
    if (!/^(https?|wss?):$/.test(url.protocol) || LOOPBACK.has(url.hostname)) {
      return route.continue();
    }
    aborted.push(url.hostname);
    return route.abort();
  });
}

/**
 * The page's own health beacon is answered inside the browser (204), so a
 * hydration error is recorded here and never written to the application's
 * health table. Registered after the guard, so it runs first.
 */
async function installHealthSink(context: BrowserContext): Promise<void> {
  await context.route('**/api/health-event', async (route) => {
    const request = route.request();
    let eventType: string | null = null;
    try {
      const body = JSON.parse(request.postData() ?? '{}') as { eventType?: unknown };
      eventType = typeof body.eventType === 'string' ? body.eventType : null;
    } catch {
      eventType = null;
    }
    healthLog.push({ eventType, route: request.headers().referer ?? null });
    await route.fulfill({ status: 204 });
  });
}

type CtxOpts = { consent?: Consent; colorScheme?: 'light' | 'dark'; compare?: number[] };

/** A stored state with the reader preferences a previous context left behind removed. */
function sanitise(state: StorageState, consent: Consent): StorageState {
  return {
    ...state,
    cookies: consent === 'unanswered' ? state.cookies.filter((c) => c.name !== CONSENT_COOKIE) : state.cookies,
    origins: state.origins.map((o) => ({
      ...o,
      localStorage: o.localStorage.filter((i) => i.name !== 'afldb-theme' && i.name !== 'afldb-compare'),
    })),
  };
}

/**
 * `browser.newContext()` does not inherit the project's `use` options (only
 * the `context` fixture does), so viewport, user agent, proxy and base URL are
 * passed explicitly. `theme` null stores nothing (system frames).
 */
async function newCtx(
  browser: Browser,
  audience: Audience,
  theme: Theme | null,
  state?: StorageState,
  opts: CtxOpts = {},
): Promise<BrowserContext> {
  const use = test.info().project.use;
  if (!use.baseURL) throw new Error('baseURL is not configured');
  const consent = opts.consent ?? CONSENT;
  let base: StorageState;
  if (state) {
    base = state;
  } else if (audience === 'admin') {
    base = JSON.parse(readFileSync(STATE_PATH, 'utf8')) as StorageState;
  } else {
    base = { cookies: [], origins: [] };
  }
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    userAgent: use.userAgent,
    deviceScaleFactor: 1,
    proxy: use.proxy,
    extraHTTPHeaders: use.extraHTTPHeaders,
    colorScheme: opts.colorScheme,
    storageState: sanitise(base, consent),
  });
  const cookies: Array<{ name: string; value: string; url: string }> = [];
  if (consent === 'declined') cookies.push({ name: CONSENT_COOKIE, value: 'declined', url: use.baseURL });
  if (audience === 'public') {
    cookies.push({ name: 'afldb_beta', value: betaCookieValue(), url: use.baseURL });
  }
  if (cookies.length) await context.addCookies(cookies);
  await installGuard(context);
  if (MODE !== 'classic') await installHealthSink(context);
  if (theme !== null) {
    await context.addInitScript((t) => {
      try {
        localStorage.setItem('afldb-theme', t);
      } catch {
        /* storage unavailable */
      }
    }, theme);
  }
  if (opts.compare) {
    await context.addInitScript((ids) => {
      try {
        localStorage.setItem('afldb-compare', JSON.stringify(ids));
      } catch {
        /* storage unavailable */
      }
    }, opts.compare);
  }
  return context;
}

async function withCtx<T>(
  browser: Browser,
  audience: Audience,
  theme: Theme | null,
  state: StorageState | undefined,
  opts: CtxOpts,
  fn: (context: BrowserContext) => Promise<T>,
): Promise<T> {
  const context = await newCtx(browser, audience, theme, state, opts);
  try {
    return await fn(context);
  } finally {
    await context.close();
  }
}

const previewStates = new Map<string, StorageState>();

/**
 * One preview started through the settings button; returns the signed-in,
 * previewing storage state (cached per design for this worker).
 */
async function previewState(browser: Browser, design: string): Promise<StorageState> {
  const cached = previewStates.get(design);
  if (cached) return cached;
  const context = await newCtx(browser, 'admin', 'light');
  try {
    const page = await context.newPage();
    await page.goto('/admin/settings');
    const button = page.locator(`[data-site-design-settings] [data-preview-start="${design}"]`);
    await expect(button).toBeVisible();
    const navigated = page.waitForEvent('framenavigated', (f) => f === page.mainFrame());
    await button.click();
    await navigated;
    await page.waitForLoadState('load');
    await expect(page.locator('[data-preview-banner="active"]')).toHaveCount(1);
    if (design !== 'classic') {
      await expect(page.locator(`[data-site-design="${design}"]`), `${design} wrapper after start`).toHaveCount(1);
    }
    const state = await context.storageState();
    previewStates.set(design, state);
    return state;
  } finally {
    await context.close();
  }
}

// ---------------------------------------------------------------------------
// Capture
// ---------------------------------------------------------------------------

/** load, then a bounded wait for network quiet, then fonts, then 500 ms (capture.cjs:86-90). */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {
    idleTimeouts += 1;
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(500);
}

/** Console errors, hydration matches and the health-event cursor for one page. */
function watch(page: Page) {
  const errors: string[] = [];
  const hydration: string[] = [];
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error') errors.push(text.slice(0, 300));
    if (HYDRATION_RE.test(text)) hydration.push(text.slice(0, 200));
  });
  page.on('pageerror', (e) => {
    const text = String(e.message);
    errors.push(`pageerror: ${text.slice(0, 300)}`);
    if (HYDRATION_RE.test(text)) hydration.push(text.slice(0, 200));
  });
  return { errors, hydration, healthFrom: healthLog.length };
}
type Probe = ReturnType<typeof watch>;

function hydrationVerdict(probe: Probe) {
  const events = healthLog.slice(probe.healthFrom).map((e) => e.eventType);
  return {
    consoleMatches: probe.hydration,
    healthEvents: events,
    failed: probe.hydration.length > 0 || events.includes('RECOVERABLE_HYDRATION_ERROR'),
  };
}

const COUNT_STRAY = () => Array.from(document.querySelectorAll('*')).filter(
  (el) => Array.from(el.classList).some((c) => c.startsWith('ds-')) && !el.closest('.site-design'),
).length;

/** No design wrapper and no element carrying a `ds-` class token (staff and anonymous frames). */
async function expectNoDesign(page: Page, label: string): Promise<void> {
  await expect(page.locator('.site-design, [data-site-design]'), `${label}: design wrapper`).toHaveCount(0);
  const ds = await page.evaluate(
    () => Array.from(document.querySelectorAll('*')).filter((el) => Array.from(el.classList).some((c) => c.startsWith('ds-'))).length,
  );
  expect(ds, `${label}: elements with a ds- class`).toBe(0);
}

/** The mode's frame expectations for one public, staff or anonymous route. */
async function expectFrame(page: Page, design: string, route: { path: string; audience: Audience }): Promise<void> {
  if (MODE === 'classic') return;
  const label = `${route.path} [${MODE}:${design}]`;
  if (MODE === 'preview') {
    await expect(page.locator('[data-preview-banner="active"]'), `${label} banner`).toHaveCount(1);
  } else {
    await expect(page.locator('[data-preview-banner]'), `${label} banner`).toHaveCount(0);
  }
  if (route.audience === 'public') {
    await expect(page.locator(`[data-site-design="${design}"]`), `${label} wrapper`).toHaveCount(1);
    await expect(page.locator('[data-site-design]'), `${label} any wrapper`).toHaveCount(1);
    await expect(page.locator('.site-design'), `${label} .site-design`).toHaveCount(1);
  } else {
    await expectNoDesign(page, label);
  }
}

async function computeStyles(page: Page, selectors: Selectors): Promise<Styles> {
  return page.evaluate(([sels, props]) => {
    const out: Record<string, Record<string, string> | null> = {};
    for (const [label, sel] of sels) {
      const el = document.querySelector(sel);
      if (!el) {
        out[label] = null;
        continue;
      }
      const cs = getComputedStyle(el);
      const p: Record<string, string> = {};
      for (const k of props) p[k] = cs.getPropertyValue(k);
      out[label] = p;
    }
    return out;
  }, [selectors, STYLE_PROPS] as const);
}

/** Screenshot, computed styles and meta for the page as it stands. */
async function snap(
  page: Page,
  shot: Shot,
  probe: Probe,
  status: number,
  extra: Record<string, unknown> = {},
): Promise<void> {
  const vp = viewport();
  const dir = evidenceDir();
  const out = sinks(shot, vp);
  mkdirSync(join(dir, dirname(out.image)), { recursive: true });

  // The check P1a left trivially true; kept so every frame inherits it.
  const stray = await page.evaluate(COUNT_STRAY);
  expect(stray, `${shot.name}: elements with a ds- class outside .site-design`).toBe(0);

  await page.screenshot({
    path: join(dir, out.image),
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
  });
  const selectors = MODE === 'classic' ? STYLE_SELECTORS : DESIGN_STYLE_SELECTORS;
  const computed = await computeStyles(page, selectors);

  mergeJson(out.styleFile, (json) => {
    json.selectors = selectors;
    json.properties = STYLE_PROPS;
    const captures = (json.captures ?? {}) as Record<string, unknown>;
    captures[out.key] = computed;
    json.captures = captures;
  });
  mergeJson(out.metaFile, (json) => {
    json.viewport = vp;
    if (MODE !== 'classic') {
      json.mode = MODE;
      json.design = shot.design;
      json.consent = extra.consent ?? CONSENT;
    }
    json.aborted = { count: aborted.length, hosts: [...new Set(aborted)].sort() };
    json.idleTimeouts = idleTimeouts;
    const captures = (json.captures ?? {}) as Record<string, unknown>;
    captures[out.file] = {
      status,
      at: new Date().toISOString(),
      consoleErrors: probe.errors,
      ...(MODE === 'classic' ? {} : { hydration: hydrationVerdict(probe), ...extra }),
    };
    json.captures = captures;
  });
}

async function waitForConsentBanner(page: Page, consent: Consent): Promise<boolean> {
  if (consent !== 'unanswered') return false;
  return page.locator('.consent-banner').waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false);
}

async function captureRoute(
  context: BrowserContext,
  route: CaptureRoute,
  design: string,
  theme: Theme,
  banner: boolean,
): Promise<void> {
  const page = await context.newPage();
  const probe = watch(page);
  try {
    const response = await page.goto(route.path, { waitUntil: 'load' });
    const status = response?.status() ?? 0;
    // In the banner pass an `anon` route (e.g. /admin/login) is visited by a
    // signed-in admin and may legitimately redirect, so its status is only recorded.
    if (!(banner && route.audience === 'anon')) {
      expect(status, `${route.path} status`).toBe(route.expect);
    }
    await settle(page);
    const consentShown = await waitForConsentBanner(page, CONSENT);

    const dataTheme = await page.evaluate(() => document.documentElement.dataset.theme ?? null);
    expect(dataTheme, `${route.path} <html data-theme>`).toBe(theme);

    if (banner) {
      await expect(page.locator('[data-preview-banner="active"]'), `${route.path} banner`).toHaveCount(1);
    }
    await expectFrame(page, design, route);
    // R3: in a design frame (preview or live), wherever the consent banner shows, its bottom edge is checked.
    const bannerPlacement = MODE !== 'classic' && consentShown && (await page.locator('.site-design').count()) > 0
      ? await expectConsentBannerPlacement(page, design, `${design} at ${viewport().width} ${route.path} ${theme}`)
      : null;

    await snap(page, { design, name: route.name, themeLabel: theme, banner }, probe, status, {
      consentBannerShown: consentShown,
      bannerPlacement,
    });
    if (MODE === 'live' && route.name === 'unmatched') {
      const verdict = hydrationVerdict(probe);
      expect(verdict.failed, `unmatched URL hydration: ${JSON.stringify(verdict)} (plan 5.6 item 4)`).toBe(false);
    }
  } finally {
    await page.close();
  }
}

async function runPass(browser: Browser, design: string, theme: Theme, state?: StorageState): Promise<void> {
  const routes = readRoutes();
  const contexts = new Map<Audience, BrowserContext>();
  const skipped: Array<{ name: string; reason: string }> = [];
  let sawUnmatched = false;
  try {
    for (const route of routes) {
      if (MODE === 'preview' && route.audience === 'anon') {
        skipped.push({ name: route.name, reason: 'anon route: a signed-in admin is redirected; covered by live mode' });
        continue;
      }
      if (MODE === 'live' && route.audience === 'admin') {
        skipped.push({ name: route.name, reason: 'admin route: live mode has no sign-in' });
        continue;
      }
      // With a preview or banner state every route is visited by the previewing admin.
      const audience: Audience = state ? 'admin' : route.audience;
      let context = contexts.get(audience);
      if (!context) {
        context = await newCtx(browser, audience, theme, state);
        contexts.set(audience, context);
      }
      if (route.name === 'unmatched' && route.audience === 'public') sawUnmatched = true;
      await captureRoute(context, route, design, theme, MODE === 'classic' && Boolean(state));
    }
  } finally {
    for (const context of contexts.values()) await context.close();
  }
  if (MODE !== 'classic') {
    mergeJson(metaFileFor(design), (json) => {
      const all = (json.skipped ?? {}) as Record<string, unknown>;
      all[theme] = skipped;
      json.skipped = all;
    });
  }
  if (MODE === 'live') {
    expect(sawUnmatched, 'AFLDB_E2E_CAPTURE_ROUTES must name a public route called `unmatched` (plan 5.6 item 4)').toBe(true);
  }
}

// ---------------------------------------------------------------------------
// States (preview mode, per design)
// ---------------------------------------------------------------------------

async function openPage(context: BrowserContext, route: CaptureRoute, design: string) {
  const page = await context.newPage();
  const probe = watch(page);
  const response = await page.goto(route.path, { waitUntil: 'load' });
  const status = response?.status() ?? 0;
  expect(status, `${route.path} status`).toBe(route.expect);
  await settle(page);
  await expectFrame(page, design, route);
  return { page, probe, status };
}

/** Visible `button[data-ds-toggle]` names, in document order, de-duplicated. */
async function visibleToggleNames(page: Page): Promise<string[]> {
  const names = await page.locator('button[data-ds-toggle]:visible').evaluateAll(
    (bs) => bs.map((b) => b.getAttribute('data-ds-toggle') ?? ''),
  );
  return [...new Set(names.filter(Boolean))];
}

const toggleFor = (page: Page, name: string) => page.locator(`button[data-ds-toggle="${name}"]:visible`).first();

async function openToggle(page: Page, name: string): Promise<void> {
  const toggle = toggleFor(page, name);
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click({ timeout: 5_000 });
  }
  await expect(toggle, `toggle "${name}" aria-expanded`).toHaveAttribute('aria-expanded', 'true');
}

async function visibleNavHrefs(page: Page): Promise<string[]> {
  return page.locator('a[data-ds-nav-item]:visible').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
}

async function stateMeta(page: Page, extra: Record<string, unknown> = {}) {
  return {
    dataTheme: await page.evaluate(() => document.documentElement.dataset.theme ?? null),
    ...extra,
  };
}

async function captureConsent(browser: Browser, design: string, state: StorageState): Promise<void> {
  const home = homeRoute();
  for (const theme of THEMES) {
    await withCtx(browser, 'admin', theme, state, { consent: 'unanswered' }, async (context) => {
      const { page, probe, status } = await openPage(context, home, design);
      await expect(page.locator('.consent-banner'), 'consent banner (unanswered)').toBeVisible();
      const bannerPlacement = await expectConsentBannerPlacement(page, design, `${design} at ${viewport().width} state consent ${theme}`);
      await snap(page, { design, name: home.name, themeLabel: theme, state: 'consent' }, probe, status, {
        consent: 'unanswered',
        bannerPlacement,
        ...(await stateMeta(page)),
      });
    });
  }
}

async function captureMenuOpen(browser: Browser, design: string, state: StorageState): Promise<void> {
  const home = homeRoute();
  await withCtx(browser, 'admin', 'light', state, {}, async (context) => {
    const { page, probe, status } = await openPage(context, home, design);
    const names = await visibleToggleNames(page);
    expect(names.length, `${design} at ${viewport().width}: at least one visible button[data-ds-toggle]`).toBeGreaterThan(0);
    for (const name of names) await openToggle(page, name);
    const opened: Record<string, string> = {};
    for (const name of names) {
      const toggle = toggleFor(page, name);
      await expect(toggle, `toggle "${name}" still expanded after the others opened`).toHaveAttribute('aria-expanded', 'true');
      const panelId = await toggle.getAttribute('aria-controls');
      expect(panelId, `toggle "${name}" aria-controls`).toBeTruthy();
      await expect(page.locator(`[id="${panelId}"]`), `panel "${name}" (#${panelId}) visible`).toBeVisible();
      opened[name] = panelId!;
    }
    await page.waitForTimeout(500);
    await snap(page, { design, name: home.name, themeLabel: 'light', state: 'menu-open' }, probe, status, {
      toggles: opened,
      ...(await stateMeta(page)),
    });
  });
}

async function captureTray(browser: Browser, design: string, state: StorageState, two: boolean): Promise<void> {
  const home = homeRoute();
  await withCtx(browser, 'admin', 'light', state, two ? { compare: [6244, 174] } : {}, async (context) => {
    const { page, probe, status } = await openPage(context, home, design);
    await expect(page.locator('[data-ds-compare-tray]'), 'compare tray').toHaveCount(1);
    if (two) {
      await expect(page.locator('[data-ds-compare-count="2"]'), 'tray count 2').toHaveCount(1);
      await expect(page.locator('a[data-ds-compare-link]'), 'tray link href').toHaveAttribute(
        'href',
        '/players/compare?a=6244&b=174',
      );
    } else {
      await expect(page.locator('[data-ds-compare-count="0"]'), 'tray count 0').toHaveCount(1);
      await expect(page.locator('a[data-ds-compare-link]'), 'no tray link when empty').toHaveCount(0);
    }
    await snap(page, { design, name: home.name, themeLabel: 'light', state: two ? 'tray-two' : 'tray-empty' }, probe, status, {
      ...(await stateMeta(page)),
    });
  });
}

async function captureToggled(browser: Browser, design: string, state: StorageState): Promise<void> {
  const home = homeRoute();
  await withCtx(browser, 'admin', 'light', state, {}, async (context) => {
    const { page, probe, status } = await openPage(context, home, design);
    let toggle = page.locator('.site-design .theme-toggle:visible').first();
    if ((await toggle.count()) === 0) {
      // Behind a menu on this viewport: open every visible toggle, then look again.
      for (const name of await visibleToggleNames(page)) await openToggle(page, name);
      toggle = page.locator('.site-design .theme-toggle:visible').first();
    }
    expect(await toggle.count(), '.theme-toggle inside the wrapper').toBe(1);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await toggle.click({ timeout: 5_000 });
    await expect(page.locator('html'), '<html data-theme> flipped by the toggle').toHaveAttribute('data-theme', 'dark');
    await page.waitForTimeout(500);
    await snap(page, { design, name: home.name, themeLabel: 'light', state: 'toggled' }, probe, status, {
      ...(await stateMeta(page, { startedFrom: 'light' })),
    });
  });
}

async function captureSystem(browser: Browser, design: string, state: StorageState, scheme: 'dark' | 'light'): Promise<void> {
  const home = homeRoute();
  await withCtx(browser, 'admin', null, state, { colorScheme: scheme }, async (context) => {
    const { page, probe, status } = await openPage(context, home, design);
    expect(
      await page.evaluate(() => window.matchMedia('(prefers-color-scheme: dark)').matches),
      `prefers-color-scheme dark matches for system-${scheme}`,
    ).toBe(scheme === 'dark');
    expect(await page.evaluate(() => localStorage.getItem('afldb-theme')), 'no stored theme').toBeNull();
    await snap(page, { design, name: home.name, themeLabel: 'unset', state: `system-${scheme}` }, probe, status, {
      ...(await stateMeta(page, { colorScheme: scheme })),
    });
  });
}

async function captureEnded(browser: Browser, design: string, state: StorageState): Promise<void> {
  const home = homeRoute();
  await withCtx(browser, 'admin', 'light', state, {}, async (context) => {
    const { page, probe, status } = await openPage(context, home, design);
    // Only the claim goes: Draft Mode stays on, so the banner reads "ended" and the live design shows.
    await context.clearCookies({ name: CLAIM_COOKIE });
    await page.reload({ waitUntil: 'load' });
    await settle(page);
    const banner = page.locator('[data-preview-banner]');
    await expect(banner, 'banner after the claim cookie is removed').toHaveCount(1);
    await expect(banner).toHaveAttribute('data-preview-banner', 'ended');
    await expect(banner).not.toHaveAttribute('data-preview-banner', 'active');
    await expect(page.locator('[data-site-design]'), 'no design wrapper after the claim ended').toHaveCount(0);
    await snap(page, { design, name: home.name, themeLabel: 'light', state: 'ended' }, probe, status, {
      ...(await stateMeta(page)),
    });
  });
}

// ---------------------------------------------------------------------------
// Banner placement and menu closing (PR #45 review findings R1-R3)
// ---------------------------------------------------------------------------

/**
 * R3: the consent banner sits flush on the viewport bottom in a design with no fixed bottom bar, and on the top edge
 * of Stats Desk's bottom tabs where they show (760px and narrower). Classic's own rule lifts it by the tab bar height
 * at 640px and narrower; a design that forgets to reset it leaves page content showing underneath.
 */
async function expectConsentBannerPlacement(page: Page, design: string, label: string): Promise<Record<string, unknown>> {
  const m = await page.evaluate(() => {
    const banner = document.querySelector('.consent-banner');
    const tabs = document.querySelector('.site-design [data-ds-tabs]');
    const tabsShown = !!tabs && getComputedStyle(tabs).display !== 'none' && tabs.getBoundingClientRect().height > 0;
    return {
      bannerBottom: banner ? banner.getBoundingClientRect().bottom : null,
      tabsTop: tabsShown ? tabs!.getBoundingClientRect().top : null,
      viewportBottom: window.innerHeight,
    };
  });
  expect(m.bannerBottom, `${label}: consent banner present`).not.toBeNull();
  if (design === 'stats-desk' && viewport().width <= 760) {
    expect(m.tabsTop, `${label}: Stats Desk bottom tabs show at ${viewport().width}`).not.toBeNull();
  }
  const against = m.tabsTop === null ? 'viewport bottom' : 'bottom tabs top';
  const target = m.tabsTop ?? m.viewportBottom;
  expect(
    Math.abs(m.bannerBottom! - target),
    `${label}: consent banner bottom ${m.bannerBottom} px vs ${against} ${target} px (R3)`,
  ).toBeLessThan(1);
  return { ...m, against };
}

/** The toggle's panel, and the visible link inside it whose pathname is the page's own, if any. */
async function currentLinkIn(page: Page, panelId: string) {
  const links = page.locator(`[id="${panelId}"] a[href]:visible`);
  const count = await links.count();
  for (let i = 0; i < count; i++) {
    const same = await links.nth(i).evaluate((a) => new URL((a as HTMLAnchorElement).href).pathname === location.pathname);
    if (same) return links.nth(i);
  }
  return null;
}

/**
 * R1: a tap on a link inside an open menu panel closes it even when the pathname does not change (Search from
 * `/search?q=…`, Players on `/players`), where no pathname-driven reset can. Every visible toggle is tried on both
 * routes; Stats Desk must have had at least one panel tested, so the check cannot pass vacuously.
 */
async function checkCurrentLinkCloses(browser: Browser, design: string, state: StorageState): Promise<void> {
  const vp = viewport();
  const tested: Array<Record<string, string>> = [];
  const routes: CaptureRoute[] = [
    { name: 'players', path: '/players', audience: 'public', expect: 200 },
    { name: 'search-carlton', path: '/search?q=carlton', audience: 'public', expect: 200 },
  ];
  await withCtx(browser, 'admin', 'light', state, {}, async (context) => {
    for (const route of routes) {
      const { page } = await openPage(context, route, design);
      for (const name of await visibleToggleNames(page)) {
        await page.goto(route.path, { waitUntil: 'load' });
        await settle(page);
        await openToggle(page, name);
        const toggle = toggleFor(page, name);
        const panelId = (await toggle.getAttribute('aria-controls')) ?? '';
        const link = await currentLinkIn(page, panelId);
        if (!link) continue;
        const href = (await link.getAttribute('href')) ?? '';
        await link.click({ timeout: 5_000 });
        await settle(page);
        const label = `${design} at ${vp.width} on ${route.path}: "${name}" after a tap on its link ${href} (R1)`;
        await expect(toggle, `${label}: aria-expanded`).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator(`[id="${panelId}"]`), `${label}: panel hidden`).toBeHidden();
        tested.push({ route: route.path, toggle: name, href });
      }
      await page.close();
    }
  });
  mergeJson(metaFileFor(design, vp), (json) => {
    json.currentLinkCloses = tested;
  });
  if (design === 'stats-desk') {
    expect(tested.length, `${design} at ${vp.width}: at least one panel with a current-page link was tested`).toBeGreaterThan(0);
  }
}

/**
 * R2: open a menu on `/`, follow a link in the page body (a client navigation), go Back: every toggle is closed.
 * A marker on `window` proves both moves were client navigations (a full load would reset the state anyway).
 */
async function checkBackKeepsMenusClosed(browser: Browser, design: string, state: StorageState): Promise<void> {
  const vp = viewport();
  const home = homeRoute();
  const tested: Array<Record<string, string>> = [];
  await withCtx(browser, 'admin', 'light', state, {}, async (context) => {
    const { page } = await openPage(context, home, design);
    for (const name of await visibleToggleNames(page)) {
      await page.goto(home.path, { waitUntil: 'load' });
      await settle(page);
      await openToggle(page, name);
      await page.evaluate(() => {
        (window as unknown as { afldbSoftNav?: number }).afldbSoftNav = 1;
      });
      const link = page.locator('main a[href^="/"]:not([href="/"]):not([href^="//"]):not([href^="/?"]):not([target]):visible').last();
      const href = (await link.getAttribute('href')) ?? '';
      // A DOM click on the anchor: an open panel may cover the body (Stats Desk's More panel on a phone), and
      // the point here is the client navigation, not the pointer path.
      await link.evaluate((a) => (a as HTMLAnchorElement).click());
      await page.waitForURL((url) => url.pathname !== home.path, { timeout: 15_000 });
      await settle(page);
      await page.goBack();
      await page.waitForURL((url) => url.pathname === home.path, { timeout: 15_000 });
      await settle(page);
      const label = `${design} at ${vp.width}: "${name}" after ${href} and Back (R2)`;
      expect(
        await page.evaluate(() => (window as unknown as { afldbSoftNav?: number }).afldbSoftNav ?? null),
        `${label}: both navigations were client-side`,
      ).toBe(1);
      const toggle = toggleFor(page, name);
      const panelId = (await toggle.getAttribute('aria-controls')) ?? '';
      await expect(toggle, `${label}: aria-expanded`).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator(`[id="${panelId}"]`), `${label}: panel hidden`).toBeHidden();
      tested.push({ toggle: name, via: href });
    }
    await page.close();
  });
  mergeJson(metaFileFor(design, vp), (json) => {
    json.backKeepsMenusClosed = tested;
  });
  if (design === 'club-archive') {
    expect(tested.length, `${design} at ${vp.width}: at least one toggle was tested`).toBeGreaterThan(0);
  }
}

// ---------------------------------------------------------------------------
// Nav parity and preset/layout equality (preview mode)
// ---------------------------------------------------------------------------

let storedAudience: GridNavAudience | undefined;

/** The Grid Solver audience as the admin settings radio group shows it (SettingsForm `gridAudience`). */
async function storedGridAudience(browser: Browser): Promise<GridNavAudience> {
  if (storedAudience) return storedAudience;
  return withCtx(browser, 'admin', 'light', undefined, {}, async (context) => {
    const page = await context.newPage();
    await page.goto('/admin/settings');
    const checked = page.locator('input[name="gridAudience"]:checked');
    await expect(checked, 'exactly one checked gridAudience radio').toHaveCount(1);
    const value = await checked.inputValue();
    storedAudience = value === 'public' ? 'public' : 'omit';
    return storedAudience;
  });
}

async function checkNavParity(browser: Browser, design: string, state: StorageState): Promise<void> {
  const audience = await storedGridAudience(browser);
  const vp = viewport();
  const results: Record<string, unknown> = {};
  await withCtx(browser, 'admin', 'light', state, {}, async (context) => {
    for (const [path, primary] of [['/', PRIMARY_NAV], ['/aflw', AFLW_PRIMARY_NAV]] as const) {
      const { page } = await openPage(context, { name: path, path, audience: 'public', expect: 200 }, design);
      const hrefs = new Set<string>(await visibleNavHrefs(page));
      for (const name of await visibleToggleNames(page)) {
        await openToggle(page, name);
        for (const href of await visibleNavHrefs(page)) hrefs.add(href);
      }
      const expected = [...primary, ...toolNavFor(audience)].map((item) => item.href);
      const missing = expected.filter((href) => !hrefs.has(href));
      const gridLinks = await page.locator('a[data-ds-nav-item][href="/grid-solver"]').count();
      results[path] = { gridAudience: audience, expected, visible: [...hrefs].sort(), missing, gridSolverLinks: gridLinks };
      expect(missing, `${design} at ${vp.width} on ${path}: nav hrefs not reachable (grid audience ${audience})`).toEqual([]);
      if (audience !== 'public') {
        expect(gridLinks, `${design} on ${path}: Grid Solver link present although the stored audience is not public`).toBe(0);
      }
      await page.close();
    }
  });
  mergeJson(metaFileFor(design, vp), (json) => {
    const all = (json.navParity ?? {}) as Record<string, unknown>;
    Object.assign(all, results);
    json.navParity = all;
  });
}

/** One font the measured text asks for, as loaded before a measurement (P1b-F5). */
interface FontLoad {
  font: string;
  family: string;
  webFont: boolean;
  faces: number;
  failure: string | null;
}

interface PresetSweep {
  combos: Record<string, Styles>;
  /** Per combination: every font (style, weight, first family) the measured elements' text uses, and its load. */
  fonts: Record<string, FontLoad[]>;
}

/**
 * Sets each preset x layout client-side and returns the element list's computed styles per combination.
 *
 * P1b-F5 (declared difference, plan 3.6): a design face with `preload: false` / `display: swap` is fetched on first
 * use, and text inside the wrapper may reflow once when it arrives (Chromium does not even request Stats Desk's
 * mono 600 face until the first style recalculation). So before EVERY measurement this explicitly loads each font
 * the measured text uses, enumerated from the computed styles of the text-bearing elements inside the measured
 * elements (never a hand-written list, so a new face is covered), then waits for `document.fonts.ready`. A load
 * that rejects, a web-font family that yields no face for latin text, or a font still unloaded afterwards is a
 * failure, reported by the caller; nothing is skipped and no tolerance is added.
 */
async function sweepPresets(page: Page, selectors: Selectors): Promise<PresetSweep> {
  const themes = SITE_THEMES.map((t) => t.value as string);
  const layouts = SITE_LAYOUTS.map((l) => l.value as string);
  return page.evaluate(async ({ themes: ts, layouts: ls, sels, props }) => {
    // A transition would let a computed value be read mid-interpolation.
    const style = document.createElement('style');
    style.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
    document.head.appendChild(style);
    const root = document.documentElement;
    const frames = () => new Promise<void>((done) => {
      requestAnimationFrame(() => requestAnimationFrame(() => done()));
    });
    const unquote = (name: string) => name.trim().replace(/^(["'])(.*)\1$/, '$2');
    const settleFonts = async () => {
      // Text sample per font shorthand, from every text node inside the measured elements.
      const wanted = new Map<string, { family: string; text: string }>();
      const seen = new Set<Element>();
      for (const [, sel] of sels) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement;
          const text = (node.nodeValue ?? '').replace(/\s+/g, ' ').trim();
          if (!parent || !text || seen.has(parent)) continue;
          seen.add(parent);
          const cs = getComputedStyle(parent);
          // Only the stack's first family: it is the face that renders once loaded. (The rest are fallbacks,
          // including next/font's local() metric faces, which may legitimately be absent on the host.)
          const family = unquote(cs.fontFamily.split(',')[0] ?? '');
          const font = `${cs.fontStyle} ${cs.fontWeight} 16px "${family.replace(/["\\]/g, '')}"`;
          const entry = wanted.get(font) ?? { family, text: '' };
          if (entry.text.length < 400) entry.text = `${entry.text}${text}`.slice(0, 400);
          wanted.set(font, entry);
        }
      }
      const webFamilies = new Set([...document.fonts].map((face) => unquote(face.family)));
      const loads: FontLoad[] = [];
      for (const [font, { family, text }] of wanted) {
        const webFont = webFamilies.has(family);
        let faces = 0;
        let failure: string | null = null;
        try {
          const loaded = await document.fonts.load(font, text);
          faces = loaded.length;
          const bad = loaded.filter((face) => face.status !== 'loaded');
          if (bad.length > 0) failure = `${bad.length} face(s) not loaded (${bad.map((face) => face.status).join(', ')})`;
          else if (webFont && faces === 0 && /[A-Za-z0-9]/.test(text)) failure = 'web-font family yielded no face for latin text';
        } catch (error) {
          failure = `load rejected: ${String(error)}`;
        }
        loads.push({ font, family, webFont, faces, failure });
      }
      await document.fonts.ready;
      await frames();
      for (const load of loads) {
        const text = wanted.get(load.font)!.text;
        if (!load.failure && !document.fonts.check(load.font, text)) load.failure = 'still unloaded after load and fonts.ready';
      }
      return loads;
    };
    const out: Record<string, Record<string, Record<string, string> | null>> = {};
    const fonts: Record<string, FontLoad[]> = {};
    for (const t of ts) {
      for (const l of ls) {
        root.dataset.siteTheme = t;
        root.dataset.siteLayout = l;
        await frames();
        fonts[`${t}/${l}`] = await settleFonts();
        const styles: Record<string, Record<string, string> | null> = {};
        for (const [label, sel] of sels) {
          const el = document.querySelector(sel);
          if (!el) {
            styles[label] = null;
            continue;
          }
          const cs = getComputedStyle(el);
          const p: Record<string, string> = {};
          for (const k of props) p[k] = cs.getPropertyValue(k);
          styles[label] = p;
        }
        out[`${t}/${l}`] = styles;
      }
    }
    return { combos: out, fonts };
  }, { themes, layouts, sels: selectors, props: STYLE_PROPS });
}

function diffCombos(combos: Record<string, Styles>): string[] {
  const [first, ...rest] = Object.keys(combos);
  const base = combos[first];
  const diffs: string[] = [];
  for (const key of rest) {
    for (const [label, styles] of Object.entries(combos[key])) {
      const ref = base[label];
      if (ref === null || styles === null) {
        if (ref !== styles) diffs.push(`${key} ${label}: present in only one of ${first} and ${key}`);
        continue;
      }
      for (const prop of Object.keys(ref)) {
        if (ref[prop] !== styles[prop]) diffs.push(`${key} ${label} ${prop}: "${styles[prop]}" vs "${ref[prop]}" (${first})`);
      }
    }
  }
  return diffs;
}

async function checkPresetLayoutEquality(browser: Browser, design: string, state: StorageState): Promise<void> {
  const vp = viewport();
  const results: Record<string, unknown> = {};
  const runs: Array<{ route: CaptureRoute; consent: Consent; required: string[] }> = [
    { route: { name: 'home', path: '/', audience: 'public', expect: 200 }, consent: 'declined', required: ['.site-design', 'main#main', 'first h1'] },
    {
      route: { name: 'season-1964', path: '/seasons/1964', audience: 'public', expect: 200 },
      consent: 'declined',
      required: ['.site-design', 'main#main', 'first h1', 'first table header', 'first table cell'],
    },
    {
      route: { name: 'home', path: '/', audience: 'public', expect: 200 },
      consent: 'unanswered',
      required: ['.site-design', 'main#main', 'first h1', '.consent-banner', '.consent-banner button'],
    },
  ];
  for (const run of runs) {
    await withCtx(browser, 'admin', 'light', state, { consent: run.consent }, async (context) => {
      const { page } = await openPage(context, run.route, design);
      if (run.consent === 'unanswered') await expect(page.locator('.consent-banner')).toBeVisible();
      const { combos, fonts } = await sweepPresets(page, DESIGN_STYLE_SELECTORS);
      const first = Object.values(combos)[0];
      const missing = run.required.filter((label) => first[label] === null);
      const diffs = diffCombos(combos);
      const label = `${run.route.path} consent ${run.consent}`;
      const fontFailures = Object.entries(fonts).flatMap(([combo, loads]) => (
        loads.filter((load) => load.failure !== null).map((load) => `${combo} ${load.font}: ${load.failure}`)
      ));
      const fontsLoaded = Object.values(fonts)[0] ?? [];
      results[label] = {
        combinations: Object.keys(combos).length,
        missingRequired: missing,
        fontsLoadedFirstCombination: fontsLoaded.map(({ font, webFont, faces }) => ({ font, webFont, faces })),
        fontFailures: fontFailures.slice(0, 40),
        differences: diffs.slice(0, 40),
        differenceCount: diffs.length,
        optionalPresent: {
          'first .split': first['first .split'] !== null,
          'first .panel': first['first .panel'] !== null,
        },
      };
      expect(Object.keys(combos).length, `${design} ${label}: preset x layout combinations`).toBe(
        SITE_THEMES.length * SITE_LAYOUTS.length,
      );
      expect(missing, `${design} ${label}: required elements missing`).toEqual([]);
      // Every combination must have loaded at least one font, and every load must have resolved (P1b-F5).
      expect(Object.values(fonts).every((loads) => loads.length > 0), `${design} ${label}: no fonts enumerated`).toBe(true);
      expect(fontFailures.slice(0, 40), `${design} ${label}: design fonts did not load before measuring`).toEqual([]);
      expect(diffs.slice(0, 40), `${design} ${label}: computed styles differ across presets and layouts (${diffs.length})`).toEqual([]);
    });
  }
  mergeJson(metaFileFor(design, vp), (json) => {
    const all = (json.presetLayoutEquality ?? {}) as Record<string, unknown>;
    Object.assign(all, results);
    json.presetLayoutEquality = all;
  });
}

// ---------------------------------------------------------------------------
// Specs
// ---------------------------------------------------------------------------

const titleTag = (design: string) => (MODE === 'classic' ? '' : `[${MODE}:${design}] `);

test.describe('site design capture (P1a/P1b)', () => {
  for (const design of TARGETS) {
    for (const theme of THEMES) {
      test(`${titleTag(design)}routes, stored ${theme}: screenshots and computed styles`, async ({ browser }) => {
        const state = MODE === 'preview' ? await previewState(browser, design) : undefined;
        await runPass(browser, design, theme, state);
      });
    }
  }

  for (const theme of THEMES) {
    test(`banner on, stored ${theme}: screenshots and computed styles`, async ({ browser }) => {
      test.skip(MODE !== 'classic', 'AFLDB_E2E_CAPTURE_MODE is not classic');
      test.skip(process.env.AFLDB_E2E_CAPTURE_BANNER !== '1', 'AFLDB_E2E_CAPTURE_BANNER is not 1');
      await runPass(browser, 'classic', theme, await previewState(browser, 'classic'));
    });
  }

  if (MODE !== 'preview') {
    test('per-design nav parity, including the AFLW swap', async () => {
      test.skip(true, 'AFLDB_E2E_CAPTURE_MODE is not preview');
    });
    test('preset and layout equality runs', async () => {
      test.skip(true, 'AFLDB_E2E_CAPTURE_MODE is not preview');
    });
  } else {
    for (const design of TARGETS) {
      const tag = titleTag(design);
      test(`${tag}per-design nav parity, including the AFLW swap`, async ({ browser }) => {
        await checkNavParity(browser, design, await previewState(browser, design));
      });

      test(`${tag}preset and layout equality runs`, async ({ browser }) => {
        test.skip(viewport().width !== 1440, 'preset and layout equality runs at 1440 only');
        await checkPresetLayoutEquality(browser, design, await previewState(browser, design));
      });

      test(`${tag}state consent`, async ({ browser }) => {
        test.skip(![390, 1440].includes(viewport().width), 'consent frames are captured at 390 and 1440');
        await captureConsent(browser, design, await previewState(browser, design));
      });

      test(`${tag}state menu-open`, async ({ browser }) => {
        test.skip(viewport().width !== 390, 'the open menu, tabs or drawer is captured at 390');
        await captureMenuOpen(browser, design, await previewState(browser, design));
      });

      test(`${tag}menus close on a tap on the current page's link (R1)`, async ({ browser }) => {
        test.skip(![390, 834].includes(viewport().width), 'menu panels with toggles are checked at 390 and 834');
        await checkCurrentLinkCloses(browser, design, await previewState(browser, design));
      });

      test(`${tag}menus stay closed after a body link and Back (R2)`, async ({ browser }) => {
        test.skip(![390, 1440].includes(viewport().width), 'checked at 390 and 1440');
        await checkBackKeepsMenusClosed(browser, design, await previewState(browser, design));
      });

      if (design === 'stats-desk') {
        test(`${tag}state tray-empty`, async ({ browser }) => {
          await captureTray(browser, design, await previewState(browser, design), false);
        });
        test(`${tag}state tray-two`, async ({ browser }) => {
          await captureTray(browser, design, await previewState(browser, design), true);
        });
      }

      test(`${tag}state toggled`, async ({ browser }) => {
        await captureToggled(browser, design, await previewState(browser, design));
      });

      for (const scheme of ['dark', 'light'] as const) {
        test(`${tag}state system-${scheme}`, async ({ browser }) => {
          test.skip(![390, 1440].includes(viewport().width), 'system-scheme frames are captured at 390 and 1440');
          await captureSystem(browser, design, await previewState(browser, design), scheme);
        });
      }

      test(`${tag}state ended`, async ({ browser }) => {
        await captureEnded(browser, design, await previewState(browser, design));
      });
    }
  }
});
