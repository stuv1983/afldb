// tests | Playwright P4 capture passes for ISSUE-388 site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type Request as PwRequest } from '@playwright/test';

import type { Consent, Theme } from './site-design-capture-p3';
import { openAllDetails } from './site-design-capture-p3-tables';
import { createChecks, type P4Deps, type RouteIn } from './site-design-capture-p4-checks';
import { p4PathId, profilePageId } from './site-design-capture-p4-tables';

/**
 * AFLDB-ISSUE-388 P4 passes (plan P4 sections 6, 8 E3-E6 and E9, 10, 15; launch review 3.2 and 3.3). Registered by `registerP4`
 * from site-design-capture.spec.ts (the single Playwright entry), after `registerP3`; the spec hands over the helpers it owns
 * (the same set as P3, so `P4Deps` is `P3Deps`) because a test file cannot be imported back. Opt-in: nothing runs, and one
 * skipped placeholder is listed, unless AFLDB_E2E_P4=1. Run against a loopback build with `--no-deps --grep "\[p4:"`; for the
 * Classic candidate (AFLDB_E2E_DESIGN=classic) with `--grep "\[p[234]:classic"` (writes the `p4` section of the Classic file).
 *
 *   AFLDB_E2E_P4=1                   turns the P4 passes on (the kit also exports AFLDB_E2E_P2=1 and _P3=1; their titles are `[p2:` `[p3:`)
 *   AFLDB_E2E_DESIGN                 footy-record | stats-desk | club-archive | classic (required)
 *   AFLDB_E2E_CONSENT                declined (default here: plan 6) | unanswered. unanswered runs ONLY the banner test
 *   AFLDB_E2E_CLASSIC_NR_FILE        classic: gets a `p4` section merged in (the P2 and P3 keys are kept); design: read for E4-E6
 *   AFLDB_E2E_CAPTURE_ROUTES         the route list. `routes.cjs capture p4 <design>` for the framed passes (the fourteen P4 routes'
 *                                    instances); `capture p4-profile <design>` for the profile passes; `all` for the Classic pass
 *   AFLDB_E2E_RUN_TAG                every request must carry it (kit: afldb-issue388-p4)
 *
 * Classic file ordering: the P2 Classic test REWRITES the whole file, `[p3:classic]` then `[p4:classic]` merge their key into it, so
 * all three must run in one invocation in this order (the spec registers P4 last), or the P3 and P4 keys of the earlier run are lost.
 *
 * Outputs under AFLDB_E2E_EVIDENCE_DIR (<d> design, <w> viewport width):
 *   images/p4/<d>/<name>__<w>x<h>__<light|dark>[__<state>].png (+ region and row shots)
 *   capture-meta.p4.<d>.<w>.json   per frame: status, overflow, hydration verdict, request tag summary, console errors
 *   p4-checks.<d>.<w>.json         sections frames, e3-open, anchors, filters, states, e5-scroll, parity, e4, e4-cross, e9, profile, banner
 * Assertions are soft, so a failing frame still produces evidence and the remaining frames run. No test navigates to /search.
 */

type Probe = { errors: string[]; hydration: string[]; healthFrom: number };

const THEMES: readonly Theme[] = ['light', 'dark'];
const DESIGNS = ['footy-record', 'stats-desk', 'club-archive'];
const ALL_WIDTHS = [1440, 834, 390];

