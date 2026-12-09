// tests | Playwright spec proving ISSUE-388 design preview lifecycle and no-leak behaviour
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
 * AFLDB-ISSUE-388 plan 3.5 / 5.2 / 5.4 / 5.5: the Draft Mode design preview in
 * a real browser, against a production build.
 *
 * Run by the orchestrator on the DEV host (project `site-design-preview`, then
 * `site-design-signout` last) against a loopback build, with
 * AFLDB_E2E_LOOPBACK_ONLY=1 so nothing but localhost / 127.0.0.1 is reachable.
 * Every context this file creates also installs a route guard that aborts any
 * other host and counts the aborts into the evidence.
 *
 * Nothing here ever submits the settings save form (it writes the database):
 * only the Preview buttons are clicked. Cookie VALUES are never recorded.
 *
 *   AFLDB_E2E_EVIDENCE_DIR      writes preview-evidence.json (skipped if unset)
 *   AFLDB_E2E_SESSION_SECRET    signs the forged claims (claim-expiry case)
 *   AFLDB_E2E_BUILD_ID          recorded only
 *   AFLDB_E2E_AFLDB_ENV         recorded only
 *   AFLDB_E2E_PREVIEW_DESIGN    classic (default) | footy-record | stats-desk | club-archive. The
 *                               design the start, exit, expiry, soft-navigation and sign-out cases
 *                               preview. Not classic: the start also requires exactly one
 *                               [data-site-design="<design>"] on the public page it lands on, the
 *                               exit and soft-navigation cases require no [data-site-design] and no
 *                               banner, and staff screens still contain no .site-design. Every
 *                               evidence key carries `design`; a non-classic run writes
 *                               preview-evidence.<design>.json and preview-signout-evidence.<design>.json
 *                               (classic keeps the P1a file names).
 *
 * The cross-origin replay, catch-all and cookie-attribute cases are unchanged: the replay uses the
 * start action this run captured, so it replays the previewed design's start.
 */

const STATE_PATH = resolve('tests/admin-nav/.auth/state.json');
const DRAFT_COOKIE = '__prerender_bypass';
const CLAIM_COOKIE = 'afldb_design_preview';
const EVIL_ORIGIN = 'http://evil.example.invalid';
const LOOPBACK = new Set(['127.0.0.1', 'localhost']);

type PwCookie = Awaited<ReturnType<BrowserContext['cookies']>>[number];
type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;
type Marked = { __afldbMarker?: boolean };
type StartAction = {
  url: string;
  headers: Record<string, string>;
  body: Buffer | null;
};

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

const EVIDENCE_DIR = process.env.AFLDB_E2E_EVIDENCE_DIR;
const aborted: string[] = [];

const KNOWN_DESIGNS = ['classic', 'footy-record', 'stats-desk', 'club-archive'];
function readDesign(): string {
  const raw = process.env.AFLDB_E2E_PREVIEW_DESIGN ?? 'classic';
  if (!KNOWN_DESIGNS.includes(raw)) {
    throw new Error(`AFLDB_E2E_PREVIEW_DESIGN must be one of ${KNOWN_DESIGNS.join(', ')} (got "${raw}")`);
  }
  return raw;
}
/** The design every case previews (default classic = the P1a behaviour). */
const DESIGN = readDesign();

/** Merge `value` under `key` into an evidence file (re-read, so a worker restart loses nothing). */
function record(file: string, key: string, value: unknown): void {
  if (!EVIDENCE_DIR) return;
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  const path = join(EVIDENCE_DIR, file);
  let current: Record<string, unknown> = {};
  if (existsSync(path)) {
    try {
      current = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    } catch {
      current = {};
    }
  }
  current[key] = value;
  current.guard = {
    allowedHosts: [...LOOPBACK],
    abortedRequests: aborted.length,
    abortedHosts: [...new Set(aborted)].sort(),
  };
  writeFileSync(path, `${JSON.stringify(current, null, 2)}\n`);
}

const cookieAttrs = (c: PwCookie | undefined) => (c
  ? {
    name: c.name,
    httpOnly: c.httpOnly,
    secure: c.secure,
    sameSite: c.sameSite,
    path: c.path,
    expires: c.expires,
  }
  : null);

