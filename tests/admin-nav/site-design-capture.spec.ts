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
  type Locator,
  type Page,
  type Request as PwRequest,
} from '@playwright/test';

import {
  AFLW_PRIMARY_NAV,
  PRIMARY_NAV,
  toolNavFor,
  type GridNavAudience,
} from '../../src/lib/site-nav-model';
import { SITE_LAYOUTS, SITE_THEMES } from '../../src/lib/site-settings';
import { registerP3 } from './site-design-capture-p3';
import { registerP4 } from './site-design-capture-p4';
import { registerP5 } from './site-design-capture-p5';
import { registerP6 } from './site-design-capture-p6';

/**
 * AFLDB-ISSUE-388 plan 5.3 / 5.6: the visual evidence capture, one project per
 * viewport (capture-1440, capture-834, capture-390).
 *
 * `classic` mode (the default) mirrors
 * issues/closed/AFLDB-ISSUE-388-evidence/baseline/tools/capture.cjs (same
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
 *
 * P2 (plan 12.1, 12.5): a separate opt-in block at the end of this file (`site design capture P2`), driven by
 * AFLDB_E2E_P2=1 and AFLDB_E2E_DESIGN; its own header comment lists its environment and outputs. Nothing above changes.
 *
 * P3 (plan P3 4, 8): the passes are in site-design-capture-p3.ts and site-design-capture-p3-tables.ts, registered by one call
 * at the end of this file (`registerP3`), driven by AFLDB_E2E_P3=1 and titled `[p3:<design>]` / `[p3:classic]`.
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

// ---------------------------------------------------------------------------
// P2 passes (AFLDB-ISSUE-388 P2; plan 4, 5, 7 E3-E9, 12.1, 12.3, 12.5, 12.8)
// ---------------------------------------------------------------------------
//
// Opt-in: nothing below runs, and only one skipped placeholder is listed, unless AFLDB_E2E_P2=1. The P2 passes are
// independent of AFLDB_E2E_CAPTURE_MODE (they never sign in and never use the preview): run them against a loopback
// design build (AFLDB_E2E_DESIGN=footy-record|stats-desk|club-archive) with `--no-deps --grep "\[p2:"`, or, for the
// Classic candidate, AFLDB_E2E_DESIGN=classic (writes the Classic not-recorded file, E6). The Classic route frames
// themselves come from the unchanged Classic mode above (AFLDB_E2E_CAPTURE_MODE unset).
//
//   AFLDB_E2E_P2=1                   turns the P2 passes on
//   AFLDB_E2E_DESIGN                 footy-record | stats-desk | club-archive | classic (required with P2)
//   AFLDB_E2E_CLASSIC_NR_FILE        classic: where the Classic season-table not-recorded and zero cells are written;
//                                    design: the file they are compared with (E6)
//   AFLDB_E2E_CAPTURE_ROUTES         the P2 route list (name, path, audience public, expect; optional widths); the state
//                                    tests find routes by name (home, player-martin-leslie, player-jack-dyer,
//                                    matches-martin-leslie, matches-jack-dyer, draft, draft-1986, draft-1996, unmatched)
//                                    and fall back to the plan 12.5 instances
//   AFLDB_E2E_CONSENT                (default here: unanswered, plan 5.6 item 3)
//   AFLDB_E2E_RUN_TAG                required by the journey: every request must carry it
//   AFLDB_E2E_CA_BREAKPOINT          optional: the Club Archive season-variant breakpoint in px (else read from the CSS)
//
// Outputs under AFLDB_E2E_EVIDENCE_DIR (<d> the design, <w> the viewport width):
//   images/p2/<d>/<name>__<w>x<h>__<light|dark|unset>[__<state>].png
//   capture-meta.p2.<d>.<w>.json   per frame: status, overflow numbers, hydration verdict, page errors, console errors
//   p2-checks.<d>.<w>.json         sections e4 (journey), e5 (mobile season tables), e6 (not recorded), e9 (placeholder
//                                  fit), compare (add to compare), v1 (observation only), classicNr
// Every P2 frame on a design build also asserts: no page-level horizontal scroll (documentElement.scrollWidth <=
// innerWidth) and no pageerror, hydration console error or RECOVERABLE_HYDRATION_ERROR health event. Assertions are
// soft, so a failing frame still produces its evidence and the remaining frames still run.

type P2Route = CaptureRoute & { widths?: number[] };

const P2 = process.env.AFLDB_E2E_P2 === '1';
const P2_DESIGN: string = P2 ? readP2Design() : 'unset';
const P2_CONSENT: Consent = readP2Consent();
const P2_ALL_WIDTHS = [1440, 834, 390];
const NR_DASH = '—'; // src/lib/format.ts NOT_RECORDED (not imported: the path alias does not resolve under Playwright)
const SEASON_STAT_COLS = ['goals', 'behinds', 'disposals', 'marks', 'tackles', 'hitouts'] as const;

function readP2Design(): string {
  const raw = process.env.AFLDB_E2E_DESIGN;
  if (raw === 'classic') return 'classic';
  if (!raw) throw new Error('AFLDB_E2E_DESIGN is required with AFLDB_E2E_P2=1 (footy-record, stats-desk, club-archive or classic)');
  return readDesign(raw, 'AFLDB_E2E_DESIGN');
}

function readP2Consent(): Consent {
  const raw = process.env.AFLDB_E2E_CONSENT ?? 'unanswered';
  if (raw !== 'declined' && raw !== 'unanswered') {
    throw new Error(`AFLDB_E2E_CONSENT must be declined or unanswered (got "${raw}")`);
  }
  return raw;
}

const P2_NAMED: Record<string, P2Route> = {
  home: { name: 'home', path: '/', audience: 'public', expect: 200 },
  'player-martin-leslie': { name: 'player-martin-leslie', path: '/players/martin-leslie-9175', audience: 'public', expect: 200 },
  'player-jack-dyer': { name: 'player-jack-dyer', path: '/players/jack-dyer-6244', audience: 'public', expect: 200 },
  'matches-martin-leslie': { name: 'matches-martin-leslie', path: '/players/martin-leslie-9175/matches', audience: 'public', expect: 200 },
  'matches-jack-dyer': { name: 'matches-jack-dyer', path: '/players/jack-dyer-6244/matches', audience: 'public', expect: 200 },
  draft: { name: 'draft', path: '/draft', audience: 'public', expect: 200 },
  'draft-1986': { name: 'draft-1986', path: '/draft/1986', audience: 'public', expect: 200 },
  'draft-1996': { name: 'draft-1996', path: '/draft/1996', audience: 'public', expect: 200, widths: [1440, 390] },
  unmatched: { name: 'unmatched', path: '/afldb-design-check-404', audience: 'public', expect: 404 },
};

function p2Routes(): P2Route[] {
  return process.env.AFLDB_E2E_CAPTURE_ROUTES ? (readRoutes() as P2Route[]) : Object.values(P2_NAMED);
}

function p2Route(name: string): P2Route {
  return p2Routes().find((r) => r.name === name) ?? P2_NAMED[name];
}

/** The widths a route is captured at (plan 5: the first Lions draft year at 1440 and 390 only). */
function p2Widths(route: P2Route): number[] {
  return route.widths ?? (route.name === 'draft-1996' ? [1440, 390] : P2_ALL_WIDTHS);
}

