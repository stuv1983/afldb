// tests | Playwright P3 capture passes for ISSUE-388 site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { expect, test, type Browser, type BrowserContext, type Page, type Request as PwRequest } from '@playwright/test';

import {
  PROBLEM_KEYS,
  compareRoute,
  openAllDetails,
  readClassicRaw,
  readDesign,
  readRegions,
  reduceClassic,
  type ClassicRead,
  type P3Id,
  type ProblemKey,
} from './site-design-capture-p3-tables';

/**
 * AFLDB-ISSUE-388 P3 passes (plan P3 4, 8.1 anchors, 8.2 compare h1 and CA trail, 8.4 consent and E9, 8.5 E3-E6 and E9, 10).
 * Registered by `registerP3` from site-design-capture.spec.ts (the single Playwright entry); the spec passes in the helpers
 * it owns because a test file cannot be imported back. Opt-in: nothing runs, and one skipped placeholder is listed, unless
 * AFLDB_E2E_P3=1. Run against a loopback build with `--no-deps --grep "\[p3:"`; for the Classic candidate
 * (AFLDB_E2E_DESIGN=classic) with `--grep "\[p[23]:classic"` (writes the `p3` section of the Classic not-recorded file).
 *
 *   AFLDB_E2E_P3=1                   turns the P3 passes on (the kit also exports AFLDB_E2E_P2=1; the P2 titles are `[p2:`)
 *   AFLDB_E2E_DESIGN                 footy-record | stats-desk | club-archive | classic (required)
 *   AFLDB_E2E_CONSENT                declined (default here: plan 8.4) | unanswered. unanswered runs ONLY the banner test
 *   AFLDB_E2E_CLASSIC_NR_FILE        classic: gets a `p3` section; design: read for E4 and E6
 *   AFLDB_E2E_CAPTURE_ROUTES         the P3 route list (kit: `routes.cjs capture p3`, or `banner`); framed routes are the /seasons,
 *                                    /clubs, /venues and /coaches paths in it. Named checks use fixed instances (plan 3, 8.4)
 *   AFLDB_E2E_RUN_TAG                every request must carry it (kit: afldb-issue388-p3)
 *
 * Outputs under AFLDB_E2E_EVIDENCE_DIR (<d> design, <w> viewport width):
 *   images/p3/<d>/<name>__<w>x<h>__<light|dark>[__<state>].png (+ region shots __scrolled-<table>-<n>)
 *   capture-meta.p3.<d>.<w>.json   per frame: status, overflow, hydration verdict, request tag summary, console errors
 *   p3-checks.<d>.<w>.json         sections frames, e5, states, anchors, parity (E4/E6), e9, banner
 * Assertions are soft, so a failing frame still produces evidence and the remaining frames run. No test navigates to /search.
 */

export type Theme = 'light' | 'dark';
export type Consent = 'declined' | 'unanswered';
type Probe = { errors: string[]; hydration: string[]; healthFrom: number };
type RouteIn = { name: string; path: string; audience: string; expect: number; widths?: number[] };

/** What the spec owns and the P3 passes borrow. */
export type P3Deps = {
  mode: 'classic' | 'preview' | 'live';
  newCtx: (browser: Browser, audience: 'public', theme: Theme | null, state: undefined, opts: { consent?: Consent }) => Promise<BrowserContext>;
  installHealthSink: (ctx: BrowserContext) => Promise<void>;
  settle: (page: Page) => Promise<void>;
  watch: (page: Page) => Probe;
  hydrationVerdict: (probe: Probe) => { consoleMatches: string[]; healthEvents: Array<string | null>; failed: boolean };
  waitForConsentBanner: (page: Page, consent: Consent) => Promise<boolean>;
  expectConsentBannerPlacement: (page: Page, design: string, label: string) => Promise<Record<string, unknown>>;
  viewport: () => { width: number; height: number };
  evidenceDir: () => string;
  mergeJson: (file: string, update: (current: Record<string, unknown>) => void) => void;
  countStray: () => number;
  readRoutes: () => RouteIn[];
  aborted: string[];
  idleTimeouts: () => number;
};

const THEMES: readonly Theme[] = ['light', 'dark'];
const DESIGNS = ['footy-record', 'stats-desk', 'club-archive'];
const ALL_WIDTHS = [1440, 834, 390];