async function runMeta(browser: Browser, page: Page) {
  const base = test.info().project.use.baseURL ?? '';
  return {
    design: DESIGN,
    baseURL: base,
    host: base ? new URL(base).host : null,
    pageUrl: page.url(),
    buildId: process.env.AFLDB_E2E_BUILD_ID ?? null,
    browser: { name: browser.browserType().name(), version: browser.version() },
    afldbEnv: process.env.AFLDB_E2E_AFLDB_ENV ?? null,
    loopbackOnly: process.env.AFLDB_E2E_LOOPBACK_ONLY === '1',
  };
}

// ---------------------------------------------------------------------------
// Contexts
// ---------------------------------------------------------------------------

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

type Who = 'admin' | 'anon' | { state: StorageState };

/**
 * A guarded context. `browser.newContext()` does not inherit the project's
 * `use` options (only the `context` fixture does), so they are passed
 * explicitly, proxy included. Every context declines the consent banner.
 */
async function newContext(browser: Browser, who: Who): Promise<BrowserContext> {
  const use = test.info().project.use;
  if (!use.baseURL) throw new Error('baseURL is not configured');
  const storageState = who === 'admin'
    ? STATE_PATH
    : who === 'anon'
      ? { cookies: [], origins: [] }
      : who.state;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    userAgent: use.userAgent,
    deviceScaleFactor: use.deviceScaleFactor,
    proxy: use.proxy,
    extraHTTPHeaders: use.extraHTTPHeaders,
    storageState,
  });
  await context.addCookies([{ name: 'afldb_consent', value: 'declined', url: use.baseURL }]);
  await installGuard(context);
  return context;
}

async function previewCookies(context: BrowserContext) {
  const all = await context.cookies();
  return {
    draft: all.find((c) => c.name === DRAFT_COOKIE),
    claim: all.find((c) => c.name === CLAIM_COOKIE),
  };
}

// ---------------------------------------------------------------------------
// Page helpers
// ---------------------------------------------------------------------------

const mark = (page: Page) => page.evaluate(() => {
  (window as unknown as Marked).__afldbMarker = true;
});
const markSurvived = (page: Page) => page.evaluate(
  () => (window as unknown as Marked).__afldbMarker === true,
);

/** Run `trigger`, wait for the main frame to navigate, and prove it was a full document load. */
async function fullLoadAfter(page: Page, trigger: () => Promise<unknown>): Promise<void> {
  await mark(page);
  // The page `load` event fires only for a new main-frame document. `framenavigated` also fires for a
  // same-document history update, which Next's router makes when a Server Action returns, before the
  // client's location.assign has run (DEV host, 8 Dec 2026), so it cannot tell the two apart.
  const loaded = page.waitForEvent('load');
  await trigger();
  await loaded;
  expect(await markSurvived(page), 'expected a full document load, not a soft navigation').toBe(false);
}

/** Click the settings Preview button; resolves with the captured Server Action POST. */
async function startPreview(page: Page, design = 'classic'): Promise<StartAction> {
  await page.goto('/admin/settings');
  const button = page.locator(`[data-site-design-settings] [data-preview-start="${design}"]`);
  await expect(button).toBeVisible();
  const posted = page.waitForRequest(
    (r) => r.method() === 'POST' && 'next-action' in r.headers(),
  );
  await fullLoadAfter(page, () => button.click());
  const req = await posted;
  const headers = await req.allHeaders();
  expect(new URL(page.url()).pathname, 'start ends on /').toBe('/');
  await expectDesignFrame(page);
  return { url: req.url(), headers, body: req.postDataBuffer() };
}

async function exitPreview(page: Page): Promise<void> {
  await fullLoadAfter(page, () => page.locator('[data-preview-exit]').click());
}

async function expectBanner(page: Page, state: 'active' | 'ended', design?: string): Promise<void> {
  const banner = page.locator('[data-preview-banner]');
  await expect(banner).toHaveCount(1);
  await expect(banner).toHaveAttribute('data-preview-banner', state);
  if (design) await expect(banner).toHaveAttribute('data-preview-design', design);
}

async function expectNoDesign(page: Page): Promise<void> {
  await expect(page.locator('.site-design, [data-site-design]')).toHaveCount(0);
}