/** The `data-ds-page` id a design presentation of this path carries, or null (404, /search). */
function p2PageId(path: string): string | null {
  const p = path.split('?')[0];
  if (p === '/') return 'home';
  if (/^\/players\/[^/]+\/matches$/.test(p)) return 'player-matches';
  if (/^\/players\/[^/]+$/.test(p)) return 'player-profile';
  if (p === '/draft') return 'draft-index';
  if (/^\/draft\/\d{4}$/.test(p)) return 'draft-year';
  return null;
}

const playerIdOf = (path: string): number => Number(/-(\d+)(?:\/|$)/.exec(path.split('?')[0])?.[1]);
const slugOf = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function p2Ctx(browser: Browser, theme: Theme | null, opts: CtxOpts = {}): Promise<BrowserContext> {
  const ctx = await newCtx(browser, 'public', theme, undefined, { consent: P2_CONSENT, ...opts });
  if (MODE === 'classic') await installHealthSink(ctx); // newCtx installs it only outside classic mode
  return ctx;
}

async function p2WithCtx<T>(browser: Browser, theme: Theme | null, opts: CtxOpts, fn: (ctx: BrowserContext) => Promise<T>): Promise<T> {
  const ctx = await p2Ctx(browser, theme, opts);
  try {
    return await fn(ctx);
  } finally {
    await ctx.close();
  }
}

/** Open a route and settle; returns the page, its probe and the status. */
async function p2Open(ctx: BrowserContext, route: { path: string; expect: number }, label = route.path) {
  const page = await ctx.newPage();
  const probe = watch(page);
  const response = await page.goto(route.path, { waitUntil: 'load' });
  const status = response?.status() ?? 0;
  expect(status, `${label} status`).toBe(route.expect);
  await settle(page);
  await waitForConsentBanner(page, P2_CONSENT);
  return { page, probe, status };
}

async function p2ExpectFrame(page: Page, path: string): Promise<void> {
  const label = `${path} [p2:${P2_DESIGN}]`;
  await expect.soft(page.locator('[data-preview-banner]'), `${label} banner`).toHaveCount(0);
  await expect.soft(page.locator(`[data-site-design="${P2_DESIGN}"]`), `${label} wrapper`).toHaveCount(1);
  await expect.soft(page.locator('[data-site-design]'), `${label} any wrapper`).toHaveCount(1);
  await expect.soft(page.locator('.site-design'), `${label} .site-design`).toHaveCount(1);
  const id = p2PageId(path);
  if (id) {
    await expect.soft(page.locator('[data-ds-page]'), `${label} page-body witnesses`).toHaveCount(1);
    await expect.soft(page.locator(`[data-ds-page="${id}"]`), `${label} page-body witness ${id}`).toHaveCount(1);
  } else {
    await expect.soft(page.locator('[data-ds-page]'), `${label} page-body witnesses (none expected)`).toHaveCount(0);
  }
}

function p2Record(section: string, key: string, value: unknown): void {
  const vp = viewport();
  mergeJson(`p2-checks.${P2_DESIGN}.${vp.width}.json`, (json) => {
    const sec = (json[section] ?? {}) as Record<string, unknown>;
    sec[key] = value;
    json[section] = sec;
  });
}

/** Overflow and error hygiene for the page as it stands (plan 12.5: every P2 frame, also after a switch or an add). */
async function p2Check(page: Page, probe: Probe, label: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  const verdict = hydrationVerdict(probe);
  const pageErrors = probe.errors.filter((e) => e.startsWith('pageerror:'));
  expect.soft(overflow.scrollWidth <= overflow.innerWidth, `${label}: page-level horizontal scroll (${JSON.stringify(overflow)})`).toBe(true);
  expect.soft(verdict.failed, `${label}: hydration ${JSON.stringify(verdict)}`).toBe(false);
  expect.soft(pageErrors, `${label}: page errors`).toEqual([]);
  return { overflow, hydration: verdict, pageErrors };
}

type P2Shot = { name: string; themeLabel: string; state?: string };

/** Screenshot, hygiene numbers and meta for the page as it stands. */
async function p2Snap(page: Page, shot: P2Shot, probe: Probe, status: number, extra: Record<string, unknown> = {}): Promise<void> {
  const vp = viewport();
  const dir = evidenceDir();
  const key = `${shot.name}__${vp.width}x${vp.height}__${shot.themeLabel}${shot.state ? `__${shot.state}` : ''}`;
  const image = join('images', 'p2', P2_DESIGN, `${key}.png`);
  mkdirSync(join(dir, dirname(image)), { recursive: true });
  expect.soft(await page.evaluate(COUNT_STRAY), `${key}: elements with a ds- class outside .site-design`).toBe(0);
  const check = await p2Check(page, probe, key);
  await page.screenshot({ path: join(dir, image), fullPage: true, animations: 'disabled', caret: 'hide' });
  mergeJson(`capture-meta.p2.${P2_DESIGN}.${vp.width}.json`, (json) => {
    json.viewport = vp;
    json.design = P2_DESIGN;
    json.consent = P2_CONSENT;
    json.aborted = { count: aborted.length, hosts: [...new Set(aborted)].sort() };
    json.idleTimeouts = idleTimeouts;
    const captures = (json.captures ?? {}) as Record<string, unknown>;
    captures[`${key}.png`] = {
      status,
      at: new Date().toISOString(),
      ...check,
      consoleErrors: probe.errors,
      ...extra,
    };
    json.captures = captures;
  });
}

const designOnly = () => test.skip(P2_DESIGN === 'classic', 'AFLDB_E2E_DESIGN is classic: this pass needs a design build');
const onlyWidths = (...widths: number[]) =>
  test.skip(!widths.includes(viewport().width), `captured at ${widths.join(' and ')} only`);

// --- E3: route frames ---------------------------------------------------------------------------------------------

async function p2RoutesPass(browser: Browser, theme: Theme): Promise<void> {
  const width = viewport().width;
  await p2WithCtx(browser, theme, {}, async (ctx) => {
    for (const route of p2Routes()) {
      if (route.audience !== 'public' || !p2Widths(route).includes(width)) continue;
      const { page, probe, status } = await p2Open(ctx, route);
      try {
        expect.soft(await page.evaluate(() => document.documentElement.dataset.theme ?? null), `${route.path} <html data-theme>`).toBe(theme);
        await p2ExpectFrame(page, route.path);
        await p2Snap(page, { name: route.name, themeLabel: theme }, probe, status);
      } finally {
        await page.close();
      }
    }
  });
}

async function p2SystemPass(browser: Browser, scheme: 'dark' | 'light'): Promise<void> {
  const home = p2Route('home');
  await p2WithCtx(browser, null, { colorScheme: scheme }, async (ctx) => {
    const { page, probe, status } = await p2Open(ctx, home);
    expect(await page.evaluate(() => window.matchMedia('(prefers-color-scheme: dark)').matches), `prefers-color-scheme dark for system-${scheme}`).toBe(scheme === 'dark');
    expect(await page.evaluate(() => localStorage.getItem('afldb-theme')), 'no stored theme').toBeNull();
    await p2ExpectFrame(page, home.path);
    await p2Snap(page, { name: home.name, themeLabel: 'unset', state: `system-${scheme}` }, probe, status, { colorScheme: scheme });
  });
}

// --- Season-table reader (E5, E6) -----------------------------------------------------------------------------------

type SeasonCell = { variant: string; row: string; col: string; kind: string; group: string | null; visible: boolean; notRecorded: boolean; zero: boolean };
type SeasonHead = { key: string; group: string | null; visible: boolean; text: string };
type SeasonRead = {
  cells: SeasonCell[];
  heads: SeasonHead[];
  rows: Array<{ variant: string; row: string; visible: boolean }>;
  variants: Array<{ variant: string; display: string; visible: boolean }>;
};