/** The instances the named checks use when the route list does not name them (plan 5). */
const P4_NAMED: Record<string, string> = {
  'record-most-goals-empty': '/records/most-goals?q=zzzzqx',
  'records-first-kick-goal': '/records/first-kick-goal',
  'records-first-kick-goal-empty': '/records/first-kick-goal?q=zzzzqx',
  'award-rising-star-empty': '/awards/rising-star?q=zzzzqx',
  'brownlow-index-leaders-empty': '/brownlow?lq=zzzzqx',
  'brownlow-index-winners-empty': '/brownlow?q=zzzzqx',
  'hall-of-fame-empty': '/hall-of-fame?q=zzzzqx',
  'brownlow-2003': '/brownlow/2003',
  'brownlow-2026': '/brownlow/2026',
  'award-season-rising-star-2013': '/awards/rising-star/2013',
};
/** Declared states (plan 6): route name to the state label of the frame. */
const DECLARED_STATES: Array<[string, string]> = [
  ['record-most-goals-empty', 'empty-filter'], ['records-first-kick-goal-empty', 'empty-filter'], ['award-rising-star-empty', 'empty-filter'],
  ['brownlow-index-leaders-empty', 'empty-filter'], ['brownlow-index-winners-empty', 'empty-filter'], ['hall-of-fame-empty', 'empty-filter'],
  ['brownlow-2003', 'shared-count'], ['brownlow-2026', 'recorded-ineligible'], ['award-season-rising-star-2013', 'nominations-nr'],
];
/** Artefact 3.2 (R9-388-04): the ids each route keeps in every design. */
const ANCHOR_IDS: Array<[string, string[]]> = [
  ['/brownlow', ['brownlow-leaders', 'brownlow-winners', 'multiple-winners', 'leaders', 'winners', 'multiple']],
  ['/records/most-goals', ['records']],
  ['/records/first-kick-goal', ['players', 'by-club', 'by-decade']],
  ['/records/after-the-siren', ['most-attempts', 'most-goals']],
  ['/records/coaches', ['most-games', 'best-win-pct']],
  ['/records/family', ['families']],
  ['/records/father-son', ['father-son']],
  ['/awards/rising-star', ['winners']],
];
const FILTER_ROUTES = ['/records/most-goals', '/records/first-kick-goal', '/awards/rising-star'];
/** The one consent-unanswered route per design (plan 6): an accepted Brownlow year (P4-I-14), never the current season. */
const BANNER_ROUTE = { name: 'brownlow-2003', path: '/brownlow/2003', expect: 200 };

function readDesignName(): string {
  const raw = process.env.AFLDB_E2E_DESIGN;
  if (raw === 'classic') return 'classic';
  if (!raw || !DESIGNS.includes(raw)) throw new Error(`AFLDB_E2E_DESIGN is required with AFLDB_E2E_P4=1 (${DESIGNS.join(', ')} or classic), got "${raw ?? ''}"`);
  return raw;
}

function readConsentMode(): Consent {
  const raw = process.env.AFLDB_E2E_CONSENT ?? 'declined';
  if (raw !== 'declined' && raw !== 'unanswered') throw new Error(`AFLDB_E2E_CONSENT must be declined or unanswered (got "${raw}")`);
  return raw;
}