/** A previewed public page carries exactly one wrapper for DESIGN (nothing to check for classic). */
async function expectDesignFrame(page: Page): Promise<void> {
  if (DESIGN === 'classic') return;
  await expect(page.locator(`[data-site-design="${DESIGN}"]`), `${DESIGN} wrapper on ${page.url()}`).toHaveCount(1);
  await expect(page.locator('[data-site-design]'), `any wrapper on ${page.url()}`).toHaveCount(1);
}

/** Classic witness (brief DOM contract): data-site-layout, .site-header, no design wrapper. */
async function expectClassicFrame(page: Page): Promise<void> {
  await expect(page.locator('html[data-site-layout]')).toHaveCount(1);
  await expect(page.locator('.site-header').first()).toBeAttached();
  await expectNoDesign(page);
}

// ---------------------------------------------------------------------------
// Claim forging (expiry case). Format per src/lib/auth/tokens.ts.
// ---------------------------------------------------------------------------

const b64u = (buf: Buffer) => buf.toString('base64url');

function signPreviewClaim(adminId: string, design: string, exp: number, secret: string): string {
  const payload = Buffer.from(JSON.stringify({
    v: 1, kind: 'preview', sub: `${adminId}:${design}`, exp, epoch: 1,
  }));
  const mac = createHmac('sha256', secret).update(payload).digest();
  return `${b64u(payload)}.${b64u(mac)}`;
}

/** A beta-access claim, exactly as the capture spec mints it, for a signed-out reader of a public page. */
function signBetaClaim(secret: string): string {
  const payload = Buffer.from(JSON.stringify({
    v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600,
    epoch: Number(process.env.AFLDB_E2E_BETA_EPOCH ?? 1),
  }));
  const mac = createHmac('sha256', secret).update(payload).digest();
  return `${b64u(payload)}.${b64u(mac)}`;
}

function adminIdOf(claimValue: string): string {
  const raw = decodeURIComponent(claimValue);
  const payload = JSON.parse(Buffer.from(raw.split('.')[0], 'base64url').toString('utf8')) as {
    sub?: string;
    kind?: string;
  };
  expect(payload.kind, 'live claim kind').toBe('preview');
  const sub = payload.sub ?? '';
  const cut = sub.lastIndexOf(':');
  expect(cut, 'live claim sub is "<adminId>:<design>"').toBeGreaterThan(0);
  return sub.slice(0, cut);
}

async function replaceClaim(context: BrowserContext, original: PwCookie, value: string) {
  await context.addCookies([{
    name: original.name,
    value,
    domain: original.domain,
    path: original.path,
    expires: original.expires,
    httpOnly: original.httpOnly,
    secure: original.secure,
    sameSite: original.sameSite,
  }]);
}

// ---------------------------------------------------------------------------
// Specs
// ---------------------------------------------------------------------------

// Classic keeps the P1a names; another design writes beside them without overwriting.
const EVIDENCE_FILE = DESIGN === 'classic' ? 'preview-evidence.json' : `preview-evidence.${DESIGN}.json`;
const SIGNOUT_EVIDENCE_FILE = DESIGN === 'classic'
  ? 'preview-signout-evidence.json'
  : `preview-signout-evidence.${DESIGN}.json`;