/** The season table of a design presentation, through the plan 12.8 hook contract. `visible` = has a box. */
async function readSeasons(page: Page): Promise<SeasonRead> {
  return page.evaluate(() => {
    const SEL = '[data-ds-table="seasons"]';
    const vis = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const inSeasons = (el: Element) => el.closest(SEL) !== null;
    const variantOf = (el: Element) => el.closest('[data-ds-variant]')?.getAttribute('data-ds-variant') ?? '';
    const text = (el: Element) => {
      const clone = el.cloneNode(true) as Element;
      clone.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
      return (clone.textContent ?? '').trim();
    };
    const cells = Array.from(document.querySelectorAll('[data-ds-col]')).filter(inSeasons).map((el) => ({
      variant: variantOf(el),
      row: el.closest('[data-ds-row]')?.getAttribute('data-ds-row') ?? '',
      col: el.getAttribute('data-ds-col') ?? '',
      kind: el.getAttribute('data-ds-kind') ?? '',
      group: el.getAttribute('data-ds-group-of'),
      visible: vis(el),
      notRecorded: el.hasAttribute('data-not-recorded') || el.querySelector('[data-not-recorded]') !== null,
      zero: text(el) === '0',
    }));
    const heads = Array.from(document.querySelectorAll('[data-ds-head]')).filter(inSeasons).map((el) => ({
      key: el.getAttribute('data-ds-head') ?? '',
      group: el.getAttribute('data-ds-group-of'),
      visible: vis(el),
      text: text(el),
    }));
    const rows = Array.from(document.querySelectorAll('[data-ds-row]')).filter(inSeasons).map((el) => ({
      variant: variantOf(el),
      row: el.getAttribute('data-ds-row') ?? '',
      visible: vis(el),
    }));
    const variants = Array.from(document.querySelectorAll('[data-ds-variant]'))
      .filter((el) => inSeasons(el) || el.querySelector(SEL) !== null)
      .map((el) => ({ variant: el.getAttribute('data-ds-variant') ?? '', display: getComputedStyle(el).display, visible: vis(el) }));
    return { cells, heads, rows, variants };
  });
}

/** Identity of a season cell: the leading year of the row id (a two-club season shares it) and the column. */
const cellId = (c: { row: string; col: string }) => `${/^\d{4}/.exec(c.row)?.[0] ?? c.row}|${c.col}`;

/** The design's statistic cells that have a box (the visible variant only), as sorted identities. */
function designSets(read: SeasonRead) {
  const stat = read.cells.filter((c) => c.kind === 'stat' && c.visible && (SEASON_STAT_COLS as readonly string[]).includes(c.col));
  return {
    notRecorded: stat.filter((c) => c.notRecorded).map(cellId).sort(),
    zero: stat.filter((c) => c.zero && !c.notRecorded).map(cellId).sort(),
    cellCount: stat.length,
  };
}

// --- E5: mobile season tables -----------------------------------------------------------------------------------

const P2_PROFILES = ['player-martin-leslie', 'player-jack-dyer'];

async function e5FootyRecord(page: Page, probe: Probe, status: number, route: P2Route, frame: boolean): Promise<void> {
  // `data-ds-table="seasons"` may sit on the region, inside it, or on a wrapper around it (plan 12.8 fixes only the ancestry of cells).
  const region = page.locator(
    '[data-ds-scroll]:has([data-ds-table="seasons"]), [data-ds-scroll][data-ds-table="seasons"], [data-ds-table="seasons"] [data-ds-scroll]',
  ).first();
  await expect(region, `${route.name}: season scroll region`).toBeVisible();
  const pin = region.locator('[data-ds-row] [data-ds-pin]').first();
  await expect(pin, `${route.name}: pinned season cell`).toBeVisible();
  const metrics = await region.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, scrollLeft: el.scrollLeft }));
  expect(metrics.scrollWidth, `${route.name}: the season table must overflow its region at 390 (nothing to pin otherwise)`).toBeGreaterThan(metrics.clientWidth);
  const regionBox = (await region.boundingBox())!;
  const before = (await pin.boundingBox())!;
  const firstUnpinned = region.locator('[data-ds-row] [data-ds-col]:not([data-ds-pin])').first();
  const unpinnedBefore = (await firstUnpinned.boundingBox())!;
  await region.evaluate((el) => { el.scrollLeft = Math.min(el.scrollWidth - el.clientWidth, 240); });
  await page.waitForTimeout(250);
  const scrolled = await region.evaluate((el) => el.scrollLeft);
  const after = (await pin.boundingBox())!;
  const unpinnedAfter = (await firstUnpinned.boundingBox())!;
  expect.soft(scrolled, `${route.name}: scrollLeft moved`).toBeGreaterThan(0);
  expect.soft(unpinnedAfter.x, `${route.name}: an unpinned cell moved left`).toBeLessThan(unpinnedBefore.x);
  expect.soft(Math.abs(after.x - before.x), `${route.name}: pinned season cell left edge before ${before.x} after ${after.x}`).toBeLessThanOrEqual(0.5);
  expect.soft(Math.abs(after.x - regionBox.x), `${route.name}: pinned cell against the region's left edge`).toBeLessThanOrEqual(1);
  p2Record('e5', route.name, { design: 'footy-record', ...metrics, scrolledTo: scrolled, pinLeftBefore: before.x, pinLeftAfter: after.x, regionLeft: regionBox.x });
  if (frame) await p2Snap(page, { name: route.name, themeLabel: 'light', state: 'season-scrolled' }, probe, status);
  else await p2Check(page, probe, `${route.name} after scroll`);
}

async function e5StatsDesk(page: Page, probe: Probe, status: number, route: P2Route, frame: boolean): Promise<void> {
  const control = page.locator('[data-ds-groups]').first();
  await expect(control, `${route.name}: group control visible at 390`).toBeVisible();
  const radios = control.locator('input[type="radio"]');
  const labels = control.locator('label:has(input[type="radio"])');
  const values = await radios.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(values.length, `${route.name}: at least two stat groups`).toBeGreaterThan(1);
  expect(await labels.count(), `${route.name}: one label per radio`).toBe(values.length);
  const out: Record<string, unknown> = {};
  for (let i = 0; i < values.length; i += 1) {
    await labels.nth(i).click();
    await page.waitForTimeout(150);
    const checked = await radios.evaluateAll((els) => els.filter((e) => (e as HTMLInputElement).checked).map((e) => (e as HTMLInputElement).value));
    expect.soft(checked, `${route.name}: checked radio after selecting ${values[i]}`).toEqual([values[i]]);
    const read = await readSeasons(page);
    const label = `${route.name} group ${values[i]}`;
    const groupInfo: Record<string, { cells: number; visible: number }> = {};
    for (const g of values) {
      const cs = read.cells.filter((c) => c.group === g);
      groupInfo[g] = { cells: cs.length, visible: cs.filter((c) => c.visible).length };
      if (g === values[i]) {
        expect.soft(cs.length, `${label}: the selected group has cells`).toBeGreaterThan(0);
        expect.soft(groupInfo[g].visible, `${label}: every cell of the selected group is visible`).toBe(cs.length);
      } else {
        expect.soft(groupInfo[g].visible, `${label}: no cell of group ${g} is visible`).toBe(0);
      }
    }
    const plain = read.cells.filter((c) => c.group === null);
    const plainCols = [...new Set(plain.map((c) => c.col))];
    const plainHeads = read.heads.filter((h) => h.group === null);
    expect.soft(plainCols.length, `${label}: ungrouped columns (Season and Club): ${plainCols.join(',')}`).toBeGreaterThanOrEqual(2);
    expect.soft(plain.every((c) => c.visible), `${label}: every ungrouped cell visible`).toBe(true);
    expect.soft(plainHeads.every((h) => h.visible), `${label}: every ungrouped header visible`).toBe(true);
    expect.soft(plainHeads.some((h) => /season/i.test(h.text)) && plainHeads.some((h) => /club/i.test(h.text)), `${label}: Season and Club headers always shown`).toBe(true);
    out[values[i]] = { groups: groupInfo, ungroupedColumns: plainCols, ungroupedHeads: plainHeads.map((h) => h.text) };
    if (frame) await p2Snap(page, { name: route.name, themeLabel: 'light', state: `group-${slugOf(values[i])}` }, probe, status);
    else await p2Check(page, probe, label);
  }
  p2Record('e5', route.name, { design: 'stats-desk', groups: out });
}

