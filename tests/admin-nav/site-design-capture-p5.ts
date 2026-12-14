// tests | Playwright P5 capture passes for ISSUE-388 site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type Request as PwRequest, type Response as PwResponse } from '@playwright/test';

import { clientRefCount, nlSection, normaliseNl } from '../site-design-parity/p5-classic';
import type { Consent, P3Deps, Theme } from './site-design-capture-p3';
import { openAllDetails } from './site-design-capture-p3-tables';
import { P4_KEYS, compareP4, readDesignP4, readLayout, type P4Key } from './site-design-capture-p4-tables';
import {
  PLACEHOLDER_MIN_MARGIN, dropEmptyClassicTextGaps, firstDiff, isSearchPath, loadKit, locationPath, measurePlaceholders, navHeightRule, p5PathId,
  pinRuleProblems, placeholderMarginProblems, placeholderMinMargin, readConfiguredPlaceholders, readPinCensus, readRegionHandles, readShell, reduceClassicP5, shellProblems, suggestsOnLoad, type ClassicP5, type GateRead, type KitTarget, type P5Route, type Shell, type ShellRefFile,
} from './site-design-capture-p5-tables';

/**
 * AFLDB-ISSUE-388 P5 passes (plan P5 sections 6, 8 E3 and E5-E9, 10; amendments 15.2-15.8 and 15.11; review 3.4). Registered by `registerP5` from
 * site-design-capture.spec.ts after `registerP4`; the spec hands over the helpers it owns (the P3 set plus `headerSearchInput`). Opt-in: nothing runs,
 * and one skipped placeholder is listed, unless AFLDB_E2E_P5=1. Run against a loopback build with `--no-deps --grep "\[p5:"`; the Classic candidate
 * (AFLDB_E2E_DESIGN=classic) with `--grep "\[p[2345]:classic"` (writes the top-level `p5` key of the Classic file; the P2, P3 and P4 keys are kept).
 *
 * TELEMETRY (binding): in P5 every `/search?q=` load of 2+ characters writes a database row. EVERY browser context here is made by the P5 host kit
 * (`lib-telemetry.cjs` through AFLDB_KIT_DIR): run-tag header, beacon sink (swallowed beacons counted), foreign origins blocked, and every logging
 * navigation and autocomplete request is paced (25 per trailing 60 s per port, 2.5 s apart) and appended to the ledger by the kit's route layer; on
 * AFLDB_E2E_TARGET_CLASS=cluster the kit aborts them and this spec skips every logging instance. The overflow probe runs inside the frame's own page
 * load (no second logging load). The feedback form is never submitted. Header and page forms are submitted only in the declared journey.
 *
 *   AFLDB_E2E_P5=1                   turns the P5 passes on (the kit also exports _P2, _P3 and _P4; their titles are `[p2:` `[p3:` `[p4:`)
 *   AFLDB_E2E_DESIGN                 footy-record | stats-desk | club-archive | classic (required)
 *   AFLDB_E2E_CONSENT                declined (default) | unanswered. unanswered runs ONLY the banner test
 *   AFLDB_E2E_CLASSIC_NR_FILE        classic: gets the `p5` section merged in; design: read for E4-E6
 *   AFLDB_E2E_CAPTURE_ROUTES         `routes.cjs capture p5all|banner <design>` for a design; `all` for Classic (entries carry `logging` and `state`)
 *   AFLDB_E2E_TELEMETRY_DIR, _PASS_ID, _PLANNED_LOADS, _TARGET_CLASS   the kit's pacer directory, pass id, planned logging loads, loopback | cluster
 *   AFLDB_E2E_SHELL_REF              optional JSON `{ "<design>": { "<width>": { header, nav, wordmark } } }`, each box `{x,y,width,height}`: the design's P4
 *                                    frame of `/`. Without it the same-run `/` of the same build is the reference (recorded as such) and the file can be built
 *                                    from `p5-checks.<d>.<w>.json` section `shell` key `reference`
 *
 * Outputs under AFLDB_E2E_EVIDENCE_DIR (<d> design, <w> viewport width):
 *   images/p5/<d>/<name>__<w>x<h>__<light|dark>[__<state>].png (+ region and element shots)
 *   capture-meta.p5.<d>.<w>.json   per frame: status, overflow probe, hydration verdict, request tag summary, logging loads, console errors
 *   p5-checks.<d>.<w>.json         sections frames, states-expected, e3-open, e5-scroll, parity, nl, e9, shell, placeholders, declared, open-list, journey, tray, gate, banner, long-row
 *                                  (long-row, 390 run only: /grid-solver with the catalogue's longest row question at 390, 360 and 834; no frame is saved)
 *                                  M1-B (O-6) adds, in the 390 run only: long-col (the same question as column 3, 360 390 834), and from the 360 step (`visit360`) frames-360, e5-scroll-360,
 *                                  e9-360, states-expected-360, skipped-360, declared-360; from the dark 390 frames e5-scroll-dark; from `o1Rule` (Stats Desk, every width) o1-pin (<= 760) and
 *                                  o1-sticky (>= 761). The 360 and dark files carry `360x780` / `390x844__dark` in their names; no existing key or file name changes.
 *                                  I2-B (13 Dec 2026, R16-388-04 and -06) adds ONE record key, `e9-dark` (the dark 390 pass: readConfiguredPlaceholders + measurePlaceholders on the frame's own
 *                                  already-loaded page, per route, key `<name>`; no frame, no extra load), and these fields inside existing records: `margin` on every `placeholders` entry of
 *                                  `e9`, `e9-360` and `e9-dark`, `minMargin` and `marginProblems` beside `allFit`, and `identityIndexes` in place of `exception` inside every `census` of
 *                                  `o1-pin`, `o1-sticky`, `e5-scroll-360` and `e5-scroll-dark` (and `o1Exception` is no longer written). Frames, frame names, files and logging loads are unchanged
 *                                  against r4: `nl-after-siren-event` is already an instance of `p5-nl.json` (a logging `nl-answer` instance of the 1440 and 390 lists), so it already has its 390 and
 *                                  360 frames, records and ledgered loads in every run; what changes is that its pin census (Season-first) is judged instead of excused.
 *   R16-388-04 / -06 hard expectations (all `expect.soft`, which fails the test like every other check here): at 360 (both themes, `visit360`) and at 390 (light `deepChecks`, dark `e9-dark`)
 *                                  every search-box and header placeholder keeps >= 4 px (`PLACEHOLDER_MIN_MARGIN`) or is transparent (red on `eebdd132`, green once the I2 rungs are served);
 *                                  at <= 760 an NL table with no pinned `td.wide` (and head cell at the same index) FAILS, including the Season-first after-siren table.
 *   F-M7-01 (14 Dec 2026, plan 15.13j-15.13l): `measurePlaceholders` measures every margin and fit against the RENDERED TEXT AREA read through CDP
 *                                  (`textArea`; `contentMargin` kept as a record), not the content box, which passed strings Chromium visibly cut because an
 *                                  empty search field keeps its hidden clear button in layout; an unreadable text area fails closed. Red on Y' `67f42a15`,
 *                                  green once the F-M7-01 rules are served.
 *   p5-telemetry.<d>.<w>.json      the kit's report (logging and autocomplete loads, refused, aborted, blocked, swallowed beacons) after each test
 * Assertions are soft, so a failing frame still produces evidence and the remaining frames run.
 */

export type P5Deps = P3Deps & { headerSearchInput: (page: Page) => Promise<{ input: Locator; opened: string[] }> };
type Probe = ReturnType<P3Deps['watch']>;
type Open = {
  page: Page; probe: Probe; reqs: PwRequest[]; status: number; route: P5Route; events: Array<string | null>; healthFrom: number; loggingBefore: number;
};
type Deep = { classic: ClassicP5 | undefined; ref: Pick<Shell, 'header' | 'nav' | 'wordmark'> | null };
type Vp = { width: number; height: number };
type Shot = { name: string; theme: Theme; state?: string; full?: boolean; docs?: number; vp?: Vp };
type ClassicFile = { p5?: ClassicP5 } & Record<string, unknown>;

const THEMES: readonly Theme[] = ['light', 'dark'];
const DESIGNS = ['footy-record', 'stats-desk', 'club-archive'];
const ALL_WIDTHS = [1440, 834, 390];
/** O-6 (amendments 15.13, 15.13a R15-388-03): 360 px is the minimum supported mobile viewport; the 360 step runs inside the 390 project at this size and names every file with the literal below. */
const VIEWPORT_360: Vp = { width: 360, height: 780 };
const LABEL_360 = '360x780';
/** R15-388-03 (5): a route with more wide regions than this FAILS the 360 / dark-390 region pass; nothing is truncated. */
const MAX_WIDE_REGIONS = 12;
const CRITERION: Record<P4Key, string> = {
  h1: 'E5', notRecorded: 'E6', zero: 'E6', cells: 'E6', order: 'E6', brownlow: 'E5', texts: 'E4/E5', marked: 'E5', links: 'E6',
  segments: 'E6', notices: 'E3', anchors: 'E3', dash: 'E6',
};
/** The instances the declared states use when the route list does not name them (plan 6; routes.cjs names). */
const P5_NAMED: Record<string, string> = {
  'search-none': '/search', 'compare-pick': '/players/compare', 'compare-same': '/players/compare?a=6244&b=6244',
  'compare-pre1965': '/players/compare?a=6244&b=3786', 'compare-modern': '/players/compare?a=2604&b=10244',
  'match-4866-pre1965': '/matches/4866', 'match-2762-bv-null-stats': '/matches/2762', 'match-16726-bv-full': '/matches/16726',
  'venue-victoria-park-p8-all-null-crowd': '/venues/victoria-park/matches?page=8', 'players-filter-error': '/players?games_min=300&games_max=100',
  'ms-error': '/match-search?search=1&margin_min=50&margin_max=10', 'ms-notice': '/match-search?search=1&season_min=1800&season_max=1950&margin_max=5',
  'ms-no-result': '/match-search?search=1&margin_min=300&low_score_min=200', 'players-none-name': '/players?name=zzzzqx', 'grid-default': '/grid-solver',
};
const BANNER_ROUTE: P5Route = { name: 'search-none', path: '/search', audience: 'public', expect: 200, state: { kind: 'none' } };
const isAutocomplete = (r: PwResponse): boolean => new URL(r.url()).pathname === '/api/search/autocomplete';
const message = (e: unknown): string => (e instanceof Error ? e.message : String(e)).split('\n')[0].slice(0, 200);