test.describe('site design preview (P1a)', () => {
  // One shared admin context walks the lifecycle in order; a failure skips the
  // rest, which would be meaningless without a working start.
  test.describe.configure({ mode: 'serial' });

  let admin: BrowserContext | undefined;
  let page: Page;
  let preStartState: StorageState | undefined;
  let startAction: StartAction | undefined;

  test.afterAll(async () => {
    await admin?.close();
  });

  test(`start (${DESIGN}): full load, banner active, preview document private and no-store, cookies recorded`, async ({ browser }) => {
    admin = await newContext(browser, 'admin');
    page = await admin.newPage();
    preStartState = await admin.storageState();

    startAction = await startPreview(page, DESIGN);
    await expectBanner(page, 'active', DESIGN);

    // Plan 5.5: a run that cannot show the Secure Draft Mode cookie stored stops P1a.
    const { draft, claim } = await previewCookies(admin);
    expect(
      draft,
      `Draft Mode cookie ${DRAFT_COOKIE} is not stored in the browser context; plan 5.5 requires stopping P1a and going to the owner`,
    ).toBeTruthy();
    expect(claim, `claim cookie ${CLAIM_COOKIE} is not stored`).toBeTruthy();

    // The preview document itself: never in the public cache (plan 3.5).
    const response = await page.goto('/');
    expect(response, 'document response for /').toBeTruthy();
    const cacheControl = (await response!.allHeaders())['cache-control'] ?? '';
    expect(cacheControl, 'preview document Cache-Control').toMatch(/private/i);
    expect(cacheControl, 'preview document Cache-Control').toMatch(/no-store/i);
    await expectBanner(page, 'active', DESIGN);
    await expectDesignFrame(page);

    record(EVIDENCE_FILE, 'start', {
      ...(await runMeta(browser, page)),
      cacheControl,
      status: response!.status(),
      cookies: { draftMode: cookieAttrs(draft), claim: cookieAttrs(claim) },
      startActionPost: { url: startAction.url, hasNextActionHeader: 'next-action' in startAction.headers },
    });
  });

  test('banner is also present on staff screens while Draft Mode is on, and they carry no design', async () => {
    const seen: Record<string, string | null> = {};
    for (const path of ['/admin', '/admin/settings']) {
      const response = await page.goto(path);
      expect(response!.status(), `${path} status`).toBeLessThan(400);
      await expectBanner(page, 'active', DESIGN);
      await expectNoDesign(page);
      seen[path] = await page.locator('[data-preview-banner]').getAttribute('data-preview-banner');
    }
    record(EVIDENCE_FILE, 'staffScreensWithDraftModeOn', seen);
  });

  test('Exit: full load, no banner, both cookies gone', async ({ browser }) => {
    await page.goto('/admin/settings');
    await expectBanner(page, 'active', DESIGN);
    await exitPreview(page);
    await expect(page.locator('[data-preview-banner]')).toHaveCount(0);
    const { draft, claim } = await previewCookies(admin!);
    expect(draft, `${DRAFT_COOKIE} removed by Exit`).toBeUndefined();
    expect(claim, `${CLAIM_COOKIE} removed by Exit`).toBeUndefined();
    if (DESIGN !== 'classic') {
      // A public page after Exit: no banner and no design wrapper (plan 5.4 item 5 / 5.5 with a design).
      await page.goto('/');
      await expect(page.locator('[data-preview-banner]')).toHaveCount(0);
      await expectNoDesign(page);
    }
    record(EVIDENCE_FILE, 'exit', { ...(await runMeta(browser, page)), cookiesGone: true });
  });

  test('claim expiry: a valid forged claim keeps the preview, an expired one shows "ended" after reload', async ({ browser }) => {
    const secret = process.env.AFLDB_E2E_SESSION_SECRET;
    expect(secret, 'AFLDB_E2E_SESSION_SECRET is not set').toBeTruthy();

    await startPreview(page, DESIGN);
    await expectBanner(page, 'active', DESIGN);
    const { claim } = await previewCookies(admin!);
    expect(claim, 'live claim cookie after a real start').toBeTruthy();
    const adminId = adminIdOf(claim!.value);

    // Control: a freshly forged, unexpired claim must verify. Without this an
    // "ended" below could merely mean the forging code or secret is wrong.
    const now = Math.floor(Date.now() / 1000);
    await replaceClaim(admin!, claim!, signPreviewClaim(adminId, DESIGN, now + 3600, secret!));
    await page.reload();
    await expectBanner(page, 'active', DESIGN);
    await expectDesignFrame(page);

    // The expiry case proper.
    await replaceClaim(admin!, claim!, signPreviewClaim(adminId, DESIGN, now - 3600, secret!));
    await page.reload();
    await expectBanner(page, 'ended');
    await expect(page.locator('[data-preview-banner]')).not.toHaveAttribute('data-preview-design', /.+/);
    await expectNoDesign(page);

    // Draft Mode is still on here; Exit from the "ended" banner cleans up.
    await exitPreview(page);
    await expect(page.locator('[data-preview-banner]')).toHaveCount(0);
    const after = await previewCookies(admin!);
    expect(after.draft).toBeUndefined();
    expect(after.claim).toBeUndefined();
    record(EVIDENCE_FILE, 'claimExpiry', {
      ...(await runMeta(browser, page)),
      forgedValidBanner: 'active',
      forgedExpiredBanner: 'ended',
    });
  });

  test('soft navigation after Exit to a page viewed in preview shows no witness (5.4 item 5)', async ({ browser }) => {
    await startPreview(page, DESIGN);
    await expectBanner(page, 'active', DESIGN);

    const hrefs = await page.locator('a[href^="/"]').evaluateAll(
      (as) => as.map((a) => a.getAttribute('href') ?? ''),
    );
    const target = hrefs.includes('/about')
      ? '/about'
      : hrefs.find((h) => /^\/[a-z0-9][a-z0-9/_-]*$/i.test(h) && !/^\/(admin|beta|_next)/.test(h));
    expect(target, 'an in-page public link on / to view in preview').toBeTruthy();

    await page.goto(target!);
    await expectBanner(page, 'active', DESIGN);
    await expectDesignFrame(page);
    await exitPreview(page);
    await expect(page.locator('[data-preview-banner]')).toHaveCount(0);

    await page.goto('/');
    await mark(page);
    await page.locator(`a[href="${target}"]:visible`).first().click();
    await page.waitForURL((u) => new URL(u).pathname === target);
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
    const softNav = await markSurvived(page);
    await expect(page.locator('[data-preview-banner]')).toHaveCount(0);
    await expectNoDesign(page);
    record(EVIDENCE_FILE, 'softNavAfterExit', {
      ...(await runMeta(browser, page)),
      target,
      clientSideNavigation: softNav,
      witnessAbsent: true,
    });
  });

  test('cross-origin replay of the start Server Action is refused and sets no preview cookie', async ({ browser }) => {
    expect(startAction, 'the start action must have been captured by the first test').toBeTruthy();
    expect(preStartState, 'pre-start storage state').toBeTruthy();
    const action = startAction!;

    const forward: Record<string, string> = {};
    for (const key of ['next-action', 'content-type', 'accept', 'next-router-state-tree', 'next-url', 'rsc']) {
      if (action.headers[key]) forward[key] = action.headers[key];
    }

    // The replay runs in a fresh admin context that has NO preview cookies, so
    // a successful replay would show up in its cookie jar.
    const victim = await newContext(browser, { state: preStartState! });
    const response = await victim.request.post(action.url, {
      headers: { ...forward, origin: EVIL_ORIGIN },
      data: action.body ?? undefined,
      maxRedirects: 0,
      failOnStatusCode: false,
    });
    const setCookieNames = response.headersArray()
      .filter((h) => h.name.toLowerCase() === 'set-cookie')
      .map((h) => h.value.split('=')[0].trim());
    const text = await response.text();
    const jar = await previewCookies(victim);
    const refused = !response.ok() || /invalid server actions request|forbidden|error/i.test(text);
    record(EVIDENCE_FILE, 'crossOriginReplay', {
      origin: EVIL_ORIGIN,
      status: response.status(),
      setCookieNames,
      jarHasDraft: Boolean(jar.draft),
      jarHasClaim: Boolean(jar.claim),
      refused,
      bodyPreview: text.slice(0, 160),
    });
    await victim.close();

    expect(setCookieNames, 'no Draft Mode / claim Set-Cookie on a cross-origin replay').not.toContain(DRAFT_COOKIE);
    expect(setCookieNames).not.toContain(CLAIM_COOKIE);
    expect(jar.draft, 'no Draft Mode cookie after a cross-origin replay').toBeUndefined();
    expect(jar.claim, 'no claim cookie after a cross-origin replay').toBeUndefined();
    expect(refused, `replay status ${response.status()} was neither an error status nor an error payload`).toBe(true);

    // Control (informational, never fails the test): the same replay with the
    // genuine Origin should be accepted, which shows the replay mechanics are
    // valid and the refusal above is about the Origin only.
    const control = await newContext(browser, { state: preStartState! });
    const base = new URL(action.url).origin;
    const ok = await control.request.post(action.url, {
      headers: { ...forward, origin: base },
      data: action.body ?? undefined,
      maxRedirects: 0,
      failOnStatusCode: false,
    });
    const controlNames = ok.headersArray()
      .filter((h) => h.name.toLowerCase() === 'set-cookie')
      .map((h) => h.value.split('=')[0].trim());
    record(EVIDENCE_FILE, 'crossOriginReplayControl', {
      origin: base,
      status: ok.status(),
      setCookieNames: controlNames,
    });
    if (!controlNames.includes(DRAFT_COOKIE)) {
      test.info().annotations.push({
        type: 'replay-control',
        description: `same-origin replay did not set ${DRAFT_COOKIE} (status ${ok.status()}); the refusal above is not proven to be origin-specific`,
      });
    }
    await control.close();
  });

  test('staff screens carry no design; unmatched /admin and /beta URLs 404 inside the Classic frame', async ({ browser }) => {
    const results: Record<string, number> = {};

    // Signed in, Draft Mode off.
    for (const path of ['/admin', '/admin/settings']) {
      const response = await page.goto(path);
      expect(response!.status(), `${path} status`).toBeLessThan(400);
      await expectNoDesign(page);
      await expect(page.locator('[data-preview-banner]')).toHaveCount(0);
      results[path] = response!.status();
    }
    for (const path of ['/admin/x.txt', '/admin/a/b/c']) {
      const response = await page.goto(path);
      expect(response!.status(), `${path} status`).toBe(404);
      await expectClassicFrame(page);
      results[path] = response!.status();
    }

    // Fresh contexts: no session, no cookies.
    const fresh = await newContext(browser, 'anon');
    const freshPage = await fresh.newPage();
    for (const path of ['/admin/login', '/beta']) {
      const response = await freshPage.goto(path);
      expect(response!.status(), `${path} status`).toBeLessThan(400);
      await expectNoDesign(freshPage);
      results[path] = response!.status();
    }
    const missing = await freshPage.goto('/beta/a/b');
    expect(missing!.status(), '/beta/a/b status').toBe(404);
    await expectClassicFrame(freshPage);
    results['/beta/a/b'] = missing!.status();
    await fresh.close();

    record(EVIDENCE_FILE, 'staffScreens', results);
  });
});

