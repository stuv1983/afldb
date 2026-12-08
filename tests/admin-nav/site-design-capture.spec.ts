// tests | Playwright spec capturing ISSUE-388 screenshots and computed styles per viewport
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

/**
 * AFLDB-ISSUE-388 plan 5.3: the visual evidence capture, one project per
 * viewport (capture-1440, capture-834, capture-390).
 *
 * Mirrors issues/open/AFLDB-ISSUE-388-evidence/baseline/tools/capture.cjs
 * (same selectors, same 39 properties, same settle rules, same JSON shape) so
 * a P1a capture is comparable to the P1.0 baseline.
 *
 *   AFLDB_E2E_EVIDENCE_DIR     required: images/ and the JSON files go here
 *   AFLDB_E2E_CAPTURE_ROUTES   JSON [{name,path,audience:'public'|'anon'|'admin',expect}]
 *   AFLDB_E2E_SESSION_SECRET   mints the beta cookie for `public` routes (never printed)
 *   AFLDB_E2E_BETA_EPOCH       beta epoch for that cookie (default 1)
 *   AFLDB_E2E_CAPTURE_BANNER   "1" also runs the banner-on pass
 *
 * Outputs (<w> is the viewport width):
 *   images/<name>__<w>x<h>__<theme>.png            (+ __banner for the banner pass)
 *   computed-style.<w>.json / computed-style-banner.<w>.json
 *   capture-meta.<w>.json   status, console errors, aborted requests, idle timeouts
 *
 * Audiences: `public` gets a minted beta cookie, `anon` gets nothing, `admin`
 * uses the project's signed-in storage state. Every context declines the
 * consent banner and is network-guarded to localhost / 127.0.0.1.
 */

const STATE_PATH = resolve('tests/admin-nav/.auth/state.json');
const LOOPBACK = new Set(['127.0.0.1', 'localhost']);
const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];
type Audience = 'public' | 'anon' | 'admin';
type CaptureRoute = { name: string; path: string; audience: Audience; expect: number };
type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;

// Same element list and properties as capture.cjs:57-71.
const STYLE_SELECTORS: Array<[string, string]> = [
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

const aborted: string[] = [];
let idleTimeouts = 0;

// ---------------------------------------------------------------------------
// Inputs and outputs
// ---------------------------------------------------------------------------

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
 * `browser.newContext()` does not inherit the project's `use` options (only
 * the `context` fixture does), so viewport, user agent, proxy and base URL are
 * passed explicitly.
 */
async function newCtx(
  browser: Browser,
  audience: Audience,
  theme: Theme,
  state?: StorageState,
): Promise<BrowserContext> {
  const use = test.info().project.use;
  if (!use.baseURL) throw new Error('baseURL is not configured');
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    userAgent: use.userAgent,
    deviceScaleFactor: 1,
    proxy: use.proxy,
    extraHTTPHeaders: use.extraHTTPHeaders,
    storageState: state ?? (audience === 'admin' ? STATE_PATH : { cookies: [], origins: [] }),
  });
  const cookies = [{ name: 'afldb_consent', value: 'declined', url: use.baseURL }];
  if (audience === 'public') {
    cookies.push({ name: 'afldb_beta', value: betaCookieValue(), url: use.baseURL });
  }
  await context.addCookies(cookies);
  await installGuard(context);
  await context.addInitScript((t) => {
    try {
      localStorage.setItem('afldb-theme', t);
    } catch {
      /* storage unavailable */
    }
  }, theme);
  return context;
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