/**
 * ISSUE-388 P5 visual review regression coverage (plan PLAN-issue388-site-designs-REVIEW-p5-visual.md section 9; findings C-012, V-FR-07 (b)). A wide scroll
 * region that pins its first column must leave a window to read the rest in, and on the grid board the last-column squares must lie wholly in that window.
 */
const MIN_PIN_WINDOW = 120;
type PinGeometry = {
  pinned: number; pinRight: number | null; regionLeft: number; regionRight: number; window: number | null;
  squares: Array<{ l: number; r: number }>; scrollLeft: number; max: number;
};

/**
 * Runs in the page, on a scroll region already scrolled to the end. A pinned cell is sticky with a non-auto `left` (a sticky-top-only header pins nothing
 * sideways). The region clips at its padding box, so its right edge is `rect.left + clientLeft + clientWidth` (the left border is part of the offset).
 * Self-contained: Playwright serialises it.
 */
const readPinGeometry = (el: Element): PinGeometry => {
  const cells = Array.from(el.querySelectorAll('th,td'));
  const pinned = cells.filter((c) => {
    const cs = getComputedStyle(c);
    return cs.position === 'sticky' && cs.left !== 'auto';
  });
  const box = el.getBoundingClientRect();
  const regionLeft = box.left + el.clientLeft;
  const regionRight = regionLeft + el.clientWidth;
  const pinRight = pinned.length > 0 ? Math.max(...pinned.map((c) => c.getBoundingClientRect().right)) : null;
  const squares = Array.from(el.querySelectorAll('tbody tr'))
    .map((tr) => (tr as HTMLTableRowElement).cells[(tr as HTMLTableRowElement).cells.length - 1])
    .filter((c): c is HTMLTableCellElement => c !== undefined && !pinned.includes(c))
    .map((c) => {
      const r = c.getBoundingClientRect();
      return { l: r.left, r: r.right };
    });
  return {
    pinned: pinned.length, pinRight, regionLeft, regionRight, window: pinRight === null ? null : regionRight - pinRight, squares,
    scrollLeft: el.scrollLeft, max: el.scrollWidth - el.clientWidth,
  };
};

/** The problems of one scrolled-to-the-end region (an empty list passes). `board` adds the last-column squares rule. */
const pinProblems = (g: PinGeometry, board: boolean): string[] => {
  const problems: string[] = [];
  if (g.pinned > 0 && g.window !== null && g.window < MIN_PIN_WINDOW) problems.push(`the window beside the pinned column is ${g.window.toFixed(1)} px, under ${MIN_PIN_WINDOW}`);
  if (board) {
    const lo = g.pinRight ?? g.regionLeft;
    const out = g.squares.filter((s) => s.l < lo - 0.5 || s.r > g.regionRight + 0.5);
    if (g.squares.length === 0) problems.push('no last-column square was found');
    else if (out.length > 0) problems.push(`${out.length} of ${g.squares.length} last-column squares are not wholly inside ${lo.toFixed(1)} to ${g.regionRight.toFixed(1)}`);
  }
  return problems;
};

/** `GRID_LONG_ROW` of the host kit's routes.cjs (AFLDB_KIT_DIR, as `loadKit`): the catalogue's longest row question as row 1. It is not a route instance. */
function gridLongRowToken(): string {
  return gridKitToken('GRID_LONG_ROW');
}

/** `GRID_LONG_COL` of the same routes.cjs (M1-B, R15-388-02): the same catalogue question as column 3. Not a route instance, not a /search URL. */
function gridKitToken(name: 'GRID_LONG_ROW' | 'GRID_LONG_COL'): string {
  const dir = process.env.AFLDB_KIT_DIR;
  if (!dir) throw new Error(`AFLDB_KIT_DIR is not set: the long-row check reads ${name} from the host kit routes.cjs (run.sh exports it)`);
  const token = (createRequire(join(dir, 'kit-loader.cjs'))('./routes.cjs') as Record<string, unknown>)[name];
  if (typeof token !== 'string' || token === '') throw new Error(`routes.cjs in the kit does not export ${name} (V4 / M1-B kit tool)`);
  return token;
}

function readDesignName(): string {
  const raw = process.env.AFLDB_E2E_DESIGN;
  if (raw === 'classic') return 'classic';
  if (!raw || !DESIGNS.includes(raw)) throw new Error(`AFLDB_E2E_DESIGN is required with AFLDB_E2E_P5=1 (${DESIGNS.join(', ')} or classic), got "${raw ?? ''}"`);
  return raw;
}

function readConsentMode(): Consent {
  const raw = process.env.AFLDB_E2E_CONSENT ?? 'declined';
  if (raw !== 'declined' && raw !== 'unanswered') throw new Error(`AFLDB_E2E_CONSENT must be declined or unanswered (got "${raw}")`);
  return raw;
}