function createRun(d: P4Deps, design: string, consent: Consent) {
  const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const baseURL = (): string => test.info().project.use.baseURL ?? '';
  const asideOf = (text: string | null | undefined): string | null => /\(AFLDB Round \d+\)/.exec(text ?? '')?.[0] ?? null;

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
    d.mergeJson(`p4-checks.${design}.${d.viewport().width}.json`, (json) => {
      const sec = (json[section] ?? {}) as Record<string, unknown>;
      sec[key] = value;
      json[section] = sec;
    });
  }

  /** The P4 instances the route list names (framed routes; 404 instances included, redirects are never given to the spec). */
  const p4Routes = (): RouteIn[] => d.readRoutes().filter((r) => r.audience === 'public' && p4PathId(r.path) !== null);
  /** The p4-profile group: P4-I-1 (d) states, the cross-route player, the P4-I-15 control, the R9-388-11 recaptures. */
  const profileRoutes = (): RouteIn[] => d.readRoutes()
    .filter((r) => r.audience === 'public' && /^(profile|control|recapture)-/.test(r.name) && profilePageId(r.path) !== null);
  const widthOk = (r: RouteIn): boolean => (r.widths ?? ALL_WIDTHS).includes(d.viewport().width);
  const routeNamed = (name: string): RouteIn => p4Routes().find((r) => r.name === name) ?? { name, path: P4_NAMED[name], audience: 'public', expect: 200 };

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

  type Open = { page: Page; probe: Probe; reqs: PwRequest[]; status: number };

  async function open(ctx: BrowserContext, route: { path: string; expect: number }): Promise<Open> {
    const page = await ctx.newPage();
    const probe = d.watch(page);
    const reqs: PwRequest[] = [];
    page.on('request', (r) => reqs.push(r));
    const response = await page.goto(route.path, { waitUntil: 'load' });
    const status = response?.status() ?? 0;
    expect.soft(status, `${route.path} status`).toBe(route.expect);
    await d.settle(page);
    await d.waitForConsentBanner(page, consent);
    return { page, probe, reqs, status };
  }

  /** The frame's structural expectations (E3, E5 (c)): wrapper, page-body witness (absent on a 404), one h1, one visible CA trail. */
  async function frameChecks(page: Page, path: string, expectStatus: number): Promise<void> {
    const label = `${path} [p4:${design}]`;
    const pageId = p4PathId(path) ?? profilePageId(path);
    const ok = expectStatus === 200;
    await expect.soft(page.locator('[data-preview-banner]'), `${label} banner`).toHaveCount(0);
    await expect.soft(page.locator(`[data-site-design="${design}"]`), `${label} wrapper`).toHaveCount(1);
    await expect.soft(page.locator('[data-site-design]'), `${label} any wrapper`).toHaveCount(1);
    await expect.soft(page.locator('.site-design'), `${label} .site-design`).toHaveCount(1);
    if (ok && pageId) {
      await expect.soft(page.locator('[data-ds-page]'), `${label} page-body witnesses`).toHaveCount(1);
      await expect.soft(page.locator(`[data-ds-page="${pageId}"]`), `${label} page-body witness ${pageId}`).toHaveCount(1);
      await expect.soft(page.locator('h1'), `${label} exactly one h1`).toHaveCount(1);
    } else if (pageId) {
      await expect.soft(page.locator(`[data-ds-page="${pageId}"]`), `${label} status ${expectStatus} inside the design frame: no ${pageId} body witness (E5 (c))`).toHaveCount(0);
    }
    if (design === 'club-archive') {
      const trails = await page.evaluate(() => {
        const found = new Set<Element>();
        document.querySelectorAll('[data-ds-trail], nav[aria-label="Breadcrumb"], nav.breadcrumbs').forEach((el) => found.add(el));
        return Array.from(found)
          .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
          .map((el) => el.getAttribute('aria-label') ?? el.className);
      });
      const msg = `${label}: ${ok ? 'exactly one' : 'at most one'} visible trail (R7-388-11): ${JSON.stringify(trails)}`;
      if (ok) expect.soft(trails.length, msg).toBe(1);
      else expect.soft(trails.length <= 1, msg).toBe(true);
    }
  }

  type Shot = { name: string; theme: Theme; state?: string; full?: boolean };

  /** Screenshot, E3 hygiene numbers, request tags and meta for the page as it stands. */
  async function snap(o: Open, shot: Shot, extra: Record<string, unknown> = {}): Promise<void> {
    const vp = d.viewport();
    const dir = d.evidenceDir();
    const key = `${shot.name}__${vp.width}x${vp.height}__${shot.theme}${shot.state ? `__${shot.state}` : ''}`;
    const image = join('images', 'p4', design, `${key}.png`);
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
    await page.screenshot({ path: join(dir, image), fullPage: shot.full !== false, animations: 'disabled', caret: 'hide' });
    d.mergeJson(`capture-meta.p4.${design}.${vp.width}.json`, (json) => {
      json.viewport = vp;
      json.design = design;
      json.consent = consent;
      json.aborted = { count: d.aborted.length, hosts: [...new Set(d.aborted)].sort() };
      json.idleTimeouts = d.idleTimeouts();
      const captures = (json.captures ?? {}) as Record<string, unknown>;
      captures[`${key}.png`] = { status: o.status, at: new Date().toISOString(), overflow, hydration: verdict, pageErrors, requests, consoleErrors: probe.errors, ...extra };
      json.captures = captures;
    });
  }

  /** A shot of one element (a row, a tile) beside the frame; null when the page has no such element (a declared "no instance"). */
  async function elementShot(target: Locator, name: string, state: string): Promise<string | null> {
    try {
      if ((await target.count()) === 0) return null;
      await target.scrollIntoViewIfNeeded({ timeout: 5_000 });
      const vp = d.viewport();
      const file = join('images', 'p4', design, `${name}__${vp.width}x${vp.height}__light__${state}.png`);
      mkdirSync(join(d.evidenceDir(), dirname(file)), { recursive: true });
      await target.screenshot({ path: join(d.evidenceDir(), file), animations: 'disabled', caret: 'hide', timeout: 10_000 });
      return file;
    } catch {
      return null;
    }
  }

  /** After the frame: open every disclosure (closed ones hide overflow) and read E3 overflow. */
  async function afterOpen(page: Page, route: { name: string }, theme: Theme): Promise<void> {
    const key = `${route.name}-${theme}`;
    const opened = await openAllDetails(page);
    const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    expect.soft(overflow.scrollWidth <= overflow.innerWidth, `${key}: page-level horizontal scroll with every disclosure open (${JSON.stringify(overflow)})`).toBe(true);
    record('e3-open', key, { opened, overflow });
  }

  async function frame(o: Open, route: RouteIn | { name: string; path: string; expect: number }, theme: Theme, state?: string, extra: Record<string, unknown> = {}): Promise<void> {
    await frameChecks(o.page, route.path, route.expect);
    await snap(o, { name: route.name, theme, state }, { path: route.path, ...extra });
    await afterOpen(o.page, route, theme);
    record('frames', `${route.name}-${theme}${state ? `-${state}` : ''}`, { path: route.path, status: o.status });
  }

  // --- E3 frames ---------------------------------------------------------------------------------------------------

  async function framesPass(browser: Browser, theme: Theme, routes: () => RouteIn[]): Promise<void> {
    expect(process.env.AFLDB_E2E_RUN_TAG, 'AFLDB_E2E_RUN_TAG must be set so every request carries the run tag').toBeTruthy();
    const list = routes().filter(widthOk);
    expect(list.length, 'the route list names no instance for this pass at this width').toBeGreaterThan(0);
    const abortedBefore = d.aborted.length;
    await withCtx(browser, theme, async (ctx) => {
      for (const route of list) {
        const o = await open(ctx, route);
        try {
          // A route-level 404 (notFound() in the page) answers with the framework error shell, whose <html> never runs the
          // pre-paint theme script: Classic base does the same (S4a, 11 Dec 2026), so only a 200 frame asserts the stored theme.
          const dataTheme = await o.page.evaluate(() => document.documentElement.dataset.theme ?? null);
          if (route.expect === 200) expect.soft(dataTheme, `${route.path} <html data-theme>`).toBe(theme);
          else record('frames', `${route.name}-${theme}-data-theme`, { path: route.path, expect: route.expect, dataTheme });
          await frame(o, route, theme);
        } finally {
          await o.page.close();
        }
      }
    });
    expect.soft(d.aborted.length - abortedBefore, 'no request left loopback during this pass').toBe(0);
  }

  async function inView(page: Page, id: string) {
    const read = () => page.evaluate((target) => {
      const el = document.getElementById(target);
      if (!el) return { present: false, inView: false, top: 0, bottom: 0, innerHeight: window.innerHeight, scrollY: window.scrollY };
      const r = el.getBoundingClientRect();
      return { present: true, inView: r.height > 0 && r.bottom > 0 && r.top < window.innerHeight, top: r.top, bottom: r.bottom, innerHeight: window.innerHeight, scrollY: window.scrollY };
    }, id);
    let got = await read();
    for (let i = 0; i < 10 && !(got.present && got.inView); i += 1) {
      await page.waitForTimeout(500);
      got = await read();
    }
    return got;
  }

  /** E3 / R9-388-04: every artefact 3.2 id is present on its route, and `/brownlow#brownlow-winners` lands with the target in view. */
  async function anchorPass(browser: Browser): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      for (const [path, ids] of ANCHOR_IDS) {
        const o = await open(ctx, { path, expect: 200 });
        try {
          const missing = await o.page.evaluate((list) => list.filter((id) => document.getElementById(id) === null), ids);
          expect.soft(missing, `${path} [p4:${design}]: artefact 3.2 ids present in the design`).toEqual([]);
          record('anchors', path, { ids, missing });
        } finally {
          await o.page.close();
        }
      }
      const path = '/brownlow#brownlow-winners';
      const o = await open(ctx, { path, expect: 200 });
      try {
        const got = await inView(o.page, 'brownlow-winners');
        expect.soft(got.present, `${path}: the target exists`).toBe(true);
        expect.soft(got.inView, `${path}: the target is in the viewport ${JSON.stringify(got)}`).toBe(true);
        await frameChecks(o.page, path, 200);
        await snap(o, { name: 'brownlow-index', theme: 'light', state: 'anchor-brownlow-winners', full: false }, { path, anchor: got });
        record('anchors', 'brownlow-winners-in-view', got);
      } finally {
        await o.page.close();
      }
    });
  }

  // --- R9-388-04: filter submission ---------------------------------------------------------------------------------

  // Only a table filter form (its action names a fragment): the header's site search is also a GET form with a search
  // input named `q`, and it comes first in the document.
  const filterForm = (page: Page, field: string): Locator => page.locator('form[method="get"][action*="#"]:visible')
    .filter({ has: page.locator(`input[type="search"][name="${field}"]`) }).first();
  const controls = (form: Locator): Promise<Record<string, string>> => form.evaluate((el) => {
    const out: Record<string, string> = {};
    for (const c of Array.from(el.querySelectorAll('input, select'))) {
      const i = c as HTMLInputElement | HTMLSelectElement;
      if (i.type === 'hidden' || i.type === 'submit' || !i.name || (i instanceof HTMLSelectElement && i.multiple)) continue;
      out[i.name] = i.value;
    }
    return out;
  });

  /** Fill the form's search field, submit it, and wait for the GET navigation that carries the term. Returns the form's declared fragment. */
  async function submitFilter(page: Page, form: Locator, term: string): Promise<{ name: string; fragment: string }> {
    const field = form.locator('input[type="search"]').first();
    const name = (await field.getAttribute('name')) ?? '';
    const action = (await form.getAttribute('action')) ?? '';
    await field.fill(term);
    await Promise.all([
      page.waitForURL((u) => u.searchParams.get(name) === term, { timeout: 30_000 }),
      form.locator('button[type="submit"]').first().click(),
    ]);
    await page.waitForLoadState('load');
    await d.settle(page);
    return { name, fragment: action.includes('#') ? action.slice(action.indexOf('#') + 1) : '' };
  }

  async function filterPass(browser: Browser): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      for (const path of FILTER_ROUTES) {
        const o = await open(ctx, { path, expect: 200 });
        try {
          await openAllDetails(o.page);
          const form = o.page.locator('form[method="get"][action*="#"]:visible').filter({ has: o.page.locator('input[type="search"]') }).first();
          expect.soft(await form.count(), `${path} [p4:${design}]: a filter form with a fragment action is visible`).toBe(1);
          if ((await form.count()) === 0) continue;
          const { name, fragment } = await submitFilter(o.page, form, 'an');
          const url = new URL(o.page.url());
          expect.soft(fragment, `${path}: the form's action names a fragment`).not.toBe('');
          expect.soft(url.hash, `${path}: the URL after ${name}=an keeps the form's fragment`).toBe(`#${fragment}`);
          const got = await inView(o.page, fragment);
          expect.soft(got.present, `${path}: the #${fragment} target exists`).toBe(true);
          expect.soft(got.inView, `${path}: the #${fragment} target is in view ${JSON.stringify(got)}`).toBe(true);
          expect.soft(d.hydrationVerdict(o.probe).failed, `${path} after the filter: hydration`).toBe(false);
          record('filters', path, { field: name, url: `${url.pathname}${url.search}${url.hash}`, target: got });
        } finally {
          await o.page.close();
        }
      }
      // /brownlow: two forms on one URL; each carries the other's applied values (plan 15.1, P4-I-3).
      const o = await open(ctx, { path: '/brownlow?club=collingwood', expect: 200 });
      try {
        await openAllDetails(o.page);
        const winnersBefore = await controls(filterForm(o.page, 'q'));
        expect.soft(winnersBefore.club, 'the winners form shows the applied club before the leaders form is submitted').toBe('collingwood');
        const first = await submitFilter(o.page, filterForm(o.page, 'lq'), 'an');
        let url = new URL(o.page.url());
        expect.soft([url.searchParams.get('club'), url.searchParams.get('lq'), url.hash], '/brownlow leaders submit: club carried, lq applied, #leaders').toEqual(['collingwood', 'an', '#leaders']);
        await openAllDetails(o.page);
        const winnersAfter = await controls(filterForm(o.page, 'q'));
        expect.soft(winnersAfter, 'the winners form values survive the leaders submission').toEqual(winnersBefore);
        const leadersLanded = await inView(o.page, 'leaders');
        expect.soft(leadersLanded.present && leadersLanded.inView, `#leaders is in view ${JSON.stringify(leadersLanded)}`).toBe(true);

        const leadersBefore = await controls(filterForm(o.page, 'lq'));
        expect.soft(leadersBefore.lq, 'the leaders form shows lq=an').toBe('an');
        const second = await submitFilter(o.page, filterForm(o.page, 'q'), 'an');
        url = new URL(o.page.url());
        expect.soft([url.searchParams.get('club'), url.searchParams.get('lq'), url.searchParams.get('q'), url.hash], '/brownlow winners submit: club and lq carried, q applied, #winners').toEqual(['collingwood', 'an', 'an', '#winners']);
        await openAllDetails(o.page);
        const leadersAfter = await controls(filterForm(o.page, 'lq'));
        expect.soft(leadersAfter, 'the leaders form values survive the winners submission').toEqual(leadersBefore);
        const winnersLanded = await inView(o.page, 'winners');
        expect.soft(winnersLanded.present && winnersLanded.inView, `#winners is in view ${JSON.stringify(winnersLanded)}`).toBe(true);
        expect.soft(d.hydrationVerdict(o.probe).failed, '/brownlow after both filters: hydration').toBe(false);
        record('filters', '/brownlow', { first, second, winnersBefore, winnersAfter, leadersBefore, leadersAfter, leadersLanded, winnersLanded });
      } finally {
        await o.page.close();
      }
    });
  }

  // --- declared states -----------------------------------------------------------------------------------------------

  async function statesPass(browser: Browser): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      for (const [name, state] of DECLARED_STATES) {
        const route = routeNamed(name);
        if (!widthOk(route)) continue;
        const o = await open(ctx, route);
        try {
          await frame(o, route, 'light', state, { declaredState: state });
          const page = o.page;
          const body = (await page.locator('[data-ds-page]').first().textContent().catch(() => '')) ?? '';
          const found: Record<string, unknown> = { visibleRows: await page.locator('[data-ds-row]:visible').count() };
          if (state === 'shared-count') {
            found.shared = /Shared by/i.test(body);
            expect.soft(found.shared, `${name}: the 2003 subtitle reads "Shared by" (Classic's words)`).toBe(true);
          } else if (state === 'recorded-ineligible') {
            const row = page.locator('[data-ds-table="vote-count"] [data-ds-row]').filter({ hasText: /Recorded ineligible/i }).first();
            found.recordedIneligible = (await row.count()) > 0;
            expect.soft(found.recordedIneligible, `${name}: a "Recorded ineligible" row shows`).toBe(true);
            found.rowShot = await elementShot(row, name, 'row-recorded-ineligible');
          } else if (state === 'nominations-nr') {
            const marked = page.locator('[data-ds-table="nominations"] [data-not-recorded]');
            found.nrCells = await marked.count();
            expect.soft(found.nrCells as number, `${name}: Rising Star nominations show not-recorded cells`).toBeGreaterThan(0);
            found.rowShot = await elementShot(page.locator('[data-ds-table="nominations"] [data-ds-row]').filter({ has: marked }).first(), name, 'row-nr');
          }
          record('states', name, found);
        } finally {
          await o.page.close();
        }
      }
      const fkg = routeNamed('records-first-kick-goal');
      if (!widthOk(fkg)) return;
      const o = await open(ctx, fkg);
      try {
        await openAllDetails(o.page);
        const rows = o.page.locator('[data-ds-table="players"] [data-ds-row]:visible');
        const withAside = rows.filter({ hasText: /AFLDB Round/ });
        const without = rows.filter({ hasNotText: /AFLDB Round/ });
        const found = {
          rows: await rows.count(), withAside: await withAside.count(), without: await without.count(),
          asideShot: await elementShot(withAside.first(), fkg.name, 'row-with-aside'),
          noAsideShot: await elementShot(without.first(), fkg.name, 'row-without-aside'),
          tilesShot: await elementShot(o.page.locator('[data-ds-table="highlights"]:visible').first(), fkg.name, 'highlight-tiles'),
        };
        expect.soft(found.rows, 'first-kick-goal: the list has rows').toBeGreaterThan(0);
        record('states', 'first-kick-goal-asides', found.withAside === 0 ? { ...found, note: 'no instance: no list row carries an aside (declared, not a failure)' } : found);
      } finally {
        await o.page.close();
      }
    });
  }

  /** E5 at 390: each wide table's `[data-ds-scroll]` region scrolled to its far edge, a region shot each, one frame per route. */
  async function scrollPass(browser: Browser): Promise<void> {
    const vp = d.viewport();
    const dir = d.evidenceDir();
    await withCtx(browser, 'light', async (ctx) => {
      for (const route of p4Routes()) {
        if (route.expect !== 200 || !widthOk(route)) continue;
        const o = await open(ctx, route);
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
            const file = join('images', 'p4', design, `${route.name}__${vp.width}x${vp.height}__light__scrolled-${slug(table)}-${n}.png`);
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


  /** Consent unanswered: banner placement frame only (plan 6). */
  async function bannerPass(browser: Browser): Promise<void> {
    await withCtx(browser, 'light', async (ctx) => {
      const o = await open(ctx, BANNER_ROUTE);
      try {
        await frameChecks(o.page, BANNER_ROUTE.path, 200);
        const shown = await d.waitForConsentBanner(o.page, 'unanswered');
        expect(shown, `${BANNER_ROUTE.path}: the consent banner shows when consent is unanswered`).toBe(true);
        const placement = await d.expectConsentBannerPlacement(o.page, design, `${design} at ${d.viewport().width} ${BANNER_ROUTE.path} light`);
        await snap(o, { name: BANNER_ROUTE.name, theme: 'light', state: 'consent-unanswered' }, { path: BANNER_ROUTE.path, consentBannerShown: shown, bannerPlacement: placement });
        record('banner', `${BANNER_ROUTE.name}-light`, { shown, placement });
      } finally {
        await o.page.close();
      }
    }, 'unanswered');
  }

  // The passes that compare a design with Classic or measure layout live in site-design-capture-p4-checks.ts.
  const checks = createChecks({ d, design, withCtx, open, record, p4Routes, widthOk, asideOf });
  return { p4Routes, profileRoutes, framesPass, anchorPass, filterPass, statesPass, scrollPass, bannerPass, ...checks };
}

export function registerP4(d: P4Deps): void {
  test.describe('site design capture P4 (ISSUE-388)', () => {
    if (process.env.AFLDB_E2E_P4 !== '1') {
      test('[p4] passes need AFLDB_E2E_P4=1', async () => {
        test.skip(true, 'AFLDB_E2E_P4 is not 1');
      });
      return;
    }
    const design = readDesignName();
    const consent = readConsentMode();
    const run = createRun(d, design, consent);
    const tag = `[p4:${design}] `;
    const designOnly = () => test.skip(design === 'classic', 'AFLDB_E2E_DESIGN is classic: this pass needs a design build');
    const declinedOnly = () => test.skip(consent === 'unanswered', 'AFLDB_E2E_CONSENT=unanswered: this pass runs the banner test only');
    const onlyWidths = (...widths: number[]) => test.skip(!widths.includes(d.viewport().width), `captured at ${widths.join(' and ')} only`);
    /** 1440 always, 390 for footy-record and club-archive (their phone tables hold every column), never 834: as P2 and P3. */
    const parityWidths = () => {
      const width = d.viewport().width;
      test.skip(width === 834 || (width === 390 && design === 'stats-desk'), 'runs at 1440 (390 too for footy-record and club-archive, whose phone tables hold every column), as P2 and P3');
    };
    const profilesOnly = () => test.skip(run.profileRoutes().length === 0, 'the route list holds no p4-profile instance (run.sh pw-profile gives it)');

    for (const theme of THEMES) {
      test(`${tag}routes, stored ${theme}: frames and E3 checks`, async ({ browser }) => {
        designOnly();
        declinedOnly();
        test.skip(run.p4Routes().length === 0, 'the route list holds no P4 instance (run.sh pw-live gives it)');
        await run.framesPass(browser, theme, run.p4Routes);
      });
    }

    test(`${tag}E3 anchors: artefact 3.2 ids present, /brownlow#brownlow-winners in view`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      await run.anchorPass(browser);
    });

    test(`${tag}R9-388-04 filters land on their fragment, /brownlow carries the other form`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      await run.filterPass(browser);
    });

    test(`${tag}states: empty filters, Brownlow 2003 and 2026, nominations n/r, first-kick-goal asides`, async ({ browser }) => {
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

    test(`${tag}E4-E6 cells, Brownlow and text, row order, links and notices equal Classic`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      parityWidths();
      await run.parityPass(browser);
    });

    test(`${tag}E4 round asides equal Classic per row`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      parityWidths();
      await run.e4Pass(browser);
    });

    test(`${tag}E4 cross-route aside: first-kick-goal row equals the profile honour`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      onlyWidths(1440);
      await run.crossRoutePass(browser);
    });

    test(`${tag}E9 layout fit: scroll regions, figcaptions, placeholders`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      await run.layoutPass(browser);
    });

    for (const theme of THEMES) {
      test(`${tag}profile frames, stored ${theme}: P4-I-1 (d) states, control, recaptures`, async ({ browser }) => {
        designOnly();
        declinedOnly();
        profilesOnly();
        await run.framesPass(browser, theme, run.profileRoutes);
      });
    }

    test(`${tag}profile Brownlow cells equal Classic (P4-I-1 (d))`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      profilesOnly();
      parityWidths();
      await run.profileBrownlowPass(browser);
    });

    test(`${tag}consent unanswered: banner placement on ${BANNER_ROUTE.path}`, async ({ browser }) => {
      designOnly();
      test.skip(consent !== 'unanswered', 'AFLDB_E2E_CONSENT is not unanswered: the banner pass is the one unanswered pass per design');
      onlyWidths(1440, 390);
      await run.bannerPass(browser);
    });

    test(`${tag}classic tables of the P4 instances read for the design comparison`, async ({ browser }) => {
      test.skip(design !== 'classic', 'AFLDB_E2E_DESIGN is not classic');
      onlyWidths(1440);
      await run.classicPass(browser);
    });
  });
}