// Destroys the shared admin session, so the config runs it in its own project
// (`site-design-signout`) after every other new project.
test.describe('site design sign-out @signout', () => {
  test('sign-out while previewing ends in a full load, clears both cookies, leaves no witness @signout', async ({ browser }) => {
    const admin = await newContext(browser, 'admin');
    const page = await admin.newPage();
    try {
      await startPreview(page, DESIGN);
      await expectBanner(page, 'active', DESIGN);
      const before = await previewCookies(admin);
      expect(before.draft, 'Draft Mode cookie stored after start').toBeTruthy();

      await page.goto('/admin');
      await fullLoadAfter(page, () => page.locator('button:has-text("Sign out")').click());
      await page.waitForURL((u) => new URL(u).pathname === '/admin/login');

      const after = await previewCookies(admin);
      expect(after.draft, `${DRAFT_COOKIE} cleared by sign-out`).toBeUndefined();
      expect(after.claim, `${CLAIM_COOKIE} cleared by sign-out`).toBeUndefined();

      // In-page link to / (the brand link) from the login page. Signed out, `/` is behind the beta gate,
      // whose redirect leaves loopback (to AFLDB_BASE_URL), so the reader holds beta access, as a
      // beta reader would. Only the sign-in is gone; the witness check is unchanged.
      const secret = process.env.AFLDB_E2E_SESSION_SECRET;
      expect(secret, 'AFLDB_E2E_SESSION_SECRET is not set').toBeTruthy();
      await admin.addCookies([{ name: 'afldb_beta', value: signBetaClaim(secret!), url: test.info().project.use.baseURL! }]);
      await mark(page);
      await page.locator('a.brand').first().click();
      await page.waitForURL((u) => new URL(u).pathname !== '/admin/login');
      await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
      const softNav = await markSurvived(page);
      await expect(page.locator('[data-preview-banner]')).toHaveCount(0);
      await expectNoDesign(page);

      record(SIGNOUT_EVIDENCE_FILE, 'signOut', {
        ...(await runMeta(browser, page)),
        landedOn: '/admin/login',
        cookiesCleared: true,
        linkNavigationWasSoft: softNav,
        witnessAbsent: true,
      });
    } finally {
      await admin.close();
    }
  });
});