function createRun(d: P5Deps, design: string, consent: Consent) {
  const cls = process.env.AFLDB_E2E_TARGET_CLASS === 'cluster' ? 'cluster' : 'loopback';
  const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const baseURL = (): string => test.info().project.use.baseURL ?? '';
  const width = (): number => d.viewport().width;
  const kit = loadKit;
  const events = new WeakMap<BrowserContext, Array<string | null>>();
  let tgt: KitTarget | undefined;
  let baseline = { blocked: 0, refused: 0, aborts: 0 };

  /** The kit's telemetry target for this worker (every context comes from it). */
  function target(): KitTarget {
    if (!tgt) {
      const dir = process.env.AFLDB_E2E_TELEMETRY_DIR;
      expect(dir, 'AFLDB_E2E_TELEMETRY_DIR must be set: every P5 browser context is paced and ledgered by the kit').toBeTruthy();
      expect(process.env.AFLDB_E2E_RUN_TAG, 'AFLDB_E2E_RUN_TAG must equal the kit run tag').toBe(kit().RUN_TAG);
      tgt = kit().makeTarget({
        cls, base: baseURL(), build: design, tool: 'capture-p5', telemetryDir: dir,
        passId: process.env.AFLDB_E2E_PASS_ID ?? null, planned: Number(process.env.AFLDB_E2E_PLANNED_LOADS ?? 0) || 0,
      });
    }
    return tgt;
  }

  function record(section: string, key: string, value: unknown): void {
    d.mergeJson(`p5-checks.${design}.${width()}.json`, (json) => {
      const sec = (json[section] ?? {}) as Record<string, unknown>;
      sec[key] = value;
      json[section] = sec;
    });
  }

  // --- contexts, pages --------------------------------------------------------------------------------------------------------

  async function newContext(browser: Browser, theme: Theme | null, o: { mode?: Consent; beta?: boolean; compare?: number[]; viewport?: Vp } = {}): Promise<BrowserContext> {
    const use = test.info().project.use;
    const base = baseURL();
    expect(base, 'baseURL is not configured').toBeTruthy();
    const ctx = await target().newContext(browser, {
      baseURL: base, viewport: o.viewport ?? use.viewport ?? undefined, userAgent: use.userAgent, deviceScaleFactor: 1, proxy: use.proxy,
      storageState: { cookies: [], origins: [] },
    });
    const cookies: Array<{ name: string; value: string; url: string }> = [];
    if ((o.mode ?? consent) === 'declined') cookies.push({ name: 'afldb_consent', value: 'declined', url: base });
    if (o.beta !== false) {
      const secret = process.env.AFLDB_E2E_SESSION_SECRET;
      expect(secret, 'AFLDB_E2E_SESSION_SECRET is not set (needed for the beta cookie)').toBeTruthy();
      cookies.push({ name: 'afldb_beta', value: kit().betaCookie({ AFLDB_SESSION_SECRET: secret ?? '', AFLDB_BETA_EPOCH: process.env.AFLDB_E2E_BETA_EPOCH ?? '1' }), url: base });
    }
    if (cookies.length) await ctx.addCookies(cookies);
    // Registered after the kit's routes, so it runs first and hands on (`fallback`): the kit then answers the beacon 204 and counts it.
    const seen: Array<string | null> = [];
    events.set(ctx, seen);
    await ctx.route('**/api/health-event', async (route) => {
      let type: string | null = null;
      try {
        const body = JSON.parse(route.request().postData() ?? '{}') as { eventType?: unknown };
        type = typeof body.eventType === 'string' ? body.eventType : null;
      } catch {
        type = null;
      }
      seen.push(type);
      await route.fallback();
    });
    if (theme !== null) await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* storage unavailable */ } }, theme);
    if (o.compare) await ctx.addInitScript((ids) => { try { localStorage.setItem('afldb-compare', JSON.stringify(ids)); } catch { /* storage unavailable */ } }, o.compare);
    return ctx;
  }

  async function withCtx<T>(browser: Browser, theme: Theme | null, fn: (ctx: BrowserContext) => Promise<T>, o: { mode?: Consent; beta?: boolean; compare?: number[]; viewport?: Vp } = {}): Promise<T> {
    const ctx = await newContext(browser, theme, o);
    try {
      return await fn(ctx);
    } finally {
      await ctx.close();
    }
  }

  const p5Routes = (): P5Route[] => (d.readRoutes() as P5Route[]).filter((r) => r.audience === 'public' && p5PathId(r.path) !== null);
  const widthOk = (r: P5Route): boolean => (r.widths ?? ALL_WIDTHS).includes(width());
  const routeNamed = (name: string): P5Route => p5Routes().find((r) => r.name === name) ?? { name, path: P5_NAMED[name], audience: 'public', expect: 200 };
  const parityOk = (): boolean => width() === 1440 || (width() === 390 && design !== 'stats-desk');
  const pageForm = (page: Page): Locator => page.locator(design === 'classic' ? 'main#main form.search-form' : 'main#main [data-ds-page="search"] form.search-form');
  const comboOf = (page: Page, pageId: string): Locator => page.locator(design === 'classic' ? 'main#main input[role="combobox"]' : `main#main [data-ds-page="${pageId}"] input[role="combobox"]`).first();

  async function begin(ctx: BrowserContext, route: P5Route): Promise<Open> {
    const page = await ctx.newPage();
    const reqs: PwRequest[] = [];
    page.on('request', (r) => reqs.push(r));
    const seen = events.get(ctx) ?? [];
    return { page, probe: d.watch(page), reqs, status: 0, route, events: seen, healthFrom: seen.length, loggingBefore: target().report().logging };
  }

  /** Load a route (a logging load is paced by the kit's route layer), then wait for the autocomplete response a /search?q= page makes on mount. */
  async function open(ctx: BrowserContext, route: P5Route, mode: Consent = consent): Promise<Open> {
    const o = await begin(ctx, route);
    try {
      const wantsSuggest = suggestsOnLoad(route.path);
      const suggestSeen = wantsSuggest ? o.page.waitForResponse(isAutocomplete, { timeout: 20_000 }).then(() => true, () => false) : Promise.resolve(true);
      const response = await o.page.goto(route.path, { waitUntil: 'load' });
      o.status = response?.status() ?? 0;
      expect.soft(o.status, `${route.path} status`).toBe(route.expect);
      await d.settle(o.page);
      await d.waitForConsentBanner(o.page, mode);
      if (wantsSuggest) expect.soft(await suggestSeen, `${route.path}: the autocomplete response arrived`).toBe(true);
      return o;
    } catch (e) {
      await o.page.close().catch(() => undefined);
      throw e;
    }
  }

  /** R11-388-03: the instance is in its expected /search state (no "Too many searches", no error shell) before anything is captured or compared. */
  async function expectState(o: Open, section = 'states-expected'): Promise<void> {
    if (!kit().needsState(o.route)) return;
    const r = await kit().assertDom(o.page, o.route.state, { status: o.status, strict: design === 'classic' });
    expect.soft(r.ok, `${o.route.path} [p5:${design}] expected state ${r.kind}: ${r.problems.join('; ')}`).toBe(true);
    record(section, o.route.name, r);
  }

  /** Dismiss an open suggestions list with Escape (after its response arrived) and assert no list is visible (P2-F7). */
  async function dismissSuggestions(o: Open): Promise<boolean> {
    const lists = o.page.locator('ul[role="listbox"]:visible');
    const wasOpen = (await lists.count()) > 0;
    if (wasOpen) {
      const input = pageForm(o.page).locator('input[role="combobox"]').first();
      if ((await input.count()) > 0) {
        await input.focus();
        await input.press('Escape');
      }
    }
    await expect.soft(lists, `${o.route.path} [p5:${design}]: no suggestions list is open`).toHaveCount(0);
    return wasOpen;
  }

  async function frameChecks(page: Page, route: P5Route): Promise<void> {
    const label = `${route.path} [p5:${design}]`;
    const pageId = p5PathId(route.path);
    const ok = route.expect === 200;
    await expect.soft(page.locator('[data-preview-banner]'), `${label} banner`).toHaveCount(0);
    await expect.soft(page.locator(`[data-site-design="${design}"]`), `${label} wrapper`).toHaveCount(1);
    await expect.soft(page.locator('[data-site-design]'), `${label} any wrapper`).toHaveCount(1);
    await expect.soft(page.locator('.site-design'), `${label} .site-design`).toHaveCount(1);
    if (ok && pageId) {
      await expect.soft(page.locator('[data-ds-page]'), `${label} page-body witnesses`).toHaveCount(1);
      await expect.soft(page.locator(`[data-ds-page="${pageId}"]`), `${label} page-body witness ${pageId}`).toHaveCount(1);
      await expect.soft(page.locator('h1'), `${label} h1 count (the qualifying-matches empty state has none)`).toHaveCount(route.state?.kind === 'qm-empty' ? 0 : 1);
    } else if (pageId) {
      await expect.soft(page.locator(`[data-ds-page="${pageId}"]`), `${label} status ${route.expect} inside the design frame: no ${pageId} body witness (E5 (c))`).toHaveCount(0);
    }
    // P5-I-12 / S4a-1: the page form is selected only inside the page body; every header search form lies outside main#main.
    await expect.soft(page.locator('main#main [data-ds-search]'), `${label} no [data-ds-search] form inside main#main`).toHaveCount(0);
    if (ok && pageId === 'search') await expect.soft(pageForm(page), `${label} the page form is main#main [data-ds-page="search"] form.search-form`).toHaveCount(1);
    if (design === 'club-archive') {
      const trails = await page.evaluate(() => {
        const found = new Set<Element>();
        document.querySelectorAll('[data-ds-trail], nav[aria-label="Breadcrumb"], nav.breadcrumbs').forEach((el) => found.add(el));
        return Array.from(found).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden').map((el) => el.getAttribute('aria-label') ?? el.className);
      });
      const msg = `${label}: ${ok ? 'exactly one' : 'at most one'} visible trail (R7-388-11): ${JSON.stringify(trails)}`;
      if (ok) expect.soft(trails.length, msg).toBe(1);
      else expect.soft(trails.length <= 1, msg).toBe(true);
    }
  }

  async function summarise(reqs: PwRequest[]) {
    const runTag = process.env.AFLDB_E2E_RUN_TAG;
    const origin = new URL(baseURL()).origin;
    const missingTag: string[] = [];
    let total = 0;
    let searchDocuments = 0;
    for (const r of reqs) {
      const u = new URL(r.url());
      if (u.origin !== origin) continue;
      total += 1;
      let headers: Record<string, string>;
      try {
        headers = await r.allHeaders();
      } catch {
        headers = r.headers();
      }
      if (headers['x-afldb-run-tag'] !== runTag) missingTag.push(u.pathname);
      if (u.pathname === '/search' && r.isNavigationRequest()) searchDocuments += 1;
    }
    return { runTag: runTag ?? null, total, missingTag, searchDocuments };
  }

  /** Screenshot, E3 hygiene numbers (the kit's overflow probe runs here, in the same load), request tags and meta for the page as it stands. */
  async function snap(o: Open, shot: Shot, extra: Record<string, unknown> = {}): Promise<void> {
    // M1-B: `shot.vp` names a size other than the project's (the 360 step, inside the 390 project): the file name carries it, the meta stays in the project's own meta file and its `viewport` is not overwritten
    const vp = shot.vp ?? d.viewport();
    const key = `${shot.name}__${vp.width}x${vp.height}__${shot.theme}${shot.state ? `__${shot.state}` : ''}`;
    const image = join('images', 'p5', design, `${key}.png`);
    mkdirSync(join(d.evidenceDir(), dirname(image)), { recursive: true });
    const { page } = o;
    expect.soft(await page.evaluate(d.countStray), `${key}: elements with a ds- class outside .site-design`).toBe(0);
    const m = await page.evaluate(kit().probeInPage);
    const sideways = kit().overflows(m);
    expect.soft(sideways, `${key}: page-level horizontal scroll ${JSON.stringify({ scrollWidth: m.scrollWidth, innerWidth: m.innerWidth, offender: m.top[0] ?? m.contentTop[0] ?? null })}`).toBe(false);
    const events = o.events.slice(o.healthFrom);
    const verdict = { consoleMatches: o.probe.hydration, healthEvents: events, failed: o.probe.hydration.length > 0 || events.includes('RECOVERABLE_HYDRATION_ERROR') };
    const pageErrors = o.probe.errors.filter((e) => e.startsWith('pageerror:'));
    expect.soft(verdict.failed, `${key}: hydration ${JSON.stringify(verdict)}`).toBe(false);
    expect.soft(pageErrors, `${key}: page errors`).toEqual([]);
    const requests = await summarise(o.reqs);
    expect.soft(requests.missingTag, `${key}: every request carries x-afldb-run-tag`).toEqual([]);
    expect.soft(requests.searchDocuments, `${key}: /search document requests`).toBe(shot.docs ?? (isSearchPath(o.route.path) ? 1 : 0));
    await page.screenshot({ path: join(d.evidenceDir(), image), fullPage: shot.full !== false, animations: 'disabled', caret: 'hide' });
    d.mergeJson(`capture-meta.p5.${design}.${shot.vp ? width() : vp.width}.json`, (json) => {
      if (!shot.vp) json.viewport = vp;
      json.design = design;
      json.consent = consent;
      json.targetClass = cls;
      json.idleTimeouts = d.idleTimeouts();
      const captures = (json.captures ?? {}) as Record<string, unknown>;
      captures[`${key}.png`] = {
        status: o.status, at: new Date().toISOString(), overflow: { scrollWidth: m.scrollWidth, innerWidth: m.innerWidth, escapeCount: m.escapeCount, contentOverflowCount: m.contentOverflowCount, ...(sideways ? { top: m.top, contentTop: m.contentTop } : {}) },
        hydration: verdict, pageErrors, requests, consoleErrors: o.probe.errors, ...extra,
      };
      json.captures = captures;
    });
  }

  async function elementShot(locator: Locator, name: string, state: string): Promise<string | null> {
    try {
      if ((await locator.count()) === 0) return null;
      await locator.scrollIntoViewIfNeeded({ timeout: 5_000 });
      const file = join('images', 'p5', design, `${name}__${width()}x${d.viewport().height}__light__${state}.png`);
      mkdirSync(join(d.evidenceDir(), dirname(file)), { recursive: true });
      await locator.screenshot({ path: join(d.evidenceDir(), file), animations: 'disabled', caret: 'hide', timeout: 10_000 });
      return file;
    } catch {
      return null;
    }
  }

  /** The frame: structural checks, screenshot, then every disclosure opened and overflow read again; a logging flag that disagrees with the ledger is a defect. */
  async function frame(o: Open, route: P5Route, theme: Theme, state?: string, extra: Record<string, unknown> = {}, as: { vp?: Vp; section?: string } = {}): Promise<void> {
    await frameChecks(o.page, route);
    await snap(o, { name: route.name, theme, state, vp: as.vp }, { path: route.path, ...extra });
    const opened = await openAllDetails(o.page);
    const overflow = await o.page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    expect.soft(overflow.scrollWidth <= overflow.innerWidth, `${route.name}-${theme}: page-level horizontal scroll with every disclosure open (${JSON.stringify(overflow)})`).toBe(true);
    const delta = target().report().logging - o.loggingBefore;
    expect.soft(route.logging ? delta >= 1 : delta === 0, `${route.path}: ${delta} logging load(s) in this frame; the route is declared ${route.logging ? 'logging' : 'non-logging'}`).toBe(true);
    record(as.section ?? 'frames', `${route.name}-${theme}${state ? `-${state}` : ''}`, { path: route.path, status: o.status, loggingLoads: delta, disclosuresOpened: opened });
  }

  // --- Classic file -------------------------------------------------------------------------------------------------------------------

  function readClassicFile(): ClassicFile {
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE;
    expect(file, 'AFLDB_E2E_CLASSIC_NR_FILE is not set').toBeTruthy();
    return existsSync(file!) ? (JSON.parse(readFileSync(file!, 'utf8')) as ClassicFile) : {};
  }

  /** E5 gate: status and Location of /grid-solver with no cookie and with the beta cookie (no redirect followed, no page load, run tag sent). */
  async function gateRead(browser: Browser): Promise<GateRead> {
    const read = async (beta: boolean) => withCtx(browser, 'light', async (ctx) => {
      const res = await ctx.request.get(new URL('/grid-solver', baseURL()).toString(), { maxRedirects: 0, headers: { [kit().RUN_TAG_HEADER]: kit().RUN_TAG } });
      return { status: res.status(), location: locationPath(res.headers().location ?? null) };
    }, { beta });
    return { anon: await read(false), beta: await read(true), navEntry: -1 };
  }

  // --- E3 / E5-E9 frames ----------------------------------------------------------------------------------------------------------------

  /** Reference shell boxes: the file's P4 frame of `/` when AFLDB_E2E_SHELL_REF names one, else this build's own `/` (recorded as the source). */
  async function shellReference(ctx: BrowserContext): Promise<Pick<Shell, 'header' | 'nav' | 'wordmark'>> {
    const page = await ctx.newPage();
    try {
      const res = await page.goto('/', { waitUntil: 'load' });
      expect.soft(res?.status(), '/ status (shell reference)').toBe(200);
      await d.settle(page);
      const own = await readShell(page);
      const refFile = process.env.AFLDB_E2E_SHELL_REF;
      const file = refFile && existsSync(refFile) ? (JSON.parse(readFileSync(refFile, 'utf8')) as ShellRefFile)[design]?.[String(width())] : undefined;
      expect.soft(own.overlaps, `/ [p5:${design}] shell: no overlap`).toEqual([]);
      if (file) expect.soft(shellProblems(file, own, d.viewport().height), `/ [p5:${design}] shell equals the P4 reference file at ${width()} (${navHeightRule(file, d.viewport().height).rule})`).toEqual([]);
      else test.info().annotations.push({ type: 'shell-reference', description: `no P4 reference box for ${design} at ${width()} (AFLDB_E2E_SHELL_REF): the same-run / is the reference` });
      record('shell', 'reference', { source: file ? 'AFLDB_E2E_SHELL_REF' : 'same-run /', own, file: file ?? null });
      return file ?? own;
    } finally {
      await page.close();
    }
  }

  /** The light-theme extras on the frame's own page load: E9 layout and placeholders, shell geometry, E5/E6 parity, the NL subtree, wide tables at 390. */
  async function deepChecks(o: Open, route: P5Route, theme: Theme, deep: Deep, html: string | null, shell: Shell): Promise<void> {
    const { page } = o;
    const key = route.name;
    const pageId = p5PathId(route.path);
    const ok = route.expect === 200;
    const layout = await readLayout(page);
    layout.regions.forEach((r, i) => {
      if (width() !== 1440) {
        expect.soft(r.focusable, `${key}: scroll region ${i} (${r.table}) is focusable`).toBe(true);
        expect.soft(r.named, `${key}: scroll region ${i} (${r.table}) has an accessible name`).toBe(true);
        expect.soft(r.position, `${key}: scroll region ${i} (${r.table}) is position: relative (P2-F6)`).toBe('relative');
      }
      if (width() === 1440 && design === 'footy-record') expect.soft(r.scrollWidth <= r.clientWidth, `${key}: FR table region ${i} (${r.table}) fits at 1440 (${r.scrollWidth} > ${r.clientWidth}) (P2-F11)`).toBe(true);
      expect.soft(r.strayText, `${key}: scroll region ${i} (${r.table}) holds nothing but its table (notes go in a figcaption outside it, P2-F10)`).toEqual([]);
    });
    if (width() !== 1440) expect.soft(layout.unwrapped, `${key}: a boxed data-ds-table table outside a [data-ds-scroll] region (I-6)`).toEqual([]);
    expect.soft(layout.figcaptionsInRegion, `${key}: no figcaption inside a scroll region (P2-F10)`).toBe(0);
    const cfg = pageId === 'search' && ok ? await readConfiguredPlaceholders(page) : { source: 'n/a', list: [] as string[] };
    if (pageId === 'search' && ok) expect.soft(cfg.list.length, `${key}: the configured search placeholders could be read (${cfg.source})`).toBeGreaterThan(0);
    const fits = await measurePlaceholders(page, cfg.list);
    for (const f of fits) expect.soft(f.fits, `${key}: ${f.where} placeholder${f.shown ? '' : ' (configured, not shown)'} "${f.text}" ${f.textWidth.toFixed(1)}px in a ${f.textArea.toFixed(1)}px text area (content box ${f.contentWidth.toFixed(1)}px; F-M7-01) (P2-F8)`).toBe(true);
    // R16-388-04 (hard): at 390 every search-box and header string keeps PLACEHOLDER_MIN_MARGIN px (or is transparent); 834 and 1440 are wide enough that only the plain fit is read
    const marginProblems = width() <= 390 ? placeholderMarginProblems(fits) : [];
    if (width() <= 390) expect.soft(marginProblems, `${key}: every search-box and header placeholder keeps a margin of ${PLACEHOLDER_MIN_MARGIN}px or more (R16-388-04, ${width()} light)`).toEqual([]);
    record('e9', key, { ...layout, placeholderSource: cfg.source, configuredPlaceholders: cfg.list, placeholders: fits, minMargin: placeholderMinMargin(fits), marginProblems });
    // shell geometry (R10-388-01): the frame's header, nav and wordmark equal the design's frame of `/`, and nothing overlaps
    expect.soft(shell.overlaps, `${key}: shell boxes do not overlap`).toEqual([]);
    if (deep.ref) expect.soft(shellProblems(deep.ref, shell, d.viewport().height), `${key}: shell boxes equal the design's frame of / at ${width()} (R10-388-01; ${navHeightRule(deep.ref, d.viewport().height).rule})`).toEqual([]);
    record('shell', `${key}-${theme}`, shell);

    if (ok && parityOk() && pageId) {
      const reference = deep.classic?.routes[route.path];
      expect.soft(reference, `${route.path}: the Classic read exists (run [p5:classic] first)`).toBeTruthy();
      if (reference) {
        const cmp = compareP4(reference, await readDesignP4(page));
        // F-S4a-05: a Classic cell with empty text is equal to an absent, empty or hidden design cell (visible design text still fails)
        cmp.problems.texts = dropEmptyClassicTextGaps(reference, cmp.problems.texts);
        for (const k of P4_KEYS) expect.soft(cmp.problems[k], `${route.path} ${CRITERION[k]} ${k}: the design equals Classic`).toEqual([]);
        record('parity', route.path, { ...cmp.detail, problems: cmp.problems });
      }
      if (html !== null) nlCheck(html, route, deep.classic);
    }
    await o1Rule(o, route, theme);
    if (width() === 390) await scrollRegions(o, route);
  }

  /**
   * O-1 (amendments 15.13, R15-388-03 (1)), Stats Desk only, keyed on the page's real viewport width: at 760 or less every wide region (`[data-ds-scroll]` and `.ds-p5-nl .table-wrap`) has a
   * pinned head corner and a pinned first cell in every body row (pinned count = body rows + 1); at 761 or more NO region holds a sticky-left cell. Reads only (no scroll, no frame); the
   * records are new keys `o1-pin` (<= 760) and `o1-sticky` (>= 761), so the existing 390 and 1440 records are not touched.
   */
  async function o1Rule(o: Open, route: P5Route, theme: Theme): Promise<void> {
    if (design !== 'stats-desk' || route.expect !== 200) return;
    const vw = o.page.viewportSize()?.width ?? 0;
    const handles = await readRegionHandles(o.page, true);
    const rows: Array<Record<string, unknown>> = [];
    for (const [i, h] of handles.entries()) {
      const wide = await h.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
      if (vw <= 760 && !wide) continue;
      const census = await h.evaluate(readPinCensus);
      const problems = pinRuleProblems(census, vw);
      expect.soft(problems, `${route.name} ${theme} at ${vw}: ${census.kind} region ${i} (${census.table || 'no table hook'}) follows the Stats Desk O-1 pin rule`).toEqual([]);
      rows.push({ region: i, wide, ...census, problems });
    }
    record(vw <= 760 ? 'o1-pin' : 'o1-sticky', `${route.name}-${theme}-${vw}`, { viewportWidth: vw, regions: handles.length, checked: rows.length, rows });
  }

  /** E4 / 15.8: the NL answer section of a design equals Classic's after the clientRef and useId renumbering rules; no NL answer, no clientRef input. */
  function nlCheck(html: string, route: P5Route, classic: ClassicP5 | undefined): void {
    const kind = route.state?.kind;
    const count = clientRefCount(html);
    if (kind !== 'nl-answer' && kind !== 'unanswerable') {
      expect.soft(count, `${route.path}: no clientRef input on a page with no NL answer`).toBe(0);
      return;
    }
    expect.soft(count, `${route.path}: exactly one clientRef input`).toBe(1);
    const section = nlSection(html);
    const got = section ? normaliseNl(section) : null;
    const want = classic?.nl[route.path];
    expect.soft(want !== undefined, `${route.path}: the Classic NL section was read`).toBe(true);
    if (got === null || want === undefined) return;
    expect.soft(got === want, `${route.path}: the NL answer section equals Classic's (${got === want ? 'equal' : firstDiff(got, want)})`).toBe(true);
    record('nl', route.path, { kind, equal: got === want, length: got.length, firstDiff: got === want ? null : firstDiff(got, want) });
  }

  /** E5 at 390: each wide table's `[data-ds-scroll]` region scrolled to its far edge, a region shot each, one frame per route. */
  async function scrollRegions(o: Open, route: P5Route): Promise<void> {
    if (route.expect !== 200) return;
    const regions = o.page.locator('[data-ds-scroll]');
    const total = await regions.count();
    const wide: number[] = [];
    for (let i = 0; i < total; i += 1) if (await regions.nth(i).evaluate((el) => el.scrollWidth > el.clientWidth + 1)) wide.push(i);
    const moved: Array<Record<string, unknown>> = [];
    for (const [n, i] of wide.slice(0, 12).entries()) {
      const region = regions.nth(i);
      const table = (await region.evaluate((el) => el.closest('[data-ds-table]')?.getAttribute('data-ds-table') ?? el.querySelector('[data-ds-table]')?.getAttribute('data-ds-table') ?? '')) || `region-${i}`;
      await region.scrollIntoViewIfNeeded();
      const result = await region.evaluate((el) => {
        const before = el.scrollLeft;
        el.scrollLeft = el.scrollWidth - el.clientWidth;
        return { before, after: el.scrollLeft, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
      });
      await o.page.waitForTimeout(200);
      expect.soft(result.after, `${route.name}: ${table} scrolls sideways inside its region (scrollLeft ${result.before} to ${result.after})`).toBeGreaterThan(result.before);
      // C-012 / V-FR-07 (b) (visual review FIX-1, FIX-2): at the end of its scroll a pinned region keeps a window of 120 px or more, and on the board every last-column square lies wholly in it
      const pin = await region.evaluate(readPinGeometry);
      const pinFound = pinProblems(pin, table === 'board');
      expect.soft(pinFound, `${route.name}: ${table} at maximum scroll keeps a readable window${table === 'board' ? ' and every last-column square inside it' : ''}`).toEqual([]);
      const file = join('images', 'p5', design, `${route.name}__${width()}x${d.viewport().height}__light__scrolled-${slug(table)}-${n}.png`);
      mkdirSync(join(d.evidenceDir(), dirname(file)), { recursive: true });
      await region.screenshot({ path: join(d.evidenceDir(), file), animations: 'disabled', caret: 'hide' });
      moved.push({ table, ...result, pin: { ...pin, squares: pin.squares.length, squaresOutside: pin.pinRight === null ? null : pin.squares.filter((s) => s.l < (pin.pinRight ?? 0) - 0.5 || s.r > pin.regionRight + 0.5).length }, pinProblems: pinFound });
    }
    record('e5-scroll', route.name, { regions: total, wide: wide.length, moved });
    if (wide.length > 0) await snap(o, { name: route.name, theme: 'light', state: 'tables-scrolled' }, { path: route.path, scrolledRegions: moved.length });
  }

  /**
   * The region pass of the 360 step and of the dark 390 frames (M1-B; R15-388-01, -03): every wide region (`[data-ds-scroll]`, plus `.ds-p5-nl .table-wrap` on Stats Desk) scrolled to its far edge, the
   * C-012 pin geometry read (`readPinGeometry`/`pinProblems`), a region shot named with the pass's own size label and theme, and on Stats Desk the O-1 pin census asserted against the page's real viewport
   * width. More than MAX_WIDE_REGIONS wide regions FAILS (nothing is truncated). Returns the record; the caller stores it under its own key. A frame `tables-scrolled` follows when any region scrolled.
   */
  async function regionPass(o: Open, route: P5Route, theme: Theme, as: { size: Vp; label: string; frameVp?: Vp }): Promise<Record<string, unknown> | null> {
    if (route.expect !== 200) return null;
    const { page } = o;
    const vw = page.viewportSize()?.width ?? 0;
    expect.soft(vw, `${route.name} ${theme}: the viewport is ${as.size.width} wide before the region pass`).toBe(as.size.width);
    const handles = await readRegionHandles(page, design === 'stats-desk');
    const wide: number[] = [];
    for (const [i, h] of handles.entries()) if (await h.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) wide.push(i);
    expect.soft(wide.length <= MAX_WIDE_REGIONS, `${route.name} ${theme} ${as.label}: ${wide.length} wide regions, more than ${MAX_WIDE_REGIONS} (the pass does not truncate, so it fails)`).toBe(true);
    const moved: Array<Record<string, unknown>> = [];
    for (const [n, i] of wide.entries()) {
      const h = handles[i];
      await h.scrollIntoViewIfNeeded();
      const census = await h.evaluate(readPinCensus);
      const table = census.table || `region-${i}`;
      const result = await h.evaluate((el) => {
        const before = el.scrollLeft;
        el.scrollLeft = el.scrollWidth - el.clientWidth;
        return { before, after: el.scrollLeft, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
      });
      await page.waitForTimeout(200);
      expect.soft(result.after, `${route.name} ${theme} ${as.label}: ${table} scrolls sideways inside its region (scrollLeft ${result.before} to ${result.after})`).toBeGreaterThan(result.before);
      const pin = await h.evaluate(readPinGeometry);
      const pinFound = pinProblems(pin, table === 'board');
      expect.soft(pinFound, `${route.name} ${theme} ${as.label}: ${table} at maximum scroll keeps a readable window${table === 'board' ? ' and every last-column square inside it' : ''}`).toEqual([]);
      const o1 = design === 'stats-desk' ? pinRuleProblems(census, vw) : [];
      if (design === 'stats-desk') expect.soft(o1, `${route.name} ${theme} at ${vw}: ${census.kind} region ${i} (${table}) follows the Stats Desk O-1 pin rule`).toEqual([]);
      const file = join('images', 'p5', design, `${route.name}__${as.label}__${theme}__scrolled-${slug(table)}-${n}.png`);
      mkdirSync(join(d.evidenceDir(), dirname(file)), { recursive: true });
      await h.screenshot({ path: join(d.evidenceDir(), file), animations: 'disabled', caret: 'hide' });
      moved.push({
        table, kind: census.kind, ...result, census, o1Problems: o1,
        pin: { ...pin, squares: pin.squares.length, squaresOutside: pin.pinRight === null ? null : pin.squares.filter((s) => s.l < (pin.pinRight ?? 0) - 0.5 || s.r > pin.regionRight + 0.5).length }, pinProblems: pinFound,
      });
    }
    if (wide.length > 0) await snap(o, { name: route.name, theme, state: 'tables-scrolled', vp: as.frameVp }, { path: route.path, scrolledRegions: moved.length });
    return { regions: handles.length, wide: wide.length, moved };
  }

  /**
   * THE 360 STEP (O-6; amendments 15.13 "O-6 coverage", 15.13a R15-388-03 and -04). Runs inside the 390 project (`onlyWidths(390)`; no new Playwright project, so P2-P4 and the 390 frame set
   * are untouched), once per theme, in a context made at 360x780 (so every page is LOADED at 360, not resized). For every P5 route instance of the 390 list (the same `p5Routes().filter(widthOk)`):
   *   frames        one frame `<name>__360x780__<theme>` (every frame check, the kit overflow probe, disclosures opened), record `frames-360` key `<name>-<theme>`; innerWidth asserted 360 first
   *   e5-scroll-360 per route and theme: page overflow (documentElement.scrollWidth <= innerWidth, hard), then every wide region at maximum scroll: readPinGeometry/pinProblems, a region shot
   *                 `<name>__360x780__<theme>__scrolled-<table>-<n>`, the Stats Desk O-1 pin census (hard, keyed on page.viewportSize().width), and one `tables-scrolled` frame; > 12 wide regions FAILS
   *   e9-360        readConfiguredPlaceholders + measurePlaceholders on every route, `fits` per string; I2-B (R16-388-04): hard, every search-box and header string keeps >= 4 px or is transparent
   *   states-expected-360, skipped-360   the /search state assertion (own key) and, per route, the checks NOT run at 360 (shell geometry: no 360 reference file; E5/E6 parity; E4; layout) and why
   * and, in the dark 390 frames pass (see `visit`): `e5-scroll-dark` (the pin checks and `<name>__390x844__dark__scrolled-<table>-<n>` shots + a dark `tables-scrolled` frame).
   * Added per design and theme: 1 frame per route of the 390 list at 360, + 1 `tables-scrolled` frame per route with a wide region (200 routes only), + 1 region shot per wide region; the dark 390 pass adds
   * the same `tables-scrolled` frame and region shots at 390. The 390 LIGHT frames, records and frame count are not changed. Every 360 route load is a load of its own: a logging /search instance of
   * the 390 list is a logging load again (paced and ledgered by the kit), so AFLDB_E2E_PLANNED_LOADS grows by two (themes) per logging instance.
   */
  async function visit360(ctx: BrowserContext, route: P5Route, theme: Theme): Promise<void> {
    const key = `${route.name}-${theme}`;
    let o: Open;
    try {
      o = await open(ctx, route);
    } catch (e) {
      expect.soft(false, `${route.path} [p5:${design}] 360: could not be opened (${message(e)})`).toBe(true);
      return;
    }
    try {
      const inner = await o.page.evaluate(() => window.innerWidth);
      expect.soft(inner, `${route.path} [p5:${design}] ${theme}: innerWidth is 360 before the frame`).toBe(360);
      const dataTheme = await o.page.evaluate(() => document.documentElement.dataset.theme ?? null);
      if (route.expect === 200) expect.soft(dataTheme, `${route.path} <html data-theme> at 360`).toBe(theme);
      await expectState(o, 'states-expected-360');
      await dismissSuggestions(o);
      const overflow = await o.page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      expect.soft(overflow.scrollWidth <= overflow.innerWidth, `${route.name}-${theme}: page-level horizontal scroll at 360 (${JSON.stringify(overflow)})`).toBe(true);
      await frame(o, route, theme, undefined, { viewportLabel: LABEL_360 }, { vp: VIEWPORT_360, section: 'frames-360' });
      // R15-388-04 / R16-388-04: every configured placeholder string and every visible input's placeholder, measured at 360; `fits` per string, and (hard, I2-B) every search-box and header string keeps >= 4 px
      const pageId = p5PathId(route.path);
      const cfg = pageId === 'search' && route.expect === 200 ? await readConfiguredPlaceholders(o.page) : { source: 'n/a', list: [] as string[] };
      const fits = await measurePlaceholders(o.page, cfg.list);
      for (const f of fits) expect.soft(f.fits, `${route.name}-${theme} 360: ${f.where} placeholder${f.shown ? '' : ' (configured, not shown)'} "${f.text}" ${f.textWidth.toFixed(1)}px in a ${f.textArea.toFixed(1)}px text area (content box ${f.contentWidth.toFixed(1)}px; F-M7-01) (E9 at 360, R15-388-04)`).toBe(true);
      const marginProblems = placeholderMarginProblems(fits);
      expect.soft(marginProblems, `${route.name}-${theme} 360: every search-box and header placeholder keeps a margin of ${PLACEHOLDER_MIN_MARGIN}px or more (R16-388-04)`).toEqual([]);
      record('e9-360', key, { placeholderSource: cfg.source, configuredPlaceholders: cfg.list, placeholders: fits, allFit: fits.every((f) => f.fits), minMargin: placeholderMinMargin(fits), marginProblems });
      const regions = await regionPass(o, route, theme, { size: VIEWPORT_360, label: LABEL_360, frameVp: VIEWPORT_360 });
      record('e5-scroll-360', key, { path: route.path, viewport: LABEL_360, overflow, ...(regions ?? { skipped: `status ${route.expect}: no design body, so no scroll region` }) });
      record('skipped-360', key, {
        shell: 'no 360 reference file: the shell boxes are not compared to a reference at 360 (R15-388-03 (4)); overlap is not read either',
        parity: parityOk() ? 'E5/E6 parity against Classic is not repeated at 360; the 390 run records it' : `E5/E6 parity is not run for ${design} at this project width (parityOk() is false); not run at 360`,
        nl: 'the E4 NL subtree comparison is not repeated at 360; the 390 and 1440 runs record it',
        e9Layout: 'scroll-region focusable, named and position checks and the unwrapped-table check (I-6) run at 390 only',
      });
    } catch (e) {
      expect.soft(false, `${route.path} [p5:${design}] 360: frame failed (${message(e)})`).toBe(true);
    } finally {
      await o.page.close();
    }
  }

  async function step360(browser: Browser, theme: Theme): Promise<void> {
    test.setTimeout(30 * 60_000);
    const list = p5Routes().filter(widthOk);
    expect(list.length, 'the route list names no P5 instance for the 390 list').toBeGreaterThan(0);
    await withCtx(browser, theme, async (ctx) => {
      for (const route of list) {
        if (cls === 'cluster' && route.logging) {
          record('declared-360', route.name, { loopbackOnly: 'a logging /search instance is never loaded on the DEV cluster (R11-388-23)' });
          continue;
        }
        await visit360(ctx, route, theme);
      }
    }, { viewport: VIEWPORT_360 });
  }

  async function visit(ctx: BrowserContext, route: P5Route, theme: Theme, deep: Deep | null): Promise<void> {
    let o: Open;
    try {
      o = await open(ctx, route);
    } catch (e) {
      expect.soft(false, `${route.path} [p5:${design}]: could not be opened (${message(e)})`).toBe(true);
      return;
    }
    try {
      const dataTheme = await o.page.evaluate(() => document.documentElement.dataset.theme ?? null);
      // A route-level 404 answers with the framework error shell, whose <html> never runs the pre-paint theme script (R10-388-02): only a 200 asserts the stored theme.
      if (route.expect === 200) expect.soft(dataTheme, `${route.path} <html data-theme>`).toBe(theme);
      else record('frames', `${route.name}-${theme}-data-theme`, { path: route.path, expect: route.expect, dataTheme });
      await expectState(o);
      const html = deep && route.expect === 200 && isSearchPath(route.path) ? await o.page.content() : null;
      await dismissSuggestions(o);
      const shell = deep ? await readShell(o.page) : null;
      await frame(o, route, theme);
      if (deep && shell) await deepChecks(o, route, theme, deep, html, shell);
      else if (theme === 'dark' && width() === 390) {
        // M1-B (R15-388-03 (3)): the pin checks and scrolled shots at 390 in dark too (light has them in `deepChecks`); own record key, own `__dark__` files; the light 390 records are untouched
        const vp = d.viewport();
        // I2-B (R16-388-04, owner 15.13f: light AND dark at 390): the same placeholder reading on this frame's own page, hard margin, own record key `e9-dark`; no frame, no second load
        if (route.expect === 200) {
          const cfg = p5PathId(route.path) === 'search' ? await readConfiguredPlaceholders(o.page) : { source: 'n/a', list: [] as string[] };
          const fits = await measurePlaceholders(o.page, cfg.list);
          const marginProblems = placeholderMarginProblems(fits);
          expect.soft(marginProblems, `${route.name}-dark 390: every search-box and header placeholder keeps a margin of ${PLACEHOLDER_MIN_MARGIN}px or more (R16-388-04)`).toEqual([]);
          record('e9-dark', route.name, { placeholderSource: cfg.source, configuredPlaceholders: cfg.list, placeholders: fits, allFit: fits.every((f) => f.fits), minMargin: placeholderMinMargin(fits), marginProblems });
        }
        const pass = await regionPass(o, route, theme, { size: vp, label: `${vp.width}x${vp.height}` });
        if (pass) record('e5-scroll-dark', route.name, { path: route.path, ...pass });
      }
    } catch (e) {
      expect.soft(false, `${route.path} [p5:${design}]: frame failed (${message(e)})`).toBe(true);
    } finally {
      await o.page.close();
    }
  }

  async function framesPass(browser: Browser, theme: Theme): Promise<void> {
    test.setTimeout(30 * 60_000);
    const list = p5Routes().filter(widthOk);
    expect(list.length, 'the route list names no P5 instance for this width').toBeGreaterThan(0);
    const classic = theme === 'light' ? readClassicFile().p5 : undefined;
    if (theme === 'light') expect.soft(classic, 'the Classic file has no p5 section: run the [p5:classic] pass (run.sh pw-classic) first').toBeTruthy();
    await withCtx(browser, theme, async (ctx) => {
      const deep: Deep | null = theme === 'light' ? { classic, ref: await shellReference(ctx) } : null;
      for (const route of list) {
        if (cls === 'cluster' && route.logging) {
          record('declared', route.name, { loopbackOnly: 'a logging /search instance is never loaded on the DEV cluster (R11-388-23)' });
          continue;
        }
        await visit(ctx, route, theme, deep);
      }
    });
  }

  // --- declared states ----------------------------------------------------------------------------------------------------------------------

  const body = async (page: Page): Promise<string> => ((await page.locator('main#main').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ');

  async function statesPass(browser: Browser): Promise<void> {
    const count = (page: Page, selector: string): Promise<number> => page.locator(selector).count();
    const squads = '[data-ds-table^="squad-"]';
    const checks: Array<[string, string, (page: Page, name: string) => Promise<Record<string, unknown>>]> = [
      ['compare-pick', 'pick', async (page) => {
        const f = { sentence: (await body(page)).includes('Pick a player on each side to compare them.'), tables: await count(page, '[data-ds-table]'), pickers: await count(page, 'main#main input[role="combobox"]') };
        expect.soft(f.sentence, 'compare pick: the pick sentence shows').toBe(true);
        expect.soft(f.tables, 'compare pick: no table').toBe(0);
        expect.soft(f.pickers, 'compare pick: both pickers show').toBeGreaterThanOrEqual(2);
        return f;
      }],
      ['compare-same', 'same', async (page) => {
        const f = { sentence: (await body(page)).includes('Pick two different players.'), tables: await count(page, '[data-ds-table]') };
        expect.soft(f.sentence, 'compare same: the "Pick two different players." notice shows').toBe(true);
        expect.soft(f.tables, 'compare same: no table').toBe(0);
        return f;
      }],
      ['compare-pre1965', 'comparison-pre1965', async (page) => {
        const f = { career: await count(page, '[data-ds-table="career"]'), notRecorded: await count(page, '[data-ds-table] [data-not-recorded]'), notComparable: (await body(page)).includes('not comparable') };
        expect.soft(f.career, 'compare pre-1965: the career table shows').toBe(1);
        return f;
      }],
      ['compare-modern', 'comparison', async (page) => {
        const f = { career: await count(page, '[data-ds-table="career"]'), statistics: await count(page, '[data-ds-table="statistics"]'), matchByMatch: await count(page, '[data-ds-table="match-by-match"]') };
        expect.soft(f.career, 'compare modern: the career table shows').toBe(1);
        expect.soft(f.statistics, 'compare modern: the statistics table shows').toBe(1);
        return f;
      }],
      ['match-4866-pre1965', 'nr-statistics-no-bv', async (page, name) => {
        const f = { bv: await count(page, '[data-ds-col="bv"]'), squadNotRecorded: await count(page, `${squads} [data-not-recorded]`), periodNotRecorded: await count(page, '[data-ds-table="periods"] [data-not-recorded]') };
        expect.soft(f.bv, 'match 4866: no BV column (no Brownlow votes in the match)').toBe(0);
        expect.soft(f.squadNotRecorded, 'match 4866: pre-1965 statistics show as not recorded').toBeGreaterThan(0);
        return { ...f, rowShot: await elementShot(page.locator(`${squads} [data-not-recorded]`).first(), name, 'nr-cell') };
      }],
      ['match-2762-bv-null-stats', 'bv-present-nr-statistics', async (page) => {
        const f = { bv: await count(page, '[data-ds-col="bv"]'), squadNotRecorded: await count(page, `${squads} [data-not-recorded]`) };
        expect.soft(f.bv, 'match 2762: the BV column shows').toBeGreaterThan(0);
        expect.soft(f.squadNotRecorded, 'match 2762: NULL statistics show as not recorded').toBeGreaterThan(0);
        return f;
      }],
      ['match-16726-bv-full', 'bv-present', async (page, name) => {
        const f = { bv: await count(page, '[data-ds-col="bv"]'), squads: await count(page, squads) };
        expect.soft(f.bv, 'match 16726: the BV column shows').toBeGreaterThan(0);
        return { ...f, bvShot: await elementShot(page.locator(`${squads}`).first(), name, 'squad-bv') };
      }],
      ['venue-victoria-park-p8-all-null-crowd', 'null-crowds', async (page, name) => {
        const crowds = '[data-ds-table="match-history"] [data-ds-col="crowd"]:visible';
        const f = { crowds: await count(page, crowds), unmarked: await count(page, `${crowds}:not([data-not-recorded]):not(:has([data-not-recorded]))`) };
        expect.soft(f.crowds, 'victoria-park page 8: crowd cells show').toBeGreaterThan(0);
        expect.soft(f.unmarked, 'victoria-park page 8: every NULL crowd is a not-recorded cell, never 0').toBe(0);
        return { ...f, rowShot: await elementShot(page.locator('[data-ds-table="match-history"] [data-ds-row]:visible').first(), name, 'null-crowd-row') };
      }],
      ['players-filter-error', 'filter-error', async (page, name) => {
        const alerts = page.locator('main#main [role="alert"]:visible');
        expect.soft(await alerts.count(), 'players filter error: an alert shows').toBeGreaterThan(0);
        return { alerts: await alerts.count(), shot: await elementShot(alerts.first(), name, 'error') };
      }],
      ['ms-error', 'filter-error', async (page, name) => {
        const alerts = page.locator('main#main [role="alert"]:visible');
        expect.soft(await alerts.count(), 'match-search error: an alert shows').toBeGreaterThan(0);
        return { alerts: await alerts.count(), shot: await elementShot(alerts.first(), name, 'error') };
      }],
      ['ms-notice', 'notice', async (page, name) => {
        // F-S4a-04: found by Classic's adjusted-range sentence ("<field> is limited to <min>–<max>; the search used …", match-spec.ts), not by class
        const notice = page.locator('main#main').getByText(/ is limited to \d+–\d+; the search used /).filter({ visible: true });
        expect.soft(await notice.count(), 'match-search notice: the adjusted-range sentence shows exactly once in main#main').toBe(1);
        return { notices: await notice.count(), shot: await elementShot(notice.first(), name, 'notice') };
      }],
      ['ms-no-result', 'empty-result', async (page) => {
        const f = { sentence: (await body(page)).includes('No matches meet those criteria') };
        expect.soft(f.sentence, 'match-search no result: "No matches meet those criteria"').toBe(true);
        return f;
      }],
      ['players-none-name', 'empty-result', async (page) => {
        const f = { sentence: (await body(page)).includes('No players match those filters') };
        expect.soft(f.sentence, 'players no result: "No players match those filters"').toBe(true);
        return f;
      }],
    ];
    await withCtx(browser, 'light', async (ctx) => {
      for (const [name, state, check] of checks) {
        const route = routeNamed(name);
        if (!widthOk(route)) continue;
        try {
          const o = await open(ctx, route);
          try {
            await openAllDetails(o.page);
            const found = await check(o.page, name);
            record('declared', name, { state, path: route.path, frame: `images/p5/${design}/${name}__${width()}x${d.viewport().height}__light.png`, ...found });
          } finally {
            await o.page.close();
          }
        } catch (e) {
          expect.soft(false, `${name} [p5:${design}]: declared state could not be read (${message(e)})`).toBe(true);
        }
      }
    });
  }

  // --- open-list frames (R11-388-11): SearchBox typed, PlayerPicker ------------------------------------------------------------------

  async function openListPass(browser: Browser, theme: Theme): Promise<void> {
    await withCtx(browser, theme, async (ctx) => {
      const cases: Array<{ route: P5Route; pageId: string; list: string; state: string }> = [
        { route: BANNER_ROUTE, pageId: 'search', list: 'ul[role="listbox"][aria-label="Search suggestions"]', state: 'open-list-searchbox' },
        { route: routeNamed('compare-pick'), pageId: 'players-compare', list: 'ul[role="listbox"]', state: 'open-list-playerpicker' },
      ];
      for (const c of cases) {
        const o = await open(ctx, c.route);
        try {
          await expectState(o);
          const input = c.pageId === 'search' ? pageForm(o.page).locator('input[role="combobox"]').first() : comboOf(o.page, c.pageId);
          const suggest = o.page.waitForResponse(isAutocomplete, { timeout: 20_000 }).then(() => true, () => false);
          await input.fill('smith');
          expect.soft(await suggest, `${c.state}: the autocomplete response arrived`).toBe(true);
          const list = o.page.locator(c.list).filter({ has: o.page.locator('[role="option"]') }).first();
          await expect.soft(list, `${c.state}: the suggestions list is open after typing`).toBeVisible({ timeout: 5_000 });
          const box = await list.first().boundingBox().catch(() => null);
          const inside = box !== null && box.x >= 0 && box.x + box.width <= d.viewport().width + 0.5;
          expect.soft(inside, `${c.state}: the open list lies inside the viewport width ${JSON.stringify(box)}`).toBe(true);
          await frame(o, c.route, theme, c.state, { openList: { options: await list.locator('[role="option"]').count(), box } });
          record('open-list', `${c.state}-${theme}`, { options: await list.locator('[role="option"]').count(), box });
        } catch (e) {
          expect.soft(false, `${c.state} [p5:${design}]: ${message(e)}`).toBe(true);
        } finally {
          await o.page.close();
        }
      }
    });
  }

  async function trayPass(browser: Browser): Promise<void> {
    const ids = [2604, 10244];
    await withCtx(browser, 'light', async (ctx) => {
      const route = routeNamed('compare-modern');
      const o = await open(ctx, { name: 'players-default', path: '/players', audience: 'public', expect: 200 });
      try {
        await expect.soft(o.page.locator('[data-ds-compare-tray]'), 'compare tray').toHaveCount(1);
        await expect.soft(o.page.locator('[data-ds-compare-count="2"]'), 'tray count 2').toHaveCount(1);
        const link = o.page.locator('a[data-ds-compare-link]');
        await expect.soft(link, 'tray link href').toHaveAttribute('href', `/players/compare?a=${ids[0]}&b=${ids[1]}`);
        await snap(o, { name: 'players-default', theme: 'light', state: 'tray-two' }, { path: '/players' });
        const visible = await link.first().isVisible().catch(() => false);
        expect.soft(visible, 'the tray link is visible').toBe(true);
        if (visible) await Promise.all([o.page.waitForURL((u) => u.pathname === '/players/compare', { timeout: 30_000 }), link.first().click({ timeout: 10_000 })]);
        else await o.page.goto(route.path);
        await d.settle(o.page);
        o.route = route;
        expect.soft(new URL(o.page.url()).search, 'the tray carried both players into /players/compare').toBe(`?a=${ids[0]}&b=${ids[1]}`);
        await frame(o, route, 'light', 'from-tray');
        record('tray', 'carried', { url: new URL(o.page.url()).pathname + new URL(o.page.url()).search });
      } finally {
        await o.page.close();
      }
    }, { compare: ids });
  }

  /** The one declared header-search journey: `/` to `/search?q=zzqxv` through the header form (tagged, paced, ledgered), the page form checked afterwards. */
  async function journeyPass(browser: Browser): Promise<void> {
    const route: P5Route = { name: 'journey-header', path: '/search?q=zzqxv', audience: 'public', expect: 200, logging: true, state: { kind: 'no-results', q: 'zzqxv' } };
    await withCtx(browser, 'light', async (ctx) => {
      const o = await begin(ctx, { name: 'home', path: '/', audience: 'public', expect: 200 });
      try {
        const start = await o.page.goto('/', { waitUntil: 'load' });
        expect(start?.status(), '/ status').toBe(200);
        await d.settle(o.page);
        const { input, opened } = await d.headerSearchInput(o.page);
        await expect(input, 'the header search input is visible').toBeVisible();
        await expect.soft(input.locator('xpath=ancestor::form[1]'), 'the input belongs to a [data-ds-search] form').toHaveAttribute('data-ds-search', /.*/);
        expect.soft(await o.page.locator('main#main [data-ds-search]').count(), 'the header form lies outside main#main').toBe(0);
        await input.fill('zzqxv');
        const toSearch = o.page.waitForURL((u) => u.pathname === '/search', { timeout: 60_000 });
        const suggest = o.page.waitForResponse((r) => isAutocomplete(r) && new URL(r.frame().url()).pathname === '/search', { timeout: 30_000 }).then(() => true, () => false);
        o.loggingBefore = target().report().logging;
        await input.press('Enter');
        await toSearch;
        await o.page.waitForLoadState('load');
        await d.settle(o.page);
        o.route = route;
        o.status = 200;
        expect.soft(new URL(o.page.url()).searchParams.get('q'), 'the header form carried q=zzqxv').toBe('zzqxv');
        expect.soft(await suggest, 'the autocomplete response from /search arrived').toBe(true);
        await expectState(o);
        await dismissSuggestions(o);
        await frame(o, route, 'light', 'journey-header', { openedToggles: opened });
        record('journey', 'header', { url: new URL(o.page.url()).pathname + new URL(o.page.url()).search, openedToggles: opened });
      } finally {
        await o.page.close();
      }
    });
  }

  /** E5 (15.3, 15.11): /grid-solver anonymous: design body, nav entry (audience public), status and Location equal Classic's (Classic equals base, E1). */
  async function gridPass(browser: Browser): Promise<void> {
    const gate = await gateRead(browser);
    const route = routeNamed('grid-default');
    await withCtx(browser, 'light', async (ctx) => {
      const o = await open(ctx, route);
      try {
        const navEntry = await o.page.locator('a[data-ds-nav-item][href="/grid-solver"]').count();
        expect.soft(navEntry, 'the design nav shows the Grid Solver entry (stored audience public, 3.7)').toBeGreaterThanOrEqual(1);
        await frame(o, route, 'light', 'anonymous');
        const classic = readClassicFile().p5?.gate ?? null;
        expect.soft(classic, 'the Classic file records the gate (run [p5:classic] first)').toBeTruthy();
        if (classic) {
          expect.soft(gate.beta, 'beta-cookie status and Location equal Classic').toEqual(classic.beta);
          expect.soft(gate.anon, 'anonymous status and Location equal Classic').toEqual(classic.anon);
        }
        expect.soft(gate.beta.status, 'the beta-cookie request answers 200 (stored audience public)').toBe(200);
        record('gate', 'grid-solver', { ...gate, navEntry, classic });
      } finally {
        await o.page.close();
      }
    });
    if (width() === 390) await longRowCheck(browser);
  }

  /**
   * C-012 / V-FR-07 (b) regression (visual review FIX-1, FIX-2): "a long row label leaves at least one square visible". Opens `/grid-solver?g=<GRID_LONG_ROW>`
   * (the catalogue's longest row question as row 1; not a route instance, not a /search URL, so nothing is logged and no frame is saved), scrolls the board to
   * its end at 390 and then, on the same page resized, at 834, and asserts softly: a window of 120 px or more beside the pinned column, and every last-column
   * square wholly between the pinned column's right edge and the region's right edge. Runs once, in the 390 pass.
   * M1-B (O-6, R15-388-02): 360 (360x780) is added to 390 and 834 on the same page, record key `360` beside `390` and `834`; and the same catalogue question as COLUMN 3
   * (`GRID_LONG_COL` of the kit routes.cjs) runs at 360, 390 and 834, records in the section `long-col`. innerWidth is asserted equal to each size after the resize.
   */
  async function longRowCheck(browser: Browser): Promise<void> {
    const cases: Array<{ section: string; name: string; token: string }> = [
      { section: 'long-row', name: 'grid-long-row', token: gridLongRowToken() },
      { section: 'long-col', name: 'grid-long-col', token: gridKitToken('GRID_LONG_COL') },
    ];
    for (const c of cases) await longBoardCheck(browser, c.section, { name: c.name, path: `/grid-solver?g=${c.token}`, audience: 'public', expect: 200 });
  }

  async function longBoardCheck(browser: Browser, section: string, route: P5Route): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      const o = await open(ctx, route);
      try {
        for (const size of [{ width: 390, height: d.viewport().height }, VIEWPORT_360, { width: 834, height: 1112 }]) {
          await o.page.setViewportSize(size);
          await d.settle(o.page);
          expect.soft(await o.page.evaluate(() => window.innerWidth), `${route.name}: innerWidth is ${size.width} after the resize`).toBe(size.width);
          const handle = await o.page.evaluateHandle(() => {
            const wrapper = document.querySelector('[data-ds-table="board"]');
            if (!wrapper) return null;
            return wrapper.matches('[data-ds-scroll]') ? wrapper : (wrapper.querySelector('[data-ds-scroll]') ?? wrapper.closest('[data-ds-scroll]'));
          });
          const region = handle.asElement();
          expect.soft(region, `${route.path.slice(0, 40)}: the board's scroll region exists at ${size.width}`).toBeTruthy();
          if (!region) continue;
          await region.scrollIntoViewIfNeeded();
          await region.evaluate((el) => {
            el.scrollLeft = el.scrollWidth - el.clientWidth;
          });
          await o.page.waitForTimeout(200);
          const geo = await region.evaluate(readPinGeometry);
          const found = pinProblems(geo, true);
          expect.soft(found, `a long ${section === 'long-col' ? 'column' : 'row'} label at ${size.width} leaves a window of at least ${MIN_PIN_WINDOW} px and every last-column square inside it`).toEqual([]);
          record(section, String(size.width), { path: route.path, ...geo, squares: geo.squares.length, problems: found });
        }
      } finally {
        await o.page.close();
      }
    });
  }

  async function bannerPass(browser: Browser): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      const o = await open(ctx, BANNER_ROUTE, 'unanswered');
      try {
        await expectState(o);
        await frameChecks(o.page, BANNER_ROUTE);
        const shown = await d.waitForConsentBanner(o.page, 'unanswered');
        expect(shown, '/search: the consent banner shows when consent is unanswered').toBe(true);
        const placement = await d.expectConsentBannerPlacement(o.page, design, `${design} at ${width()} /search light`);
        await snap(o, { name: 'search-none', theme: 'light', state: 'consent-unanswered' }, { path: '/search', consentBannerShown: shown, bannerPlacement: placement });
        record('banner', 'search-none-light', { shown, placement });
      } finally {
        await o.page.close();
      }
    }, { mode: 'unanswered' });
  }

  /** Classic candidate: the P5 instances read once into the `p5` key of the shared file (P2, P3 and P4 keys kept); every load is paced and ledgered. */
  async function classicPass(browser: Browser): Promise<void> {
    test.setTimeout(30 * 60_000);
    const routes: Record<string, ReturnType<typeof reduceClassicP5>> = {};
    const nl: Record<string, string> = {};
    const list = p5Routes().filter((r) => r.expect === 200 && !(cls === 'cluster' && r.logging));
    expect(list.length, 'the route list names no P5 instance (use PW_ROUTES=all)').toBeGreaterThan(0);
    await withCtx(browser, 'light', async (ctx) => {
      for (const route of list) {
        try {
          const o = await open(ctx, route);
          try {
            await expect.soft(o.page.locator('[data-site-design]'), `${route.path}: Classic has no design wrapper`).toHaveCount(0);
            await expectState(o);
            const html = await o.page.content();
            const pageId = p5PathId(route.path);
            if (pageId) routes[route.path] = reduceClassicP5(html, pageId);
            const section = nlSection(html);
            if (section && (route.state?.kind === 'nl-answer' || route.state?.kind === 'unanswerable')) nl[route.path] = normaliseNl(section);
          } finally {
            await o.page.close();
          }
        } catch (e) {
          expect.soft(false, `${route.path} [p5:classic]: could not be read (${message(e)})`).toBe(true);
        }
      }
    });
    const gate = await gateRead(browser);
    gate.navEntry = await withCtx(browser, 'light', async (ctx) => {
      const o = await open(ctx, routeNamed('grid-default'));
      try {
        return await o.page.locator('a[href="/grid-solver"]').count();
      } finally {
        await o.page.close();
      }
    });
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE!;
    const merged: ClassicFile = { ...readClassicFile(), p5: { at: new Date().toISOString(), routes, nl, gate } };
    mkdirSync(dirname(resolve(file)), { recursive: true });
    writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`);
    record('classicP5', 'read', {
      routes: Object.fromEntries(Object.entries(routes).map(([p, r]) => [p, { rows: r.rows, cells: r.cells.length, tables: Object.keys(r.order).length, positional: r.positional }])),
      nl: Object.keys(nl), gate,
    });
  }

  /** Per-test guard: nothing left loopback, the kit refused nothing, nothing was aborted (loopback class), then the kit's report goes to evidence. */
  function beforeTest(): void {
    const rep = tgt?.report();
    baseline = { blocked: rep?.blocked.length ?? 0, refused: rep?.refused.length ?? 0, aborts: rep?.aborts.length ?? 0 };
  }
  function afterTest(): void {
    if (!tgt) return;
    const rep = tgt.report();
    expect.soft(rep.blocked.length - baseline.blocked, `no request left loopback or reached another port (blocked: ${rep.blocked.slice(baseline.blocked).join(', ')})`).toBe(0);
    expect.soft(rep.refused.length - baseline.refused, 'the kit refused no request (budget or cluster rule)').toBe(0);
    if (cls === 'loopback') expect.soft(rep.aborts.length - baseline.aborts, 'the kit aborted no request on a loopback target').toBe(0);
    d.mergeJson(`p5-telemetry.${design}.${width()}.json`, (json) => { json[test.info().title] = rep; });
  }

  return { p5Routes, framesPass, step360, statesPass, openListPass, trayPass, journeyPass, gridPass, bannerPass, classicPass, beforeTest, afterTest };
}

export function registerP5(d: P5Deps): void {
  test.describe('site design capture P5 (ISSUE-388)', () => {
    if (process.env.AFLDB_E2E_P5 !== '1') {
      test('[p5] passes need AFLDB_E2E_P5=1', async () => {
        test.skip(true, 'AFLDB_E2E_P5 is not 1');
      });
      return;
    }
    const design = readDesignName();
    const consent = readConsentMode();
    const run = createRun(d, design, consent);
    const tag = `[p5:${design}] `;
    const designOnly = () => test.skip(design === 'classic', 'AFLDB_E2E_DESIGN is classic: this pass needs a design build');
    const declinedOnly = () => test.skip(consent === 'unanswered', 'AFLDB_E2E_CONSENT=unanswered: this pass runs the banner test only');
    const onlyWidths = (...widths: number[]) => test.skip(!widths.includes(d.viewport().width), `captured at ${widths.join(' and ')} only`);
    test.beforeEach(() => run.beforeTest());
    test.afterEach(() => run.afterTest());

    for (const theme of THEMES) {
      test(`${tag}routes, stored ${theme}: frames and E3 checks${theme === 'light' ? ', E5/E6 parity, E9 layout, placeholders and shell' : ''}`, async ({ browser }) => {
        designOnly();
        declinedOnly();
        test.skip(run.p5Routes().length === 0, 'the route list holds no P5 instance (run.sh pw-live gives it)');
        await run.framesPass(browser, theme);
      });
    }

    // O-6 (M1-B): the 360 step, inside the 390 project (see `visit360` for what it adds); one test per theme
    for (const theme of THEMES) {
      test(`${tag}360 step, stored ${theme}: ${LABEL_360} frames, page overflow, pin checks and scrolled regions, placeholders`, async ({ browser }) => {
        designOnly();
        declinedOnly();
        onlyWidths(390);
        test.skip(run.p5Routes().length === 0, 'the route list holds no P5 instance (run.sh pw-live gives it)');
        await run.step360(browser, theme);
      });
    }

    test(`${tag}declared states: compare pick, same and comparison, match n/r and BV, venue NULL crowds, filter errors, notices, empties`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      await run.statesPass(browser);
    });

    for (const theme of THEMES) {
      test(`${tag}open-list frames (SearchBox typed, PlayerPicker), stored ${theme}`, async ({ browser }) => {
        designOnly();
        declinedOnly();
        onlyWidths(1440, 390);
        await run.openListPass(browser, theme);
      });
    }

    test(`${tag}stats-desk compare tray carries two players into /players/compare`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      test.skip(design !== 'stats-desk', 'the compare tray is Stats Desk only');
      await run.trayPass(browser);
    });

    test(`${tag}declared header-search journey: / to /search (tagged, paced, ledgered)`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      onlyWidths(1440, 390);
      test.skip(process.env.AFLDB_E2E_TARGET_CLASS === 'cluster', 'the cluster never loads a logging /search URL (R11-388-23)');
      await run.journeyPass(browser);
    });

    test(`${tag}/grid-solver anonymous: design body, nav entry, status equals Classic (E5)`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      onlyWidths(1440, 390);
      await run.gridPass(browser);
    });

    test(`${tag}consent unanswered: banner placement on /search`, async ({ browser }) => {
      designOnly();
      test.skip(consent !== 'unanswered', 'AFLDB_E2E_CONSENT is not unanswered: the banner pass is the one unanswered pass per design');
      onlyWidths(1440, 390);
      await run.bannerPass(browser);
    });

    test(`${tag}classic tables, NL answer sections and the Grid Solver gate of the P5 instances read for the design comparison`, async ({ browser }) => {
      test.skip(design !== 'classic', 'AFLDB_E2E_DESIGN is not classic');
      onlyWidths(1440);
      await run.classicPass(browser);
    });
  });
}