/** The pixel width at which the season variants swap, from the stylesheets (`AFLDB_E2E_CA_BREAKPOINT` overrides). */
async function caBreakpoints(page: Page): Promise<number[]> {
  const fixed = Number(process.env.AFLDB_E2E_CA_BREAKPOINT);
  if (Number.isFinite(fixed) && fixed > 0) return [fixed];
  return page.evaluate(() => {
    const found = new Set<number>();
    const walk = (list: CSSRuleList) => {
      for (const rule of Array.from(list)) {
        if (rule instanceof CSSMediaRule && /data-ds-variant/.test(rule.cssText)) {
          const min = /\(\s*min-width:\s*([\d.]+)px\s*\)/.exec(rule.media.mediaText);
          const max = /\(\s*max-width:\s*([\d.]+)px\s*\)/.exec(rule.media.mediaText);
          if (min) found.add(Number(min[1]));
          if (max) found.add(Number(max[1]) + 1);
        }
        const inner = (rule as CSSGroupingRule).cssRules;
        if (inner) walk(inner);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      try { walk(sheet.cssRules); } catch { /* cross-origin sheet */ }
    }
    return [...found].sort((a, b) => a - b);
  });
}

async function e5ClubArchive(page: Page, probe: Probe, status: number, route: P2Route, frame: boolean): Promise<void> {
  const read = await readSeasons(page);
  const tableRows = read.rows.filter((r) => r.variant === 'table');
  const cardRows = read.rows.filter((r) => r.variant === 'cards');
  const variant = (v: string) => read.variants.find((x) => x.variant === v);
  expect.soft(tableRows.length, `${route.name}: season rows in the table variant`).toBeGreaterThan(0);
  expect.soft(cardRows.filter((r) => r.visible).length, `${route.name}: visible cards = season rows (${tableRows.length})`).toBe(tableRows.length);
  expect.soft(variant('table')?.display, `${route.name}: the table variant is display:none at 390`).toBe('none');
  expect.soft(tableRows.some((r) => r.visible), `${route.name}: no table row has a box at 390`).toBe(false);
  expect.soft(variant('cards')?.visible, `${route.name}: the cards variant has a box at 390`).toBe(true);
  const original = page.viewportSize()!;
  const probes: Array<{ breakpoint: number; width: number; variantsWithABox: string[] }> = [];
  const breakpoints = await caBreakpoints(page);
  expect.soft(breakpoints.length, `${route.name}: a season-variant media query was found in the stylesheets`).toBeGreaterThan(0);
  try {
    for (const bp of breakpoints) {
      for (const width of [bp - 1, bp, bp + 1]) {
        await page.setViewportSize({ width, height: original.height });
        await page.waitForTimeout(200);
        const r = await readSeasons(page);
        const boxed = [...new Set(r.variants.filter((v) => v.visible).map((v) => v.variant))].sort();
        probes.push({ breakpoint: bp, width, variantsWithABox: boxed });
        expect.soft(boxed.length, `${route.name}: exactly one season variant has a box at ${width}px (breakpoint ${bp}): ${boxed.join(',') || 'none'}`).toBe(1);
      }
    }
  } finally {
    await page.setViewportSize(original);
    await page.waitForTimeout(200);
  }
  p2Record('e5', route.name, {
    design: 'club-archive', tableRows: tableRows.length, visibleCards: cardRows.filter((r) => r.visible).length,
    tableDisplay: variant('table')?.display ?? null, breakpoints, probes,
  });
  if (frame) await p2Snap(page, { name: route.name, themeLabel: 'light', state: 'season-cards' }, probe, status);
  else await p2Check(page, probe, `${route.name} season cards`);
}

// --- E6: not-recorded cells against Classic ---------------------------------------------------------------------

type ClassicNr = { route: string; rows: number; columns: string[]; notRecorded: string[]; zero: string[]; at: string };

/** Classic's season table, read by header position (G, B, D, M, T, HO), whole-cell text `—` or `0` only. */
async function readClassicSeasonCells(page: Page): Promise<{ rows: number; columns: string[]; notRecorded: string[]; zero: string[] } | null> {
  return page.evaluate(([dash, cols]) => {
    const clean = (s: string | null) => (s ?? '').replace(/[↑↓↕]/g, '').replace(/\s+/g, ' ').trim();
    const heads = (t: Element) => Array.from(t.querySelectorAll('thead th')).map((h) => clean(h.textContent));
    const table = Array.from(document.querySelectorAll('table')).find((t) => {
      const h = heads(t);
      return h[0] === 'Season' && h.includes('GM') && h.includes('HO');
    });
    if (!table) return null;
    const h = heads(table);
    const positions: Record<string, number> = { goals: h.indexOf('G'), behinds: h.indexOf('B'), disposals: h.indexOf('D'), marks: h.indexOf('M'), tackles: h.indexOf('T'), hitouts: h.indexOf('HO') };
    const notRecorded: string[] = [];
    const zero: string[] = [];
    let rows = 0;
    for (const tr of Array.from(table.querySelectorAll('tbody tr'))) {
      const cells = Array.from(tr.children);
      const year = /^\d{4}/.exec(clean(cells[0]?.textContent ?? ''))?.[0];
      if (!year) continue;
      rows += 1;
      for (const col of cols) {
        const text = clean(cells[positions[col]]?.textContent ?? null);
        if (text === dash) notRecorded.push(`${year}|${col}`);
        else if (text === '0') zero.push(`${year}|${col}`);
      }
    }
    return { rows, columns: h, notRecorded: notRecorded.sort(), zero: zero.sort() };
  }, [NR_DASH, [...SEASON_STAT_COLS]] as const);
}

function classicNrFile(): string {
  const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE;
  expect(file, 'AFLDB_E2E_CLASSIC_NR_FILE is not set').toBeTruthy();
  return file!;
}

// --- E9 / V-1 ----------------------------------------------------------------------------------------------------

type PlaceholderFit = {
  placeholder: string; text: string; font: string; letterSpacing: number; textTransform: string; textWidth: number;
  contentWidth: number; boxWidth: number; fits: boolean; placeholderColor: string; placeholderOpacity: string;
  /** Fit of the measured text alone; `fits` is also true for the accepted hidden-placeholder-plus-visible-label case. */
  measuredFits: boolean;
  /** True only when the ::placeholder colour is fully transparent AND a visible label carries the same words. */
  placeholderHidden: boolean;
  labelText: string | null;
};

/** Placeholder text width (canvas measureText with the ::placeholder font) against the input's content box. */
async function measurePlaceholder(input: Locator): Promise<PlaceholderFit> {
  return input.evaluate((el) => {
    const input = el as HTMLInputElement;
    const ph = getComputedStyle(input, '::placeholder');
    const cs = getComputedStyle(input);
    const font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`;
    const letterSpacing = ph.letterSpacing === 'normal' ? 0 : parseFloat(ph.letterSpacing) || 0;
    const transform = ph.textTransform;
    let text = input.placeholder;
    if (transform === 'uppercase') text = text.toUpperCase();
    else if (transform === 'lowercase') text = text.toLowerCase();
    else if (transform === 'capitalize') text = text.replace(/\b(\p{L})/gu, (c) => c.toUpperCase());
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = font;
    const textWidth = ctx.measureText(text).width + letterSpacing * Array.from(text).length;
    const contentWidth = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const measuredFits = textWidth <= contentWidth;

    // Club Archive at 390 hides the header placeholder on purpose (color: transparent) because a visible label above the
    // input carries the same words (club-archive.css; plan 12.5). Accept exactly that: a fully transparent ::placeholder
    // colour AND a visible associated label whose normalised text equals the placeholder. Anything else is measured as before.
    const alphaOf = (color: string): number | null => {
      const c = color.trim().toLowerCase();
      if (c === 'transparent') return 0;
      const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c);
      if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
      const legacy = /^rgba\(\s*[^,]+,[^,]+,[^,]+,\s*([\d.]+)(%?)\s*\)$/.exec(c);
      if (legacy) return parseFloat(legacy[1]) / (legacy[2] ? 100 : 1);
      return null;
    };
    const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
    const isVisible = (e: Element) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity) > 0;
    };
    const labels: Element[] = Array.from(input.labels ?? []);
    for (const id of (input.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)) {
      const target = document.getElementById(id);
      if (target) labels.push(target);
    }
    const placeholderNorm = norm(input.placeholder);
    const matching = placeholderNorm ? labels.find((l) => isVisible(l) && norm(l.textContent ?? '') === placeholderNorm) : undefined;
    const placeholderHidden = alphaOf(ph.color) === 0 && matching !== undefined;
    return {
      placeholder: input.placeholder, text, font, letterSpacing, textTransform: transform, textWidth, contentWidth,
      boxWidth: input.getBoundingClientRect().width, fits: measuredFits || placeholderHidden, measuredFits,
      placeholderColor: ph.color, placeholderOpacity: ph.opacity,
      placeholderHidden, labelText: placeholderHidden ? (matching!.textContent ?? '').replace(/\s+/g, ' ').trim() : null,
    };
  });
}

/** The header search input, opening any visible menu toggle when it sits behind one. */
async function headerSearchInput(page: Page): Promise<{ input: Locator; opened: string[] }> {
  const input = page.locator('form[data-ds-search] input[name="q"]:visible').first();
  if ((await input.count()) > 0) return { input, opened: [] };
  const opened: string[] = [];
  for (const name of await visibleToggleNames(page)) {
    await openToggle(page, name);
    opened.push(name);
    if ((await input.count()) > 0) break;
  }
  return { input, opened };
}

const homeSearchInput = (page: Page) => page.locator('input[data-ds-home-search], [data-ds-home-search] input[name="q"], [data-ds-home-search] input').first();

/** Every distinct placeholder the home input shows over about ten seconds (it may rotate), each measured when shown. */
async function sampleHomePlaceholders(input: Locator, page: Page): Promise<PlaceholderFit[]> {
  const seen = new Map<string, PlaceholderFit>();
  for (let i = 0; i < 25; i += 1) {
    const current = await input.getAttribute('placeholder');
    if (current !== null && !seen.has(current)) seen.set(current, await measurePlaceholder(input));
    await page.waitForTimeout(400);
  }
  return [...seen.values()];
}

async function p2E9(browser: Browser): Promise<void> {
  const vp = viewport();
  const home = p2Route('home');
  await p2WithCtx(browser, 'light', {}, async (ctx) => {
    const { page, probe, status } = await p2Open(ctx, home);
    await p2ExpectFrame(page, home.path);
    const result: Record<string, unknown> = {};

    const { input: header, opened } = await headerSearchInput(page);
    await expect(header, `${P2_DESIGN} ${vp.width}: header search input visible`).toBeVisible();
    const fit = await measurePlaceholder(header);
    const form = header.locator('xpath=ancestor::form[1]');
    const submit = form.locator('button[type="submit"]:visible, input[type="submit"]:visible').first();
    const submitBox = (await submit.count()) > 0 ? await submit.boundingBox() : null;
    const submitVisible = submitBox !== null && submitBox.width > 0 && submitBox.height > 0;
    result.header = { ...fit, openedToggles: opened, submitVisible };
    expect.soft(fit.fits, `${P2_DESIGN} ${vp.width}: header placeholder "${fit.text}" ${fit.textWidth.toFixed(1)}px in ${fit.contentWidth.toFixed(1)}px`).toBe(true);

    const homeInput = homeSearchInput(page);
    if ((await homeInput.count()) > 0 && (await homeInput.isVisible())) {
      const samples = await sampleHomePlaceholders(homeInput, page);
      result.home = samples;
      for (const s of samples) {
        expect.soft(s.fits, `${P2_DESIGN} ${vp.width}: home placeholder "${s.text}" ${s.textWidth.toFixed(1)}px in ${s.contentWidth.toFixed(1)}px`).toBe(true);
      }
      expect.soft(samples.length, `${P2_DESIGN} ${vp.width}: the home input has a placeholder to measure`).toBeGreaterThan(0);
    } else {
      result.home = null;
      expect.soft(false, `${P2_DESIGN} ${vp.width}: [data-ds-home-search] input is not visible on /`).toBe(true);
    }

    if (vp.width === 390 || (P2_DESIGN === 'club-archive' && vp.width === 1440)) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await header.focus();
      await p2Snap(page, { name: home.name, themeLabel: 'light', state: 'header-search' }, probe, status, { headerSearch: result.header });
    }

    if (P2_DESIGN === 'club-archive' && vp.width === 390) {
      expect.soft(submitVisible, 'club-archive 390: header search shows a visible submit button (V-2)').toBe(true);
      await header.fill('martin');
      await Promise.all([
        page.waitForURL((u) => u.pathname === '/search' && u.searchParams.get('q') === 'martin', { timeout: 30_000 }),
        header.press('Enter'),
      ]);
      result.enterSubmits = new URL(page.url()).pathname + new URL(page.url()).search;
    }
    p2Record('e9', 'search-placeholders', result);
  });
}

type V1Label = {
  text: string; fontFamily: string; fontSize: string; fontWeight: string; letterSpacing: string;
  glyphAdvances: Array<{ glyph: string; advance: number }>; sumOfAdvances: number; kernedText: number; renderedWidth: number;
};

/** Observation only (V-1, I-12): Stats Desk small upper-case labels, per-glyph advance widths. Never fails a run. */
async function p2V1(browser: Browser): Promise<void> {
  const home = p2Route('home');
  await p2WithCtx(browser, 'light', {}, async (ctx) => {
    const { page } = await p2Open(ctx, home);
    const labels: V1Label[] = await page.evaluate(() => {
      const root = document.querySelector('.site-design') ?? document.body;
      const canvas = document.createElement('canvas').getContext('2d')!;
      const out: V1Label[] = [];
      for (const el of Array.from(root.querySelectorAll('*'))) {
        if (out.length >= 60) break;
        if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.nodeValue ?? '').trim())) continue;
        const cs = getComputedStyle(el);
        const px = parseFloat(cs.fontSize);
        const text = (el.textContent ?? '').trim();
        if (cs.textTransform !== 'uppercase' || !(px > 0) || px > 12 || !text || text.length > 40) continue;
        canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const upper = text.toUpperCase();
        const spacing = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0;
        const glyphs = Array.from(upper).map((glyph) => ({ glyph, advance: canvas.measureText(glyph).width }));
        const range = document.createRange();
        range.selectNodeContents(el);
        out.push({
          text: upper, fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing,
          glyphAdvances: glyphs, sumOfAdvances: glyphs.reduce((s, g) => s + g.advance, 0) + spacing * glyphs.length,
          kernedText: canvas.measureText(upper).width + spacing * glyphs.length, renderedWidth: range.getBoundingClientRect().width,
        });
      }
      return out;
    });
    p2Record('v1', 'sd-small-uppercase-labels-home-1440', { observation: 'not pass/fail (F-002 accepted)', count: labels.length, labels });
  });
}

// --- E4 journey, states, compare --------------------------------------------------------------------------------

/** Requests of one page, kept so their full headers can be read once the journey ends. */
function trackRequests(page: Page) {
  const reqs: PwRequest[] = [];
  page.on('request', (r) => reqs.push(r));
  return reqs;
}

async function summariseRequests(reqs: PwRequest[], baseURL: string) {
  const tag = process.env.AFLDB_E2E_RUN_TAG;
  const origin = new URL(baseURL).origin;
  const missingTag: string[] = [];
  let searchDocuments = 0;
  let searchOther = 0;
  let total = 0;
  for (const r of reqs) {
    const u = new URL(r.url());
    if (u.origin !== origin) continue;
    total += 1;
    if ((await r.allHeaders())['x-afldb-run-tag'] !== tag) missingTag.push(u.pathname);
    if (u.pathname === '/search') {
      if (r.isNavigationRequest()) searchDocuments += 1;
      else searchOther += 1;
    }
  }
  return { runTag: tag ?? null, total, missingTag, searchDocuments, searchOther };
}

async function p2Journey(browser: Browser, via: 'home' | 'header'): Promise<void> {
  const vp = viewport();
  const tag = process.env.AFLDB_E2E_RUN_TAG;
  expect(tag, 'AFLDB_E2E_RUN_TAG must be set so every journey request carries the run tag').toBeTruthy();
  const martin = p2Route('player-martin-leslie');
  const draft = p2Route('draft-1986');
  const baseURL = test.info().project.use.baseURL!;
  await p2WithCtx(browser, 'light', {}, async (ctx) => {
    const page = await ctx.newPage();
    const probe = watch(page);
    const reqs = trackRequests(page);
    const steps: Array<Record<string, unknown>> = [];
    const frame = async (state: string, status: number) => {
      await settle(page);
      await p2Snap(page, { name: `journey-${via}`, themeLabel: 'light', state }, probe, status);
    };

    const start = await page.goto('/', { waitUntil: 'load' });
    expect(start?.status(), '/ status').toBe(200);
    await settle(page);
    await waitForConsentBanner(page, P2_CONSENT);
    await p2ExpectFrame(page, '/');
    let input: Locator;
    if (via === 'home') {
      input = homeSearchInput(page);
    } else {
      input = (await headerSearchInput(page)).input;
    }
    await expect(input, `${via} search input visible`).toBeVisible();
    await input.fill('Martin Leslie');
    const searchSeen = page.waitForResponse((r) => new URL(r.url()).pathname === '/search', { timeout: 60_000 }).catch(() => null);
    const toSearch = page.waitForURL((u) => u.pathname === '/search', { timeout: 60_000 });
    // /search pre-fills its SearchBox from ?q=, which fetches /api/search/autocomplete on mount and opens the suggestion
    // list (SearchBox.tsx: role="listbox", position absolute, z-index 30) over the results table. A real user dismisses it
    // with Escape from the input or a click outside; the journey does the same, deterministically, before following the
    // result. The wait is for the autocomplete response made FROM /search (not the home page's own fetch while typing).
    const suggestSeen = page.waitForResponse((r) => {
      const u = new URL(r.url());
      return u.pathname === '/api/search/autocomplete' && new URL(r.frame().url()).pathname === '/search';
    }, { timeout: 30_000 }).catch(() => null);
    await input.press('Enter');
    await toSearch;
    const searchResponse = await searchSeen;
    steps.push({ step: 'search', url: new URL(page.url()).pathname + new URL(page.url()).search, status: searchResponse?.status() ?? null });

    await suggestSeen;
    const suggestionList = page.getByRole('listbox', { name: 'Search suggestions' });
    const suggestionsOpened = await suggestionList.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false);
    if (suggestionsOpened) {
      const searchBoxInput = page.locator('#main input[role="combobox"][name="q"]').first();
      await searchBoxInput.focus();
      await searchBoxInput.press('Escape');
    }
    await expect(suggestionList, `${via}: the search suggestion list is dismissed before a result is followed`).toBeHidden();
    steps.push({ step: 'suggestions-dismissed', suggestionsOpened });
    await frame('search', searchResponse?.status() ?? 200);

    // Scoped to the results region (<main id="main">), never the header, and never forced: Playwright's hit-target check
    // fails the click if anything still overlays the link.
    const playerLink = page.locator('#main').locator(`a[href="${martin.path}"]`).first();
    await expect(playerLink, `a search result links to ${martin.path}`).toBeVisible();
    const toProfile = page.waitForURL((u) => u.pathname === martin.path, { timeout: 60_000 });
    await playerLink.click();
    await toProfile;
    await expect(page.locator('[data-ds-page="player-profile"]'), 'profile page body').toHaveCount(1);
    steps.push({ step: 'profile', url: new URL(page.url()).pathname });
    await frame('profile', 200);

    const draftLink = page.locator('[data-ds-page="player-profile"] a[href^="/draft/1986"]').first();
    await expect(draftLink, "the profile's draft-year link to /draft/1986").toBeVisible();
    const toDraft = page.waitForURL((u) => u.pathname === draft.path, { timeout: 60_000 });
    await draftLink.click();
    await toDraft;
    await expect(page.locator('[data-ds-page="draft-year"]'), 'draft year page body').toHaveCount(1);
    const pickRow = page.locator('[data-ds-row]').filter({ has: page.locator(`a[href^="${martin.path}"]`) }).first();
    await expect(pickRow, 'the Martin Leslie pick row on /draft/1986').toBeVisible();
    await pickRow.scrollIntoViewIfNeeded();
    steps.push({ step: 'draft-pick-row', url: new URL(page.url()).pathname, rowId: await pickRow.getAttribute('data-ds-row') });
    await frame('draft', 200);

    const summary = await summariseRequests(reqs, baseURL);
    expect.soft(summary.missingTag, `every request carries x-afldb-run-tag: ${tag}`).toEqual([]);
    expect.soft(summary.searchDocuments, '/search document renders the journey caused').toBeGreaterThanOrEqual(1);
    p2Record('e4', `${via}-${vp.width}`, { steps, requests: summary, hydration: hydrationVerdict(probe) });
    await page.close();
  });
}

async function p2States(browser: Browser, states: Array<{ name: string; path: string; state: string }>, route: P2Route): Promise<void> {
  await p2WithCtx(browser, 'light', {}, async (ctx) => {
    for (const s of states) {
      const { page, probe, status } = await p2Open(ctx, { path: s.path, expect: route.expect }, s.path);
      try {
        await p2ExpectFrame(page, s.path);
        await p2Snap(page, { name: s.name, themeLabel: 'light', state: s.state }, probe, status, { path: s.path });
      } finally {
        await page.close();
      }
    }
  });
}

async function p2Toggled(browser: Browser): Promise<void> {
  const martin = p2Route('player-martin-leslie');
  await p2WithCtx(browser, 'light', {}, async (ctx) => {
    const { page, probe, status } = await p2Open(ctx, martin);
    let toggle = page.locator('.site-design .theme-toggle:visible').first();
    if ((await toggle.count()) === 0) {
      for (const name of await visibleToggleNames(page)) await openToggle(page, name);
      toggle = page.locator('.site-design .theme-toggle:visible').first();
    }
    expect(await toggle.count(), '.theme-toggle inside the wrapper').toBe(1);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await toggle.click({ timeout: 5_000 });
    await expect(page.locator('html'), '<html data-theme> flipped by the toggle').toHaveAttribute('data-theme', 'dark');
    await page.waitForTimeout(500);
    await p2Snap(page, { name: martin.name, themeLabel: 'light', state: 'toggled' }, probe, status, { startedFrom: 'light' });
  });
}

async function p2Compare(browser: Browser): Promise<void> {
  const martin = p2Route('player-martin-leslie');
  const jack = p2Route('player-jack-dyer');
  const ids = [playerIdOf(martin.path), playerIdOf(jack.path)];
  await p2WithCtx(browser, 'light', {}, async (ctx) => {
    const first = await p2Open(ctx, martin);
    const add1 = first.page.locator('[data-ds-compare-add]');
    await expect(add1, 'one add-to-compare control on the profile').toHaveCount(1);
    await expect(first.page.locator('[data-ds-compare-count="0"]'), 'tray count 0 before any add').toHaveCount(1);
    await add1.click();
    await expect(first.page.locator('[data-ds-compare-count="1"]'), 'tray count 1 after the first add').toHaveCount(1);
    await p2Snap(first.page, { name: martin.name, themeLabel: 'light', state: 'compare-1' }, first.probe, first.status, { trayCount: 1 });
    await first.page.close();

    const second = await p2Open(ctx, jack);
    const add2 = second.page.locator('[data-ds-compare-add]');
    await expect(add2, 'one add-to-compare control on the second profile').toHaveCount(1);
    await expect(second.page.locator('[data-ds-compare-count="1"]'), 'tray still holds one player on the next page').toHaveCount(1);
    await add2.click();
    await expect(second.page.locator('[data-ds-compare-count="2"]'), 'tray count 2 after the second add').toHaveCount(1);
    const href = (await second.page.locator('a[data-ds-compare-link]').getAttribute('href')) ?? '';
    const url = new URL(href, 'http://loopback.invalid');
    expect.soft([url.searchParams.get('a'), url.searchParams.get('b')].map(Number).sort(), `tray link ${href}`).toEqual([...ids].sort());
    await p2Snap(second.page, { name: jack.name, themeLabel: 'light', state: 'compare-2' }, second.probe, second.status, { trayCount: 2, href });
    p2Record('compare', `trays-${viewport().width}`, { ids, href });
    await second.page.close();
  });
}

// ---------------------------------------------------------------------------
// P2 specs
// ---------------------------------------------------------------------------

test.describe('site design capture P2 (ISSUE-388)', () => {
  if (!P2) {
    test('[p2] passes need AFLDB_E2E_P2=1', async () => {
      test.skip(true, 'AFLDB_E2E_P2 is not 1');
    });
    return;
  }
  const tag = `[p2:${P2_DESIGN}] `;

  // Classic candidate: the Classic side of E6 (the Classic route frames come from the unchanged Classic mode).
  test(`${tag}classic season-table not-recorded and zero cells (E6, Jack Dyer)`, async ({ browser }) => {
    test.skip(P2_DESIGN !== 'classic', 'AFLDB_E2E_DESIGN is not classic');
    onlyWidths(1440);
    const jack = p2Route('player-jack-dyer');
    await p2WithCtx(browser, 'light', {}, async (ctx) => {
      const { page } = await p2Open(ctx, jack);
      await expect(page.locator('[data-site-design]'), 'Classic: no design wrapper').toHaveCount(0);
      const read = await readClassicSeasonCells(page);
      expect(read, 'the Classic season table (headers Season, GM, ..., HO)').not.toBeNull();
      const out: ClassicNr = { route: jack.path, rows: read!.rows, columns: read!.columns, notRecorded: read!.notRecorded, zero: read!.zero, at: new Date().toISOString() };
      const file = classicNrFile();
      mkdirSync(dirname(resolve(file)), { recursive: true });
      writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
      expect(out.rows, 'Classic season rows read').toBeGreaterThan(0);
      p2Record('classicNr', jack.name, { rows: out.rows, notRecordedCells: out.notRecorded.length, zeroCells: out.zero.length });
    });
  });

  for (const theme of THEMES) {
    test(`${tag}routes, stored ${theme}: screenshots`, async ({ browser }) => {
      designOnly();
      await p2RoutesPass(browser, theme);
    });
  }

  for (const scheme of ['dark', 'light'] as const) {
    test(`${tag}state system-${scheme} on /`, async ({ browser }) => {
      designOnly();
      onlyWidths(390, 1440);
      await p2SystemPass(browser, scheme);
    });
  }

  test(`${tag}state theme toggled on Martin Leslie`, async ({ browser }) => {
    designOnly();
    onlyWidths(390);
    await p2Toggled(browser);
  });

  test(`${tag}state match-log empty (a season with no matches)`, async ({ browser }) => {
    designOnly();
    const route = p2Route('matches-martin-leslie');
    await p2States(browser, [{ name: route.name, path: `${route.path}?season=1900`, state: 'empty-season-1900' }], route);
  });

  test(`${tag}states /draft/1986: category, Father-Son, no-result filter`, async ({ browser }) => {
    designOnly();
    onlyWidths(1440, 390);
    const route = p2Route('draft-1986');
    await p2States(browser, [
      { name: route.name, path: `${route.path}?view=national`, state: 'view-national' },
      { name: route.name, path: `${route.path}?view=father-son`, state: 'view-father-son' },
      { name: route.name, path: `${route.path}?q=zzzzqxv`, state: 'filter-no-result' },
    ], route);
  });

  test(`${tag}E4 journey from the home search box to the draft pick row`, async ({ browser }) => {
    designOnly();
    onlyWidths(1440, 390);
    await p2Journey(browser, 'home');
  });

  test(`${tag}E4 journey from the header search to the draft pick row`, async ({ browser }) => {
    designOnly();
    onlyWidths(1440, 390);
    await p2Journey(browser, 'header');
  });

  test(`${tag}E5 mobile season tables, Martin Leslie and Jack Dyer`, async ({ browser }) => {
    designOnly();
    onlyWidths(390);
    await p2WithCtx(browser, 'light', {}, async (ctx) => {
      for (const name of P2_PROFILES) {
        const route = p2Route(name);
        const { page, probe, status } = await p2Open(ctx, route);
        try {
          await p2ExpectFrame(page, route.path);
          const frame = name === 'player-martin-leslie';
          if (P2_DESIGN === 'footy-record') await e5FootyRecord(page, probe, status, route, frame);
          else if (P2_DESIGN === 'stats-desk') await e5StatsDesk(page, probe, status, route, frame);
          else await e5ClubArchive(page, probe, status, route, frame);
        } finally {
          await page.close();
        }
      }
    });
  });

  test(`${tag}E6 not-recorded cells equal Classic (Jack Dyer)`, async ({ browser }) => {
    designOnly();
    const width = viewport().width;
    test.skip(width === 834 || (width === 390 && P2_DESIGN === 'stats-desk'), 'E6 runs at 1440 (390 too for footy-record and club-archive, whose phone tables hold every column)');
    const classic = JSON.parse(readFileSync(classicNrFile(), 'utf8')) as ClassicNr;
    const jack = p2Route('player-jack-dyer');
    await p2WithCtx(browser, 'light', {}, async (ctx) => {
      const { page, probe, status } = await p2Open(ctx, jack);
      await p2ExpectFrame(page, jack.path);
      const read = await readSeasons(page);
      const sets = designSets(read);
      const hidden = read.variants.filter((v) => !v.visible);
      expect.soft(hidden.every((v) => v.display === 'none'), `${jack.path}: a variant with no box is display:none (${JSON.stringify(hidden)})`).toBe(true);
      expect.soft(sets.cellCount, 'season statistic cells with a box').toBe(classic.rows * SEASON_STAT_COLS.length);
      expect.soft(sets.notRecorded, 'not-recorded cells by (season, column) equal Classic').toEqual(classic.notRecorded);
      expect.soft(sets.zero, 'zero cells by (season, column) equal Classic').toEqual(classic.zero);
      const key = page.locator('[data-ds-nr-key]:visible');
      expect.soft(await key.count(), 'the not-recorded key shows under the visible table').toBeGreaterThanOrEqual(1);
      p2Record('e6', `${jack.name}-${width}`, {
        classic: { rows: classic.rows, notRecorded: classic.notRecorded.length, zero: classic.zero.length },
        design: { cells: sets.cellCount, notRecorded: sets.notRecorded.length, zero: sets.zero.length },
        variants: read.variants, keyCount: await key.count(),
      });
      await p2Snap(page, { name: jack.name, themeLabel: 'light', state: 'not-recorded' }, probe, status, { notRecorded: sets.notRecorded.length, zero: sets.zero.length });
    });
  });

  test(`${tag}SD add to compare: tray 1 then 2`, async ({ browser }) => {
    test.skip(P2_DESIGN !== 'stats-desk', 'Stats Desk only (plan I-9)');
    onlyWidths(390, 1440);
    await p2Compare(browser);
  });

  test(`${tag}E9 placeholder fit, CA 390 submit (V-2, V-4)`, async ({ browser }) => {
    designOnly();
    await p2E9(browser);
  });

  test(`${tag}V-1 observation: SD upper-case label glyph advances on / (1440)`, async ({ browser }) => {
    test.skip(P2_DESIGN !== 'stats-desk', 'Stats Desk only');
    onlyWidths(1440);
    await p2V1(browser);
  });
});

// ---------------------------------------------------------------------------
// P3 passes (AFLDB-ISSUE-388 P3; plan P3 4, 8.1, 8.2, 8.4, 8.5, 10)
// ---------------------------------------------------------------------------
//
// Opt-in, driven by AFLDB_E2E_P3=1 (the kit also exports AFLDB_E2E_P2=1; the P2 tests above are titled `[p2:`, the P3 ones
// `[p3:`, so `--grep "\[p3:"` selects only these). The passes live in site-design-capture-p3.ts (and -p3-tables.ts), which
// cannot import this file back, so the helpers they borrow are handed over here. Registered last on purpose: the Classic
// `[p3:classic]` test merges a `p3` section into the file the P2 Classic test above writes, so it must run after it.
registerP3({
  mode: MODE,
  newCtx,
  installHealthSink,
  settle,
  watch,
  hydrationVerdict,
  waitForConsentBanner,
  expectConsentBannerPlacement,
  viewport,
  evidenceDir,
  mergeJson,
  countStray: COUNT_STRAY,
  readRoutes,
  aborted,
  idleTimeouts: () => idleTimeouts,
});

// ---------------------------------------------------------------------------
// P4 passes (AFLDB-ISSUE-388 P4; plan P4 6, 8 E3-E6 and E9, 10, 15)
// ---------------------------------------------------------------------------
//
// Opt-in, driven by AFLDB_E2E_P4=1 (the kit also exports AFLDB_E2E_P2=1 and AFLDB_E2E_P3=1; the P4 tests are titled `[p4:`, so
// `--grep "\[p4:"` selects only these). The passes live in site-design-capture-p4.ts (and -p4-tables.ts), which cannot import this
// file back, so the same helpers as P3 are handed over here. Registered after P3 on purpose: the Classic `[p4:classic]` test merges
// a `p4` section into the file the P2 Classic test writes and the `[p3:classic]` test extends, so it must run last.
registerP4({
  mode: MODE,
  newCtx,
  installHealthSink,
  settle,
  watch,
  hydrationVerdict,
  waitForConsentBanner,
  expectConsentBannerPlacement,
  viewport,
  evidenceDir,
  mergeJson,
  countStray: COUNT_STRAY,
  readRoutes,
  aborted,
  idleTimeouts: () => idleTimeouts,
});

// ---------------------------------------------------------------------------
// P5 passes (AFLDB-ISSUE-388 P5; plan P5 6, 8 E3 and E5-E9, 10, 15)
// ---------------------------------------------------------------------------
//
// Opt-in, driven by AFLDB_E2E_P5=1 (the kit also exports AFLDB_E2E_P2=1, _P3=1 and _P4=1; the P5 tests are titled `[p5:`, so
// `--grep "\[p5:"` selects only these). The passes live in site-design-capture-p5.ts (and -p5-tables.ts), which cannot import this
// file back, so the same helpers as P3 and P4 are handed over, plus `headerSearchInput`. Registered after P4 on purpose: the Classic
// `[p5:classic]` test merges a `p5` section into the file the P2 Classic test writes and the `[p3:classic]` and `[p4:classic]` tests
// extend, so it must run last. Every P5 browser context is made by the P5 host kit's telemetry layer (AFLDB_KIT_DIR), never by `newCtx`.
registerP5({
  mode: MODE,
  newCtx,
  installHealthSink,
  settle,
  watch,
  hydrationVerdict,
  waitForConsentBanner,
  expectConsentBannerPlacement,
  viewport,
  evidenceDir,
  mergeJson,
  countStray: COUNT_STRAY,
  readRoutes,
  aborted,
  idleTimeouts: () => idleTimeouts,
  headerSearchInput,
});

// ---------------------------------------------------------------------------
// P6 passes (AFLDB-ISSUE-388 P6; plan P6 5 (E3, E5, E6, E9, E10), 6, 10)
// ---------------------------------------------------------------------------
//
// Opt-in, driven by AFLDB_E2E_P6=1 (the kit also exports AFLDB_E2E_P2=1 to _P5=1; the P6 tests are titled `[p6:`, so
// `--grep "\[p6:"` selects only these). The passes live in site-design-capture-p6.ts (and -p6-tables.ts), which cannot import
// this file back, so the P3 helper set is handed over here. Registered after P5 on purpose: the Classic `[p6:classic]` test merges
// a `p6` section into the file the P2 Classic test writes and the earlier Classic tests extend, so it must run last. Every P6
// browser context is made by the host kit's telemetry layer (AFLDB_KIT_DIR), never by `newCtx`.
registerP6({
  mode: MODE,
  newCtx,
  installHealthSink,
  settle,
  watch,
  hydrationVerdict,
  waitForConsentBanner,
  expectConsentBannerPlacement,
  viewport,
  evidenceDir,
  mergeJson,
  countStray: COUNT_STRAY,
  readRoutes,
  aborted,
  idleTimeouts: () => idleTimeouts,
});