/** The instances of plan 3 / 8.4 the named checks use when the route list does not name them. */
const P3_NAMED: Record<string, string> = {
  'seasons-empty': '/seasons?league=AFL&year_max=1950',
  'venues-empty': '/venues?q=zzzzqx',
  'coach-dan-minogue-geelong': '/coaches/dan-minogue-20?opponent=geelong',
  'coach-dan-minogue-unknown-opponent': '/coaches/dan-minogue-20?opponent=not-a-club-zz',
  'club-compare-unselected': '/clubs/compare?club1=carlton',
  'club-compare-compared': '/clubs/compare?club1=carlton&club2=collingwood',
  'club-compare-same': '/clubs/compare?club1=carlton&club2=carlton',
  'club-compare-invalid': '/clubs/compare?club1=carlton&club2=not-a-club-zz',
  'coach-compare-unselected': '/coaches/compare?a=1',
  'coach-compare-compared': '/coaches/compare?a=1&b=3',
  'coach-compare-same': '/coaches/compare?a=1&b=1',
  'coach-compare-invalid': '/coaches/compare?a=1&b=2147483647',
};
/** Declared states (plan 4): route name to the state label of the frame. */
const DECLARED_STATES: Array<[string, string]> = [
  ['seasons-empty', 'empty-filter'], ['venues-empty', 'empty-filter'],
  ['coach-dan-minogue-geelong', 'opponent-resolved'], ['coach-dan-minogue-unknown-opponent', 'opponent-unknown'],
  ['club-compare-unselected', 'compare-unselected'], ['club-compare-same', 'compare-same'],
  ['club-compare-invalid', 'compare-invalid'], ['club-compare-compared', 'compare-compared'],
  ['coach-compare-unselected', 'compare-unselected'], ['coach-compare-same', 'compare-same'],
  ['coach-compare-invalid', 'compare-invalid'], ['coach-compare-compared', 'compare-compared'],
];
/** E6 (the four pre-recording-era instances) then E4 (two seasons and the club instances). */
const PARITY_PATHS = [
  '/seasons/1911', '/clubs/fitzroy', '/venues/corio-oval', '/coaches/dan-minogue-20',
  '/seasons/1964', '/seasons/1999',
  '/clubs/footscray', '/clubs/kangaroos', '/clubs/brisbane-lions', '/clubs/sydney', '/clubs/western-bulldogs', '/clubs/university',
];
const CRITERION: Record<ProblemKey, string> = {
  notRecorded: 'E6', zero: 'E6', cells: 'E6', order: 'E6', brownlow: 'E6', clubLinks: 'E4', notices: 'E4', anchors: 'E3',
};

/** The `data-ds-page` id a design presentation of this path carries (plan 10 conventions), or null. */
export function p3PageId(path: string): P3Id | null {
  const p = path.split('#')[0].split('?')[0];
  if (p === '/seasons') return 'seasons-index';
  if (/^\/seasons\/\d{4}$/.test(p)) return 'season-year';
  if (p === '/clubs') return 'clubs-index';
  if (p === '/clubs/compare') return 'club-compare';
  if (/^\/clubs\/[^/]+$/.test(p)) return 'club-hub';
  if (p === '/venues') return 'venues-index';
  if (/^\/venues\/[^/]+$/.test(p)) return 'venue';
  if (p === '/coaches') return 'coaches-index';
  if (p === '/coaches/compare') return 'coach-compare';
  if (/^\/coaches\/[^/]+$/.test(p)) return 'coach';
  return null;
}

function readDesignName(): string {
  const raw = process.env.AFLDB_E2E_DESIGN;
  if (raw === 'classic') return 'classic';
  if (!raw || !DESIGNS.includes(raw)) throw new Error(`AFLDB_E2E_DESIGN is required with AFLDB_E2E_P3=1 (${DESIGNS.join(', ')} or classic), got "${raw ?? ''}"`);
  return raw;
}

function readConsentMode(): Consent {
  const raw = process.env.AFLDB_E2E_CONSENT ?? 'declined';
  if (raw !== 'declined' && raw !== 'unanswered') throw new Error(`AFLDB_E2E_CONSENT must be declined or unanswered (got "${raw}")`);
  return raw;
}

type ClassicFile = { p3?: { at: string; routes: Record<string, ClassicRead> } } & Record<string, unknown>;