async function captureRoute(
  context: BrowserContext,
  route: CaptureRoute,
  theme: Theme,
  banner: boolean,
): Promise<void> {
  const vp = viewport();
  const key = `${route.name}__${vp.width}x${vp.height}__${theme}`;
  const file = `${key}${banner ? '__banner' : ''}.png`;
  const dir = evidenceDir();
  mkdirSync(join(dir, 'images'), { recursive: true });

  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 300)}`));
  try {
    const response = await page.goto(route.path, { waitUntil: 'load' });
    const status = response?.status() ?? 0;
    // In the banner pass an `anon` route (e.g. /admin/login) is visited by a
    // signed-in admin and may legitimately redirect, so its status is only recorded.
    if (!(banner && route.audience === 'anon')) {
      expect(status, `${route.path} status`).toBe(route.expect);
    }
    await settle(page);

    const dataTheme = await page.evaluate(() => document.documentElement.dataset.theme ?? null);
    expect(dataTheme, `${route.path} <html data-theme>`).toBe(theme);

    if (banner) {
      await expect(page.locator('[data-preview-banner="active"]'), `${route.path} banner`).toHaveCount(1);
    }

    // Trivially true in P1a (no design shells); the check stays so P1b inherits it.
    const stray = await page.evaluate(() => Array.from(document.querySelectorAll('*')).filter(
      (el) => Array.from(el.classList).some((c) => c.startsWith('ds-')) && !el.closest('.site-design'),
    ).length);
    expect(stray, `${route.path}: elements with a ds- class outside .site-design`).toBe(0);

    await page.screenshot({
      path: join(dir, 'images', file),
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
    });
    const computed = await page.evaluate(([sels, props]) => {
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
    }, [STYLE_SELECTORS, STYLE_PROPS] as const);

    mergeJson(`computed-style${banner ? '-banner' : ''}.${vp.width}.json`, (json) => {
      json.selectors = STYLE_SELECTORS;
      json.properties = STYLE_PROPS;
      const captures = (json.captures ?? {}) as Record<string, unknown>;
      captures[key] = computed;
      json.captures = captures;
    });
    mergeJson(`capture-meta.${vp.width}.json`, (json) => {
      json.viewport = vp;
      json.aborted = { count: aborted.length, hosts: [...new Set(aborted)].sort() };
      json.idleTimeouts = idleTimeouts;
      const captures = (json.captures ?? {}) as Record<string, unknown>;
      captures[file] = { status, at: new Date().toISOString(), consoleErrors: errors };
      json.captures = captures;
    });
  } finally {
    await page.close();
  }
}

/** One Classic preview started through the settings button; returns the signed-in, previewing storage state. */
async function startBannerState(browser: Browser): Promise<StorageState> {
  const context = await newCtx(browser, 'admin', 'light');
  try {
    const page = await context.newPage();
    await page.goto('/admin/settings');
    const button = page.locator('[data-site-design-settings] [data-preview-start="classic"]');
    await expect(button).toBeVisible();
    const navigated = page.waitForEvent('framenavigated', (f) => f === page.mainFrame());
    await button.click();
    await navigated;
    await page.waitForLoadState('load');
    await expect(page.locator('[data-preview-banner="active"]')).toHaveCount(1);
    return await context.storageState();
  } finally {
    await context.close();
  }
}

async function runPass(browser: Browser, theme: Theme, state?: StorageState): Promise<void> {
  const routes = readRoutes();
  const contexts = new Map<Audience, BrowserContext>();
  try {
    for (const route of routes) {
      // With a banner state every route is visited by the previewing admin.
      const audience: Audience = state ? 'admin' : route.audience;
      let context = contexts.get(audience);
      if (!context) {
        context = await newCtx(browser, audience, theme, state);
        contexts.set(audience, context);
      }
      await captureRoute(context, route, theme, Boolean(state));
    }
  } finally {
    for (const context of contexts.values()) await context.close();
  }
}

// ---------------------------------------------------------------------------
// Specs
// ---------------------------------------------------------------------------

test.describe('site design capture (P1a)', () => {
  let bannerState: StorageState | undefined;

  for (const theme of THEMES) {
    test(`routes, stored ${theme}: screenshots and computed styles`, async ({ browser }) => {
      await runPass(browser, theme);
    });
  }

  for (const theme of THEMES) {
    test(`banner on, stored ${theme}: screenshots and computed styles`, async ({ browser }) => {
      test.skip(process.env.AFLDB_E2E_CAPTURE_BANNER !== '1', 'AFLDB_E2E_CAPTURE_BANNER is not 1');
      bannerState ??= await startBannerState(browser);
      await runPass(browser, theme, bannerState);
    });
  }

  // P1b: the shells do not exist yet. Kept so the intent is visible in the list.
  test('per-design nav parity, including the AFLW swap', async () => {
    test.skip(true, 'P1b: needs design shells');
  });

  test('preset and layout equality runs', async () => {
    test.skip(true, 'P1b: needs design shells');
  });
});