function createRun(d: P3Deps, design: string, consent: Consent) {
  const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const baseURL = (): string => test.info().project.use.baseURL ?? '';

  async function ctxFor(browser: Browser, theme: Theme | null, mode: Consent = consent): Promise<BrowserContext> {
    const ctx = await d.newCtx(browser, 'public', theme, undefined, { consent: mode });
    if (d.mode === 'classic') await d.installHealthSink(ctx); // newCtx installs it only outside classic mode
    return ctx;
  }

  async function withCtx<T>(browser: Browser, theme: Theme | null, fn: (ctx: BrowserContext) => Promise<T>, mode: Consent = consent): Promise<T> {
    const ctx = await ctxFor(browser, theme, mode);
    try {
      return await fn(ctx);
    } finally {
      await ctx.close();
    }
  }

  function record(section: string, key: string, value: unknown): void {
    d.mergeJson(`p3-checks.${design}.${d.viewport().width}.json`, (json) => {
      const sec = (json[section] ?? {}) as Record<string, unknown>;
      sec[key] = value;
      json[section] = sec;
    });
  }

  /** The P3 routes the route list names (the other groups, if present, are not framed here). */
  function p3Routes(): RouteIn[] {
    return d.readRoutes().filter((r) => r.audience === 'public' && p3PageId(r.path) !== null);
  }

  function routeNamed(name: string): RouteIn {
    const fromList = d.readRoutes().find((r) => r.name === name);
    return fromList ?? { name, path: P3_NAMED[name], audience: 'public', expect: 200 };
  }

  async function summarise(reqs: PwRequest[]) {
    const runTag = process.env.AFLDB_E2E_RUN_TAG;
    const origin = new URL(baseURL()).origin;
    const missingTag: string[] = [];
    let total = 0;
    let searchDocuments = 0;
    let searchOther = 0;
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
      if (u.pathname === '/search') {
        if (r.isNavigationRequest()) searchDocuments += 1;
        else searchOther += 1;
      }
    }
    return { runTag: runTag ?? null, total, missingTag, searchDocuments, searchOther };
  }

  /** The compared state's `h1` reads "<A> v <B>" (plan 8.2): a busy answer is never filed as the comparison. */
  async function comparedH1(page: Page): Promise<boolean> {
    const h1 = page.locator('h1').first();
    try {
      await expect.poll(async () => /\sv\s/.test((await h1.textContent({ timeout: 1_000 }).catch(() => '')) ?? ''), { timeout: 20_000 }).toBe(true);
      return true;
    } catch {
      return false;
    }
  }

  type Open = { page: Page; probe: Probe; reqs: PwRequest[]; status: number; attempts: number };

  async function open(ctx: BrowserContext, route: { path: string; expect: number }, compared: boolean): Promise<Open> {
    const page = await ctx.newPage();
    const probe = d.watch(page);
    const reqs: PwRequest[] = [];
    page.on('request', (r) => reqs.push(r));
    let response = await page.goto(route.path, { waitUntil: 'load' });
    let status = response?.status() ?? 0;
    let attempts = 0;
    if (compared) {
      // The comparison runs behind a concurrency gate; a busy answer clears on a later request.
      while (!(await comparedH1(page)) && attempts < 3) {
        attempts += 1;
        await page.waitForTimeout(3_000 * attempts);
        response = await page.reload({ waitUntil: 'load' });
        status = response?.status() ?? 0;
      }
    }
    expect(status, `${route.path} status`).toBe(route.expect);
    await d.settle(page);
    await d.waitForConsentBanner(page, consent);
    return { page, probe, reqs, status, attempts };
  }

  /** The frame's structural expectations (E3): wrapper, page-body witness, one h1, and on Club Archive exactly one visible trail. */
  async function frameChecks(page: Page, path: string): Promise<void> {
    const label = `${path} [p3:${design}]`;
    const id = p3PageId(path);
    await expect.soft(page.locator('[data-preview-banner]'), `${label} banner`).toHaveCount(0);
    await expect.soft(page.locator(`[data-site-design="${design}"]`), `${label} wrapper`).toHaveCount(1);
    await expect.soft(page.locator('[data-site-design]'), `${label} any wrapper`).toHaveCount(1);
    await expect.soft(page.locator('.site-design'), `${label} .site-design`).toHaveCount(1);
    if (id) {
      await expect.soft(page.locator('[data-ds-page]'), `${label} page-body witnesses`).toHaveCount(1);
      await expect.soft(page.locator(`[data-ds-page="${id}"]`), `${label} page-body witness ${id}`).toHaveCount(1);
    } else {
      await expect.soft(page.locator('[data-ds-page]'), `${label} page-body witnesses (none expected)`).toHaveCount(0);
    }
    await expect.soft(page.locator('h1'), `${label} exactly one h1`).toHaveCount(1);
    if (design === 'club-archive') {
      const trails = await page.evaluate(() => {
        const found = new Set<Element>();
        document.querySelectorAll('[data-ds-trail], nav[aria-label="Breadcrumb"], nav.breadcrumbs').forEach((el) => found.add(el));
        return Array.from(found)
          .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
          .map((el) => el.getAttribute('aria-label') ?? el.className);
      });
      expect.soft(trails.length, `${label}: exactly one visible trail (R7-388-11): ${JSON.stringify(trails)}`).toBe(1);
    }
  }

  type Shot = { name: string; theme: Theme; state?: string };

  /** Screenshot, E3 hygiene numbers, request tags and meta for the page as it stands. */
  async function snap(o: Open, shot: Shot, extra: Record<string, unknown> = {}): Promise<void> {
    const vp = d.viewport();
    const dir = d.evidenceDir();
    const key = `${shot.name}__${vp.width}x${vp.height}__${shot.theme}${shot.state ? `__${shot.state}` : ''}`;
    const image = join('images', 'p3', design, `${key}.png`);
    mkdirSync(join(dir, dirname(image)), { recursive: true });
    const { page, probe } = o;
    expect.soft(await page.evaluate(d.countStray), `${key}: elements with a ds- class outside .site-design`).toBe(0);
    const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    const verdict = d.hydrationVerdict(probe);
    const pageErrors = probe.errors.filter((e) => e.startsWith('pageerror:'));
    expect.soft(overflow.scrollWidth <= overflow.innerWidth, `${key}: page-level horizontal scroll (${JSON.stringify(overflow)})`).toBe(true);
    expect.soft(verdict.failed, `${key}: hydration ${JSON.stringify(verdict)}`).toBe(false);
    expect.soft(pageErrors, `${key}: page errors`).toEqual([]);
    const requests = await summarise(o.reqs);
    expect.soft(requests.missingTag, `${key}: every request carries x-afldb-run-tag`).toEqual([]);
    expect.soft(requests.searchDocuments, `${key}: no /search document request`).toBe(0);
    await page.screenshot({ path: join(dir, image), fullPage: true, animations: 'disabled', caret: 'hide' });
    d.mergeJson(`capture-meta.p3.${design}.${vp.width}.json`, (json) => {
      json.viewport = vp;
      json.design = design;
      json.consent = consent;
      json.aborted = { count: d.aborted.length, hosts: [...new Set(d.aborted)].sort() };
      json.idleTimeouts = d.idleTimeouts();
      const captures = (json.captures ?? {}) as Record<string, unknown>;
      captures[`${key}.png`] = {
        status: o.status, at: new Date().toISOString(), overflow, hydration: verdict, pageErrors, requests,
        consoleErrors: probe.errors, compareAttempts: o.attempts, ...extra,
      };
      json.captures = captures;
    });
  }

  /** After the frame: open every disclosure (closed ones hide overflow) and read E3 overflow and the E5 scroll regions. */
  async function afterOpen(page: Page, route: { name: string; path: string }, theme: Theme): Promise<void> {
    const width = d.viewport().width;
    const key = `${route.name}-${theme}`;
    const opened = await openAllDetails(page);
    const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    expect.soft(overflow.scrollWidth <= overflow.innerWidth, `${key}: page-level horizontal scroll with every disclosure open (${JSON.stringify(overflow)})`).toBe(true);
    const { regions, unwrapped } = await readRegions(page);
    regions.forEach((r, i) => {
      expect.soft(r.focusable, `${key}: scroll region ${i} (${r.table}) is focusable`).toBe(true);
      expect.soft(r.named, `${key}: scroll region ${i} (${r.table}) has an accessible name`).toBe(true);
      if (width === 1440 && design === 'footy-record') {
        expect.soft(r.scrollWidth <= r.clientWidth, `${key}: FR table region ${i} (${r.table}) fits at 1440 (${r.scrollWidth} > ${r.clientWidth}) (P3-I-9)`).toBe(true);
      }
    });
    if (width !== 1440) expect.soft(unwrapped, `${key}: a boxed data-ds-table table outside a [data-ds-scroll] region (I-6)`).toEqual([]);
    record('e5', key, { opened, overflow, regions, unwrapped });
  }

  async function frame(o: Open, route: { name: string; path: string }, theme: Theme, state?: string, extra: Record<string, unknown> = {}): Promise<void> {
    await frameChecks(o.page, route.path);
    await snap(o, { name: route.name, theme, state }, { path: route.path, ...extra });
    await afterOpen(o.page, route, theme);
    record('frames', `${route.name}-${theme}${state ? `-${state}` : ''}`, { path: route.path, status: o.status, attempts: o.attempts });
  }

  // --- passes -------------------------------------------------------------------------------------------------------

  async function routesPass(browser: Browser, theme: Theme): Promise<void> {
    const width = d.viewport().width;
    expect(process.env.AFLDB_E2E_RUN_TAG, 'AFLDB_E2E_RUN_TAG must be set so every request carries the run tag').toBeTruthy();
    const abortedBefore = d.aborted.length;
    await withCtx(browser, theme, async (ctx) => {
      for (const route of p3Routes()) {
        if (!(route.widths ?? ALL_WIDTHS).includes(width)) continue;
        const o = await open(ctx, route, /-compared$/.test(route.name));
        try {
          expect.soft(await o.page.evaluate(() => document.documentElement.dataset.theme ?? null), `${route.path} <html data-theme>`).toBe(theme);
          await frame(o, route, theme);
        } finally {
          await o.page.close();
        }
      }
    });
    expect.soft(d.aborted.length - abortedBefore, 'no request left loopback during this pass').toBe(0);
  }

  async function anchorPass(browser: Browser): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      const page = await ctx.newPage();
      const probe = d.watch(page);
      const response = await page.goto('/seasons/1964#round-5', { waitUntil: 'load' });
      expect(response?.status(), '/seasons/1964#round-5 status').toBe(200);
      await d.settle(page);
      const read = () => page.evaluate(() => {
        const el = document.getElementById('round-5');
        if (!el) return { present: false } as const;
        const r = el.getBoundingClientRect();
        const rows = Array.from(el.querySelectorAll('[data-ds-row], tbody tr')).filter((n) => n.getClientRects().length > 0).length;
        const isDetails = el.tagName === 'DETAILS';
        const openInside = el.querySelectorAll('details[open]').length;
        return {
          present: true,
          tag: el.tagName.toLowerCase(),
          top: r.top,
          bottom: r.bottom,
          height: r.height,
          innerHeight: window.innerHeight,
          scrollY: window.scrollY,
          inView: r.height > 0 && r.bottom > 0 && r.top < window.innerHeight,
          isDetails,
          detailsOpen: isDetails ? (el as HTMLDetailsElement).open : null,
          visibleRows: rows,
          openDetailsInside: openInside,
          contentVisible: isDetails ? (el as HTMLDetailsElement).open : rows > 0 || openInside > 0,
        };
      });
      let got = await read();
      for (let i = 0; i < 10 && !(got.present && got.inView); i += 1) {
        await page.waitForTimeout(500);
        got = await read();
      }
      expect.soft(got.present, '/seasons/1964#round-5: the #round-5 target exists (R7-388-10)').toBe(true);
      if (got.present) {
        expect.soft(got.inView, `/seasons/1964#round-5: the target is in the viewport ${JSON.stringify(got)}`).toBe(true);
        if (design === 'club-archive') {
          expect.soft(got.contentVisible, `/seasons/1964#round-5: the target's content is visible or its disclosure is open ${JSON.stringify(got)}`).toBe(true);
        }
      }
      expect.soft(d.hydrationVerdict(probe).failed, '/seasons/1964#round-5: hydration').toBe(false);
      record('anchors', 'season-1964-round-5', got);
      await page.close();
    });
  }

  async function opponentChecks(page: Page, name: string): Promise<void> {
    const select = page.locator('select[name="opponent"]');
    await expect.soft(select, `${name}: the opponent selector`).toHaveCount(1);
    const selected = await select.evaluate((el) => {
      const s = el as HTMLSelectElement;
      return { value: s.value, label: s.selectedOptions[0]?.textContent?.trim() ?? '', options: s.options.length };
    }).catch(() => null);
    const text = (await page.locator('[data-ds-page]').first().textContent()) ?? '';
    const notAClub = /not a club on record/i.test(text);
    if (name.endsWith('geelong')) {
      expect.soft(selected?.value ?? '', `${name}: the selector holds the resolved club`).not.toBe('');
      expect.soft(notAClub, `${name}: no "not a club on record" message`).toBe(false);
    } else {
      expect.soft(notAClub, `${name}: the "not a club on record" message shows (Classic's words)`).toBe(true);
    }
    record('states', name, { selected, notAClub });
  }

  async function statesPass(browser: Browser): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      for (const [name, state] of DECLARED_STATES) {
        const route = routeNamed(name);
        const compared = name.endsWith('-compared');
        const o = await open(ctx, route, compared);
        try {
          await frame(o, route, 'light', state, { declaredState: state });
          if (name.startsWith('coach-dan-minogue')) await opponentChecks(o.page, name);
          if (name.includes('compare')) {
            const h1 = (await o.page.locator('h1').first().textContent()) ?? '';
            if (compared) expect.soft(/\sv\s/.test(h1), `${name}: the h1 reads "<A> v <B>" (got "${h1}")`).toBe(true);
            if (name === 'club-compare-compared') expect.soft(/carlton/i.test(h1) && /collingwood/i.test(h1), `${name}: the h1 names both clubs ("${h1}")`).toBe(true);
            record('states', name, { h1, attempts: o.attempts });
          }
        } finally {
          await o.page.close();
        }
      }
    });
  }

  /** E5 at 390: each wide table's `[data-ds-scroll]` region scrolled to its far edge, a region shot each, one frame per route. */
  async function scrollPass(browser: Browser): Promise<void> {
    const vp = d.viewport();
    const dir = d.evidenceDir();
    await withCtx(browser, 'light', async (ctx) => {
      for (const route of p3Routes()) {
        if (!(route.widths ?? ALL_WIDTHS).includes(vp.width) || /-compared$/.test(route.name)) continue;
        const o = await open(ctx, route, false);
        try {
          await openAllDetails(o.page);
          const regions = o.page.locator('[data-ds-scroll]');
          const total = await regions.count();
          const wide: number[] = [];
          for (let i = 0; i < total; i += 1) {
            if (await regions.nth(i).evaluate((el) => el.scrollWidth > el.clientWidth + 1)) wide.push(i);
          }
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
            const file = join('images', 'p3', design, `${route.name}__${vp.width}x${vp.height}__light__scrolled-${slug(table)}-${n}.png`);
            mkdirSync(join(dir, dirname(file)), { recursive: true });
            await region.screenshot({ path: join(dir, file), animations: 'disabled', caret: 'hide' });
            moved.push({ table, ...result });
          }
          const overflow = await o.page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
          expect.soft(overflow.scrollWidth <= overflow.innerWidth, `${route.name}: page-level horizontal scroll after the region scrolls (${JSON.stringify(overflow)})`).toBe(true);
          record('e5-scroll', route.name, { regions: total, wide: wide.length, moved, overflow });
          if (wide.length > 0) await snap(o, { name: route.name, theme: 'light', state: 'tables-scrolled' }, { path: route.path, scrolledRegions: moved.length });
        } finally {
          await o.page.close();
        }
      }
    });
  }

  function readClassicFile(): ClassicFile {
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE;
    expect(file, 'AFLDB_E2E_CLASSIC_NR_FILE is not set').toBeTruthy();
    return existsSync(file!) ? (JSON.parse(readFileSync(file!, 'utf8')) as ClassicFile) : {};
  }

  /** Classic candidate: read the E4/E6 instances once into the `p3` section of the shared file (the P2 section is kept). */
  async function classicPass(browser: Browser): Promise<void> {
    const routes: Record<string, ClassicRead> = {};
    await withCtx(browser, 'light', async (ctx) => {
      for (const path of PARITY_PATHS) {
        const o = await open(ctx, { path, expect: 200 }, false);
        try {
          await expect(o.page.locator('[data-site-design]'), `${path}: Classic has no design wrapper`).toHaveCount(0);
          const id = p3PageId(path) as P3Id;
          const read = reduceClassic(await readClassicRaw(o.page, id), id);
          expect(Object.keys(read.order).length, `${path}: Classic tables recognised by the P3 spec`).toBeGreaterThan(0);
          routes[path] = read;
        } finally {
          await o.page.close();
        }
      }
    });
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE!;
    const merged: ClassicFile = { ...readClassicFile(), p3: { at: new Date().toISOString(), routes } };
    mkdirSync(dirname(resolve(file)), { recursive: true });
    writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`);
    record('classicP3', 'read', Object.fromEntries(Object.entries(routes).map(([p, r]) => [p, { rows: r.rows, cells: r.cells.length, tables: Object.keys(r.order).length, notices: r.notices.length }])));
  }

  /** E4 (club names and links row by row) and E6 (not-recorded and zero cells, order, Brownlow text) against the Classic read. */
  async function parityPass(browser: Browser): Promise<void> {
    const classic = readClassicFile().p3?.routes;
    expect(classic, 'the Classic file has no p3 section: run the [p3:classic] pass (run.sh pw-classic) first').toBeTruthy();
    await withCtx(browser, 'light', async (ctx) => {
      for (const path of PARITY_PATHS) {
        const reference = classic![path];
        expect.soft(reference, `${path}: the Classic read exists`).toBeTruthy();
        if (!reference) continue;
        const o = await open(ctx, { path, expect: 200 }, false);
        try {
          await openAllDetails(o.page);
          const id = p3PageId(path) as P3Id;
          const cmp = compareRoute(reference, await readDesign(o.page), id);
          for (const k of PROBLEM_KEYS) {
            expect.soft(cmp.problems[k], `${path} ${CRITERION[k]} ${k}: the design equals Classic`).toEqual([]);
          }
          record('parity', path, { ...cmp.detail, problems: cmp.problems });
        } finally {
          await o.page.close();
        }
      }
    });
  }

  /** E9 (V-3): Club Archive round disclosure headings on /seasons/1964 at 390 within the design's heading scale. */
  async function e9Pass(browser: Browser): Promise<void> {
    const route = { name: 'season-1964', path: '/seasons/1964', expect: 200 };
    await withCtx(browser, 'light', async (ctx) => {
      const o = await open(ctx, route, false);
      try {
        await frameChecks(o.page, route.path);
        const m = await o.page.evaluate(() => {
          const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
          const vis = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
          const root = document.querySelector('[data-ds-page="season-year"]');
          if (!root) return null;
          const round = /^(ladder after )?round\s*\d+\b/i;
          const headings: Array<Record<string, unknown>> = [];
          for (const el of Array.from(root.querySelectorAll('h1, h2, h3, h4, h5, h6, summary'))) {
            const isSummary = el.tagName === 'SUMMARY';
            if (isSummary && el.querySelector('h1, h2, h3, h4, h5, h6')) continue;
            const text = clean(el.textContent);
            if (!round.test(text)) continue;
            const summary = isSummary ? el : el.closest('summary');
            const cs = getComputedStyle(el);
            headings.push({
              tag: el.tagName.toLowerCase(), text, visible: vis(el), fontSize: parseFloat(cs.fontSize), fontFamily: cs.fontFamily,
              height: el.getBoundingClientRect().height, summaryHeight: summary ? summary.getBoundingClientRect().height : null,
              open: el.closest('details')?.open ?? null,
            });
          }
          const section = Array.from(root.querySelectorAll('h2')).find((el) => vis(el) && !round.test(clean(el.textContent)));
          return {
            headings,
            sectionText: section ? clean(section.textContent) : null,
            sectionFontSize: section ? parseFloat(getComputedStyle(section).fontSize) : null,
            innerHeight: window.innerHeight,
          };
        });
        expect(m, 'a [data-ds-page="season-year"] root on /seasons/1964').not.toBeNull();
        const cap = Math.floor(0.15 * m!.innerHeight);
        expect.soft(m!.headings.length, 'round disclosure headings found').toBeGreaterThan(0);
        expect.soft(m!.sectionFontSize, 'a section-heading h2 outside the round disclosures to compare with').not.toBeNull();
        for (const h of m!.headings) {
          const label = `"${String(h.text)}"`;
          expect.soft(h.visible, `E9 ${label}: the heading has a box`).toBe(true);
          if (m!.sectionFontSize !== null) {
            expect.soft(Number(h.fontSize) <= m!.sectionFontSize + 0.01, `E9 ${label}: font ${String(h.fontSize)}px is no larger than the h2 section heading ${String(m!.sectionFontSize)}px`).toBe(true);
          }
          expect.soft(Number(h.height) <= cap, `E9 ${label}: heading box ${String(h.height)}px is at most ${cap}px (15% of ${m!.innerHeight}px)`).toBe(true);
        }
        record('e9', 'round-headings-390', { ...m, capPx: cap });
        await snap(o, { name: route.name, theme: 'light', state: 'e9-round-headings' }, { path: route.path });
      } finally {
        await o.page.close();
      }
    });
  }

  /** Consent unanswered: banner placement frame only (plan 8.4). */
  async function bannerPass(browser: Browser): Promise<void> {
    const route = { name: 'season-1964', path: '/seasons/1964', expect: 200 };
    await withCtx(browser, 'light', async (ctx) => {
      const o = await open(ctx, route, false);
      try {
        await frameChecks(o.page, route.path);
        const shown = await d.waitForConsentBanner(o.page, 'unanswered');
        expect(shown, `${route.path}: the consent banner shows when consent is unanswered`).toBe(true);
        const placement = await d.expectConsentBannerPlacement(o.page, design, `${design} at ${d.viewport().width} ${route.path} light`);
        await snap(o, { name: route.name, theme: 'light', state: 'consent-unanswered' }, { path: route.path, consentBannerShown: shown, bannerPlacement: placement });
        record('banner', `${route.name}-light`, { shown, placement });
      } finally {
        await o.page.close();
      }
    }, 'unanswered');
  }

  return { routesPass, anchorPass, statesPass, scrollPass, classicPass, parityPass, e9Pass, bannerPass };
}

export function registerP3(d: P3Deps): void {
  test.describe('site design capture P3 (ISSUE-388)', () => {
    if (process.env.AFLDB_E2E_P3 !== '1') {
      test('[p3] passes need AFLDB_E2E_P3=1', async () => {
        test.skip(true, 'AFLDB_E2E_P3 is not 1');
      });
      return;
    }
    const design = readDesignName();
    const consent = readConsentMode();
    const run = createRun(d, design, consent);
    const tag = `[p3:${design}] `;
    const designOnly = () => test.skip(design === 'classic', 'AFLDB_E2E_DESIGN is classic: this pass needs a design build');
    const declinedOnly = () => test.skip(consent === 'unanswered', 'AFLDB_E2E_CONSENT=unanswered: this pass runs the banner test only');
    const onlyWidths = (...widths: number[]) => test.skip(!widths.includes(d.viewport().width), `captured at ${widths.join(' and ')} only`);

    for (const theme of THEMES) {
      test(`${tag}routes, stored ${theme}: frames and E3 checks`, async ({ browser }) => {
        designOnly();
        declinedOnly();
        await run.routesPass(browser, theme);
      });
    }

    test(`${tag}E3 anchor /seasons/1964#round-5 is in view`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      await run.anchorPass(browser);
    });

    test(`${tag}states: opponent selector, compare, empty filters`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      await run.statesPass(browser);
    });

    test(`${tag}E5 wide tables after a horizontal scroll (390)`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      onlyWidths(390);
      await run.scrollPass(browser);
    });

    test(`${tag}E4 and E6 club names, not-recorded cells, row order and Brownlow equal Classic`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      const width = d.viewport().width;
      test.skip(width === 834 || (width === 390 && design === 'stats-desk'), 'runs at 1440 (390 too for footy-record and club-archive, whose phone tables hold every column), as P2');
      await run.parityPass(browser);
    });

    test(`${tag}E9 Club Archive round headings in the heading scale (390)`, async ({ browser }) => {
      test.skip(design !== 'club-archive', 'Club Archive only (V-3)');
      declinedOnly();
      onlyWidths(390);
      await run.e9Pass(browser);
    });

    test(`${tag}consent unanswered: banner placement on /seasons/1964`, async ({ browser }) => {
      designOnly();
      test.skip(consent !== 'unanswered', 'AFLDB_E2E_CONSENT is not unanswered: the banner pass is the one unanswered pass per design');
      onlyWidths(1440, 390);
      await run.bannerPass(browser);
    });

    test(`${tag}classic tables of the E4/E6 instances read for the design comparison`, async ({ browser }) => {
      test.skip(design !== 'classic', 'AFLDB_E2E_DESIGN is not classic');
      onlyWidths(1440);
      await run.classicPass(browser);
    });
  });
}
