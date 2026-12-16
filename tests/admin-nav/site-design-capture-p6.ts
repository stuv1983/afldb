// tests | Playwright P6 capture passes for ISSUE-388 site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import { expect, test, type Browser, type BrowserContext, type Page, type Request as PwRequest, type Response as PwResponse } from '@playwright/test';

import type { Consent, P3Deps, Theme } from './site-design-capture-p3';
import { openAllDetails } from './site-design-capture-p3-tables';
import { P4_KEYS, compareP4, readDesignP4, readLayout } from './site-design-capture-p4-tables';
import { firstDiff, loadKit, measurePlaceholders, placeholderMarginProblems, readConfiguredPlaceholders, readRegionHandles, type KitTarget } from './site-design-capture-p5-tables';
import {
  AFLW_NAV_HREFS, AFL_ONLY_NAV_HREFS, clipRead, compareP6, contrastRatio, isAflwPath, mensTokensIn, navRead, P6_KEYS, readDesignColumns, readPixels, reduceClassicP6,
  identityRead, regionGeom, styleRead, type ClassicNotFound, type ClassicP6, type ClassicP6File, type P6Route, type StyleRead,
} from './site-design-capture-p6-tables';

/**
 * AFLDB-ISSUE-388 P6 passes (plan PLAN-issue388-p6-execution.md sections 1, 5 (E3, E5, E6, E9, E10), 6, 10). Registered by `registerP6` from
 * site-design-capture.spec.ts after `registerP5`; the spec hands over the P3 helper set. Opt-in: nothing runs, and one skipped placeholder is
 * listed, unless AFLDB_E2E_P6=1. Run against a loopback build with `--no-deps --grep "\[p6:"`; the Classic candidate (AFLDB_E2E_DESIGN=classic) with
 * `--grep "\[p[2-6]:classic"` (writes the top-level `p6` key of the Classic file; the P2-P5 keys are kept).
 *
 * TELEMETRY (binding, P6-I-13): P6 routes write no nl_search_log row. EVERY browser context here is made by the host kit (`lib-telemetry.cjs` through
 * AFLDB_KIT_DIR): run-tag header, beacon sink, foreign origins blocked, every logging navigation and autocomplete request paced (25 per trailing 60 s per
 * port, 2.5 s apart) and ledgered. The only logging load is the NL no-answer control frame (`P6_CONTROL_NL` of routes.cjs, `/search?q=zzqxv`), two per
 * design pass (1440 and 390); the AFLW SearchBox pass makes four autocomplete requests per project width. No header search form and no feedback form is
 * ever submitted.
 *
 *   AFLDB_E2E_P6=1            turns the P6 passes on (the kit also exports _P2 to _P5; their titles are `[p2:` to `[p5:`)
 *   AFLDB_E2E_DESIGN          footy-record | stats-desk | club-archive | classic (required)
 *   AFLDB_E2E_CONSENT         declined (default) | unanswered. unanswered runs ONLY the banner test
 *   AFLDB_E2E_CLASSIC_NR_FILE classic: gets the `p6` section merged in; a design: read for E5 and E6
 *   AFLDB_E2E_CAPTURE_ROUTES  `routes.cjs capture p6all <design>` for a design (entries carry pageId, absentPageId, states); `all` for Classic
 *   AFLDB_E2E_TELEMETRY_DIR, _PASS_ID, _PLANNED_LOADS, _TARGET_CLASS   the kit's pacer directory, pass id, planned logging loads, loopback | cluster
 *
 * Widths: the 1440 project runs 1440; the 834 project runs 834, 761 and 760; the 390 project runs 390 and 360 (viewports 1440x900, 834x1112, 761x1112,
 * 760x1112, 390x844, 360x780). Outputs under AFLDB_E2E_EVIDENCE_DIR (<d> design, <w> project width):
 *   images/p6/<d>/<name>__<w>x<h>__<light|dark>[__<state>].png       frames, scrolled table regions, system-scheme, listbox and nav-open frames
 *   images/p6/<d>/control/<name>__<w>x<h>__light.png                  R22-388-01 control frames, stable names for the pixel comparison with the same design at 1d819a91
 *   capture-meta.p6.<d>.<w>.json, p6-checks.<d>.<w>.json              per frame meta; sections frames, e9, e5, e6, e10, control, searchbox, tab-order, nav, declared, placeholders
 *   p6-telemetry.<d>.<w>.json                                         the kit's report after each test
 * The E6 error boundary under a fault-injected server is NOT a Playwright test: it is `fault-pilot.cjs` (run.sh phase `fault`), which needs a server whose
 * three database URLs point at a closed port. Assertions are soft, so a failing frame still produces evidence and the remaining frames run.
 */

type Vp = { width: number; height: number };
type Probe = ReturnType<P3Deps['watch']>;
type Open = { page: Page; probe: Probe; reqs: PwRequest[]; status: number; route: P6Route; events: Array<string | null>; healthFrom: number };
type ClassicFile = { p6?: ClassicP6File } & Record<string, unknown>;
type Control = { name: string; path: string; only?: string; state?: { kind: string; q?: string } };

const THEMES: readonly Theme[] = ['light', 'dark'];
const DESIGNS = ['footy-record', 'stats-desk', 'club-archive'];
const HEIGHT: Record<number, number> = { 1440: 900, 834: 1112, 761: 1112, 760: 1112, 390: 844, 360: 780 };
const PROJECT_WIDTHS: Record<number, number[]> = { 1440: [1440], 834: [834, 761, 760], 390: [390, 360] };
const vpOf = (width: number): Vp => ({ width, height: HEIGHT[width] ?? 900 });
const message = (e: unknown): string => (e instanceof Error ? e.message : String(e)).split('\n')[0].slice(0, 200);
const squash = (s: string): string => s.replace(/\s+/g, '');
/** S4a hook fix (F-S3-01 shake-down): `innerText` applies a design's CSS text-transform (FR prints headings in capitals), so whole-text equality with Classic is case-blind. Every character is still compared. */
const squashCi = (s: string): string => squash(s).toLowerCase();
const isAutocomplete = (r: PwResponse): boolean => new URL(r.url()).pathname === '/api/search/autocomplete';
/** R10-388-02: a route-level 404, the unmatched AFLW segment and the error boundary do not apply a stored dark theme (equal to Classic). */
const skipStoredTheme = (r: P6Route): boolean => r.absentPageId !== undefined || r.name === 'aflw-unmatched-segment';
/** The one declared hydration mismatch: `/aflw/<unmatched segment>` (E1-early; logged, never failed). */
const declaredMismatch = (r: P6Route): boolean => r.name === 'aflw-unmatched-segment';
const UNMATCHED_404 = '/afldb-design-check-404';

function kitRoutes(): { P6_CONTROL_NL: Control; P6_CONTROL_FRAMES: Control[] } {
  const dir = process.env.AFLDB_KIT_DIR;
  if (!dir) throw new Error('AFLDB_KIT_DIR is not set: the control frames read P6_CONTROL_NL and P6_CONTROL_FRAMES from the host kit routes.cjs (run.sh exports it)');
  const mod = createRequire(join(dir, 'kit-loader.cjs'))('./routes.cjs') as Record<string, unknown>;
  if (!mod.P6_CONTROL_NL || !Array.isArray(mod.P6_CONTROL_FRAMES)) throw new Error('routes.cjs in the kit does not export P6_CONTROL_NL and P6_CONTROL_FRAMES (P6 S3 kit tool)');
  return { P6_CONTROL_NL: mod.P6_CONTROL_NL as Control, P6_CONTROL_FRAMES: mod.P6_CONTROL_FRAMES as Control[] };
}

function readDesignName(): string {
  const raw = process.env.AFLDB_E2E_DESIGN;
  if (raw === 'classic') return 'classic';
  if (!raw || !DESIGNS.includes(raw)) throw new Error(`AFLDB_E2E_DESIGN is required with AFLDB_E2E_P6=1 (${DESIGNS.join(', ')} or classic), got "${raw ?? ''}"`);
  return raw;
}

function readConsentMode(): Consent {
  const raw = process.env.AFLDB_E2E_CONSENT ?? 'declined';
  if (raw !== 'declined' && raw !== 'unanswered') throw new Error(`AFLDB_E2E_CONSENT must be declined or unanswered (got "${raw}")`);
  return raw;
}

function createRun(d: P3Deps, design: string, consent: Consent) {
  const cls = process.env.AFLDB_E2E_TARGET_CLASS === 'cluster' ? 'cluster' : 'loopback';
  const baseURL = (): string => test.info().project.use.baseURL ?? '';
  const projWidth = (): number => d.viewport().width;
  const kit = loadKit;
  const events = new WeakMap<BrowserContext, Array<string | null>>();
  let tgt: KitTarget | undefined;
  let baseline = { blocked: 0, refused: 0, aborts: 0 };

  function target(): KitTarget {
    if (!tgt) {
      const dir = process.env.AFLDB_E2E_TELEMETRY_DIR;
      expect(dir, 'AFLDB_E2E_TELEMETRY_DIR must be set: every P6 browser context is paced and ledgered by the kit').toBeTruthy();
      expect(process.env.AFLDB_E2E_RUN_TAG, 'AFLDB_E2E_RUN_TAG must equal the kit run tag').toBe(kit().RUN_TAG);
      tgt = kit().makeTarget({ cls, base: baseURL(), build: design, tool: 'capture-p6', telemetryDir: dir, passId: process.env.AFLDB_E2E_PASS_ID ?? null, planned: Number(process.env.AFLDB_E2E_PLANNED_LOADS ?? 0) || 0 });
    }
    return tgt;
  }
  function record(section: string, key: string, value: unknown): void {
    d.mergeJson(`p6-checks.${design}.${projWidth()}.json`, (json) => {
      const sec = (json[section] ?? {}) as Record<string, unknown>;
      sec[key] = value;
      json[section] = sec;
    });
  }

  async function newContext(browser: Browser, theme: Theme | null, o: { mode?: Consent; beta?: boolean; viewport?: Vp; colorScheme?: 'light' | 'dark' } = {}): Promise<BrowserContext> {
    const use = test.info().project.use;
    const base = baseURL();
    expect(base, 'baseURL is not configured').toBeTruthy();
    const ctx = await target().newContext(browser, {
      baseURL: base, viewport: o.viewport ?? use.viewport ?? undefined, userAgent: use.userAgent, deviceScaleFactor: 1, proxy: use.proxy,
      storageState: { cookies: [], origins: [] }, ...(o.colorScheme ? { colorScheme: o.colorScheme } : {}),
    });
    const cookies: Array<{ name: string; value: string; url: string }> = [];
    if ((o.mode ?? consent) === 'declined') cookies.push({ name: 'afldb_consent', value: 'declined', url: base });
    if (o.beta !== false) {
      const secret = process.env.AFLDB_E2E_SESSION_SECRET;
      expect(secret, 'AFLDB_E2E_SESSION_SECRET is not set (needed for the beta cookie)').toBeTruthy();
      cookies.push({ name: 'afldb_beta', value: kit().betaCookie({ AFLDB_SESSION_SECRET: secret ?? '', AFLDB_BETA_EPOCH: process.env.AFLDB_E2E_BETA_EPOCH ?? '1' }), url: base });
    }
    if (cookies.length) await ctx.addCookies(cookies);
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
    return ctx;
  }
  async function withCtx<T>(browser: Browser, theme: Theme | null, fn: (ctx: BrowserContext) => Promise<T>, o: Parameters<typeof newContext>[2] = {}): Promise<T> {
    const ctx = await newContext(browser, theme, o);
    try {
      return await fn(ctx);
    } finally {
      await ctx.close();
    }
  }

  const p6Routes = (): P6Route[] => (d.readRoutes() as P6Route[]).filter((r) => Array.isArray(r.states));
  const routeAt = (path: string): P6Route | undefined => (d.readRoutes() as P6Route[]).find((r) => r.path === path);
  const widthsHere = (): number[] => PROJECT_WIDTHS[projWidth()] ?? [projWidth()];
  const notFoundRoutes = (): P6Route[] => {
    const list = p6Routes().filter((r) => r.expect === 404 && r.absentPageId !== undefined);
    const extra = ['/afldb-design-check-404', '/aflw/zz-not-a-page'].map((p) => routeAt(p) ?? p6Routes().find((r) => r.path === p)).filter((r): r is P6Route => r !== undefined);
    return [...new Map([...list, ...extra].map((r) => [r.path, r])).values()];
  };

  async function open(ctx: BrowserContext, route: P6Route, mode: Consent = consent, suggest = false): Promise<Open> {
    const page = await ctx.newPage();
    const reqs: PwRequest[] = [];
    page.on('request', (r) => reqs.push(r));
    const seen = events.get(ctx) ?? [];
    const o: Open = { page, probe: d.watch(page), reqs, status: 0, route, events: seen, healthFrom: seen.length };
    try {
      // a `/search?q=` page (the NL control frame) makes an autocomplete request on mount: the kit paces and ledgers it, and it is waited for here
      const suggestSeen = suggest ? page.waitForResponse(isAutocomplete, { timeout: 20_000 }).then(() => true, () => false) : Promise.resolve(true);
      const response = await page.goto(route.path, { waitUntil: 'load' });
      o.status = response?.status() ?? 0;
      expect.soft(o.status, `${route.path} status`).toBe(route.expect);
      await d.settle(page);
      await d.waitForConsentBanner(page, mode);
      if (suggest) expect.soft(await suggestSeen, `${route.path}: the autocomplete response arrived`).toBe(true);
      return o;
    } catch (e) {
      await page.close().catch(() => undefined);
      throw e;
    }
  }

  async function shoot(o: Open, route: P6Route, theme: Theme | string, vp: Vp, state?: string, dir = ''): Promise<string> {
    const key = `${route.name}__${vp.width}x${vp.height}__${theme}${state ? `__${state}` : ''}`;
    const image = join('images', 'p6', design, dir, `${key}.png`);
    mkdirSync(join(d.evidenceDir(), dirname(image)), { recursive: true });
    await o.page.screenshot({ path: join(d.evidenceDir(), image), fullPage: true, animations: 'disabled', caret: 'hide' });
    return image;
  }

  async function summarise(reqs: PwRequest[]) {
    const origin = new URL(baseURL()).origin;
    const missingTag: string[] = [];
    let total = 0;
    for (const r of reqs) {
      const u = new URL(r.url());
      if (u.origin !== origin) continue;
      total += 1;
      const headers = await r.allHeaders().catch(() => r.headers());
      if (headers['x-afldb-run-tag'] !== process.env.AFLDB_E2E_RUN_TAG) missingTag.push(u.pathname);
    }
    return { total, missingTag };
  }

  /** The AFLW nav swap (E3): the shell lists the AFLW pages and none of the men's competition's, open menu or drawer included. */
  async function navSwap(o: Open, label: string): Promise<void> {
    const { page } = o;
    let entries = await page.evaluate(navRead);
    const hrefs = entries.map((e) => e.href);
    expect.soft(AFLW_NAV_HREFS.filter((h) => !hrefs.includes(h)), `${label}: AFLW nav links missing from the shell`).toEqual([]);
    expect.soft(AFL_ONLY_NAV_HREFS.filter((h) => hrefs.includes(h)), `${label}: men's competition nav links still in the shell`).toEqual([]);
    const seen = (): number => entries.filter((e) => e.visible && AFLW_NAV_HREFS.includes(e.href)).length;
    let opened: string | null = null;
    if (seen() === 0) {
      const toggles = page.locator('button[data-ds-toggle][aria-expanded="false"]:visible');
      for (let i = 0; i < Math.min(4, await toggles.count()) && seen() === 0; i += 1) {
        const t = toggles.nth(i);
        const name = (await t.getAttribute('data-ds-toggle')) ?? '';
        await t.click({ timeout: 5_000 }).catch(() => undefined);
        await page.waitForTimeout(300);
        entries = await page.evaluate(navRead);
        if (seen() > 0) opened = name;
        else await t.click({ timeout: 2_000 }).catch(() => undefined);
      }
    }
    expect.soft(seen(), `${label}: an AFLW nav link is visible (opened toggle: ${opened ?? 'none needed or none found'})`).toBeGreaterThan(0);
    expect.soft(entries.filter((e) => e.visible && AFL_ONLY_NAV_HREFS.includes(e.href)).map((e) => e.href), `${label}: no men's competition nav link is visible`).toEqual([]);
    record('nav', label, { aflwVisible: seen(), opened, links: entries.length });
    if (opened) await shoot(o, o.route, 'light', page.viewportSize() ?? vpOf(projWidth()), `nav-open-${opened}`);
  }

  async function frameChecks(o: Open, theme: Theme, vp: Vp): Promise<void> {
    const { page, route } = o;
    const label = `${route.path} [p6:${design}] ${vp.width} ${theme}`;
    const ok = route.expect === 200;
    await expect.soft(page.locator('[data-preview-banner]'), `${label} banner`).toHaveCount(0);
    await expect.soft(page.locator('.site-design'), `${label} .site-design`).toHaveCount(1);
    await expect.soft(page.locator(`[data-site-design="${design}"]`), `${label} wrapper`).toHaveCount(1);
    if (ok && route.pageId) {
      await expect.soft(page.locator(`[data-ds-page="${route.pageId}"]`), `${label} page-body witness ${route.pageId}`).toHaveCount(1);
      await expect.soft(page.locator('[data-ds-page]'), `${label} one page-body witness`).toHaveCount(1);
      await expect.soft(page.locator('h1'), `${label} h1 count`).toHaveCount(1);
    } else if (route.absentPageId) {
      await expect.soft(page.locator(`[data-ds-page="${route.absentPageId}"]`), `${label} status ${route.expect}: no ${route.absentPageId} body witness (E5 (c))`).toHaveCount(0);
    }
    if (!skipStoredTheme(route)) {
      const stored = await page.evaluate(() => document.documentElement.dataset.theme ?? null);
      expect.soft(theme === 'dark' ? stored === 'dark' : stored !== 'dark', `${label}: html[data-theme] is "${stored}" for the stored ${theme} theme`).toBe(true);
    }
    expect.soft(await page.evaluate(d.countStray), `${label}: elements with a ds- class outside .site-design`).toBe(0);
    const over = await page.evaluate(() => ({
      html: [document.documentElement.scrollWidth, document.documentElement.clientWidth], body: [document.body.scrollWidth, document.body.clientWidth],
    }));
    expect.soft(over.html[0] <= over.html[1] + 0.5 && over.body[0] <= over.body[1] + 0.5, `${label}: page-level horizontal scroll ${JSON.stringify(over)}`).toBe(true);
    const clips = await page.evaluate(clipRead);
    expect.soft(clips, `${label}: clipped text (vr-probe element list)`).toEqual([]);
    const events2 = o.events.slice(o.healthFrom);
    const verdict = { consoleMatches: o.probe.hydration, healthEvents: events2, failed: o.probe.hydration.length > 0 || events2.includes('RECOVERABLE_HYDRATION_ERROR') };
    if (declaredMismatch(route)) record('declared', `${route.name}@${vp.width}-${theme}`, { hydrationMismatch: verdict, note: 'declared: /aflw/<unmatched segment> (E1-early); the final DOM carries the AFLW nav and the boundary' });
    else expect.soft(verdict.failed, `${label}: hydration ${JSON.stringify(verdict)}`).toBe(false);
    // S4a hook fix: the one declared Classic mismatch on /aflw/<unmatched segment> surfaces in the minified production build as React error #418 (a page error); only that error, only on that route
    expect.soft(o.probe.errors.filter((e) => e.startsWith('pageerror:') && !(declaredMismatch(route) && /Minified React error #418\b/.test(e))), `${label}: page errors`).toEqual([]);
    const requests = await summarise(o.reqs);
    expect.soft(requests.missingTag, `${label}: every request carries x-afldb-run-tag`).toEqual([]);
    if (isAflwPath(route.path)) await navSwap(o, label);
    const image = await shoot(o, route, theme, vp);
    d.mergeJson(`capture-meta.p6.${design}.${projWidth()}.json`, (json) => {
      const captures = (json.captures ?? {}) as Record<string, unknown>;
      captures[image] = { status: o.status, at: new Date().toISOString(), overflow: over, clips, hydration: verdict, requests, consoleErrors: o.probe.errors };
      json.captures = captures;
      json.design = design;
      json.consent = consent;
    });
  }

  /** E9: scroll regions (focusable, named, position relative), row identity at 0, mid and max, pinned-edge contrast (pixels), FR tables fit at 1440. */
  async function tablesPass(o: Open, theme: Theme, vp: Vp): Promise<void> {
    const { page, route } = o;
    if ((await page.locator('[data-ds-table]').count()) === 0) return;
    await openAllDetails(page);
    const label = `${route.name} [p6:${design}] ${vp.width} ${theme}`;
    const layout = await readLayout(page);
    for (const r of layout.regions) {
      expect.soft(r.focusable && r.named, `${label} ${r.table}: the scroll region is focusable and named`).toBe(true);
      expect.soft(r.position, `${label} ${r.table}: computed position of the scroll region`).toBe('relative');
    }
    expect.soft(layout.unwrapped, `${label}: tables outside a scroll region`).toEqual([]);
    const handles = await readRegionHandles(page, false);
    const out: Array<Record<string, unknown>> = [];
    for (const [i, h] of handles.entries()) {
      const g = await h.evaluate(regionGeom);
      const fits = g.scrollWidth <= g.clientWidth + 0.5;
      if (design === 'footy-record' && vp.width === 1440) expect.soft(fits, `${label} ${g.table}: fr-fit, scrollWidth ${g.scrollWidth} > clientWidth ${g.clientWidth} at 1440`).toBe(true);
      if (fits) { out.push({ table: g.table, fits: true, scrollWidth: g.scrollWidth, clientWidth: g.clientWidth }); continue; }
      const max = g.scrollWidth - g.clientWidth;
      const states: Array<Record<string, unknown>> = [];
      for (const [stop, x] of [['start', 0], ['mid', Math.round(max / 2)], ['max', max]] as const) {
        await h.evaluate((el, s) => { (el as HTMLElement).scrollLeft = s; }, x);
        await page.waitForTimeout(150);
        const id = await h.evaluate(identityRead);
        expect.soft(id.found && id.wholly && id.hitInside, `${label} ${g.table} scrolled ${stop}: the row identity stays visible ${JSON.stringify(id)}`).toBe(true);
        const s: Record<string, unknown> = { stop, scrollLeft: x, identity: id };
        if (stop !== 'start') {
          const file = join('images', 'p6', design, `${route.name}__${vp.width}x${vp.height}__${theme}__${g.table || `region-${i}`}-${stop}.png`);
          mkdirSync(join(d.evidenceDir(), dirname(file)), { recursive: true });
          await h.screenshot({ path: join(d.evidenceDir(), file), animations: 'disabled', caret: 'hide', timeout: 10_000 }).catch(() => undefined);
          s.shot = file;
          if (id.found && id.sticky) {
            // S4a hook fix: the element screenshot above can scroll the page, so the geometry is read again (identityRead re-centres the row) and the edge is the right edge of the LAST pinned cell of the row
            const at = await h.evaluate(identityRead);
            expect.soft(at.found, `${label} ${g.table} ${stop}: the pinned row could not be re-read for the edge`).toBe(true);
            if (at.found) {
            const png = await page.screenshot({ animations: 'disabled', caret: 'hide' });
            const y = Math.round(at.top + 3);
            const xs = [-3, -2, -1, 0, 1, 2].map((k) => Math.round(at.edgeRight) + k);
            const px = await readPixels(page.context(), png, [[Math.round(at.edgeRight) - 8, y], [Math.round(at.edgeRight) + 8, y], ...xs.map((x): [number, number] => [x, y])]);
            const [left, right, ...edge] = px;
            const edgeBest = Math.max(...edge.map((e) => Math.min(contrastRatio(e, left), contrastRatio(e, right))));
            const sides = contrastRatio(left, right);
            s.edgeContrast = { best: Math.round(edgeBest * 100) / 100, sides: Math.round(sides * 100) / 100 };
            expect.soft(Math.max(edgeBest, sides) >= 3, `${label} ${g.table} ${stop}: pinned edge contrast ${JSON.stringify(s.edgeContrast)} < 3:1 (painted)`).toBe(true);
            }
          } else if (id.found) {
            expect.soft(id.sticky, `${label} ${g.table} ${stop}: the identity cell is pinned (position sticky) in an overflowing region`).toBe(true);
          }
        }
        states.push(s);
      }
      out.push({ table: g.table, fits: false, scrollWidth: g.scrollWidth, clientWidth: g.clientWidth, position: g.position, states });
    }
    record('e9', `${route.name}@${vp.width}-${theme}`, out);
  }

  /** E5: the design against the Classic read of the same instance, by (table, row, column), with the P6 kinds. */
  async function parity(o: Open, vp: Vp): Promise<void> {
    const { page, route } = o;
    const classic = readClassicFile().p6?.routes[route.path];
    if (!classic) { expect.soft(false, `${route.path}: the Classic file has no p6 read: run the [p6:classic] pass (run.sh pw-classic) first`).toBe(true); return; }
    await openAllDetails(page);
    const read = await readDesignP4(page);
    const cols = await readDesignColumns(page);
    const main = ((await page.locator('main#main').first().innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ');
    // S4a hook fix: AFLW "From the vault" is one RANDOM meeting per pairing on every request (getAflwVaultMeetings), so its row identities cannot match between two loads. Its row count (and the rest of the page) is still compared.
    let cl: ClassicP6 = classic;
    let dg = read;
    if (route.pageId === 'aflw-home') {
      const VAULT = 'vault';
      const isVault = (k: string): boolean => k.startsWith(`${VAULT}|`);
      const drop = <T,>(r: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(r).filter(([k]) => !isVault(k)));
      const want = classic.order[VAULT]?.length ?? 0;
      const got = read.rows.filter((r) => r.table === VAULT && r.visible).length;
      expect.soft(got, `${route.path} [p6:${design}] E5 vault: row count (rows are random per load, so only the count is compared)`).toBe(want);
      cl = { ...classic, cells: classic.cells.filter((x) => x.table !== VAULT), brownlow: drop(classic.brownlow), texts: drop(classic.texts), links: drop(classic.links), segments: drop(classic.segments),
        order: Object.fromEntries(Object.entries(classic.order).filter(([t]) => t !== VAULT)), contains: classic.contains.filter((k) => !isVault(k)), positional: classic.positional.filter((t) => t !== VAULT),
        rows: classic.rows - want, p6: { ...classic.p6, absent: drop(classic.p6.absent), signed: drop(classic.p6.signed) } };
      dg = { ...read, cells: read.cells.filter((x) => x.table !== VAULT), rows: read.rows.filter((x) => x.table !== VAULT) };
    }
    const base = compareP4(cl, dg);
    const extra = compareP6(cl, dg, cols, main);
    for (const k of P4_KEYS) expect.soft(base.problems[k], `${route.path} [p6:${design}] E5 ${k}`).toEqual([]);
    for (const k of P6_KEYS) expect.soft(extra[k], `${route.path} [p6:${design}] E5 ${k}`).toEqual([]);
    if (route.pageId === 'about' || route.pageId === 'privacy') expect.soft(squashCi(main) === squashCi(classic.mainText), `${route.path}: normalised text equals Classic's ${squashCi(main) === squashCi(classic.mainText) ? '' : firstDiff(main, classic.mainText)}`).toBe(true);
    record('e5', route.path, { problems: base.problems, p6: extra, detail: base.detail, width: vp.width });
  }

  /** Placeholders of the AFLW SearchBox (E9): every configured string, measured against the rendered text area (F-M7-01, fail closed). */
  async function placeholders(o: Open, theme: Theme, vp: Vp): Promise<void> {
    const cfg = await readConfiguredPlaceholders(o.page);
    const fits = await measurePlaceholders(o.page, cfg.list);
    const problems = placeholderMarginProblems(fits);
    if (vp.width <= 390) expect.soft(problems, `${o.route.path} [p6:${design}] ${vp.width} ${theme}: a placeholder keeps less than 4 px or is cut`).toEqual([]);
    record('placeholders', `${o.route.name}@${vp.width}-${theme}`, { source: cfg.source, configured: cfg.list.length, problems, fits });
  }

  async function visit(ctx: BrowserContext, route: P6Route, theme: Theme, vp: Vp): Promise<void> {
    const o = await open(ctx, route);
    try {
      await frameChecks(o, theme, vp);
      await tablesPass(o, theme, vp);
      if (theme === 'light' && vp.width === 1440 && route.expect === 200 && route.pageId) await parity(o, vp);
      if (route.name === 'aflw-home') await placeholders(o, theme, vp);
    } finally {
      await o.page.close();
    }
  }

  async function framesPass(browser: Browser, theme: Theme): Promise<void> {
    test.setTimeout(45 * 60_000);
    for (const w of widthsHere()) {
      const list = p6Routes().filter((r) => !r.noCapture && (r.widths ?? []).includes(w));
      expect(list.length, `the route list names no P6 instance for ${w}`).toBeGreaterThan(0);
      await withCtx(browser, theme, async (ctx) => { for (const route of list) await visit(ctx, route, theme, vpOf(w)); }, { viewport: vpOf(w) });
    }
  }

  // --- keyboard, schemes, toggle, SearchBox ---------------------------------------------------------------------------------------

  /** Tab order from the page start: the skip link, the nav, every control of main and every scroll region receive a visible focus ring. */
  async function tabOrder(o: Open, vp: Vp): Promise<void> {
    const { page, route } = o;
    const seen: Array<{ key: string; ring: boolean; region: boolean; nav: boolean; navForm: 'link' | 'toggle' | null; skip: boolean }> = [];
    // S4a hook fix: blur() leaves Chromium's sequential-focus start at the last focused control (the theme toggle, in the header), so the walk began mid-page; a fresh load starts at the document
    await page.reload({ waitUntil: 'load' });
    await d.settle(page);
    await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur?.(); window.scrollTo(0, 0); });
    // F-S4a-12: a drawer toggle counts as the nav entry only where no nav link is visible at this viewport (a non-zero box, not
    // display:none or visibility:hidden, and checkVisibility()), decided once per walk before tabbing so a toggle cannot stand in for a visible nav
    const navLinksVisible = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('a[data-ds-nav-item]')).some((el) => {
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && el.checkVisibility();
    }));
    for (let i = 0; i < 250; i += 1) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate((linksVisible) => {
        const a = document.activeElement as HTMLElement | null;
        if (!a || a === document.body) return null;
        const cs = getComputedStyle(a);
        const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow !== 'none' && cs.boxShadow !== '');
        return {
          key: `${Array.from(document.querySelectorAll('*')).indexOf(a)}|${a.tagName.toLowerCase()}|${a.getAttribute('href') ?? a.getAttribute('name') ?? a.id ?? ''}|${(a.textContent ?? '').trim().slice(0, 30)}`,
          ring: ring && a.matches(':focus-visible'), region: a.matches('[data-ds-scroll]'),
          navForm: a.matches('a[data-ds-nav-item]') ? 'link' as const : (!linksVisible && a.matches('button[data-ds-toggle]') ? 'toggle' as const : null),
          skip: a.matches('a.skip-link, a[href="#main"]'),
        };
      }, navLinksVisible);
      if (f === null) break;
      if (seen.some((s) => s.key === f.key)) break;
      seen.push({ ...f, nav: f.navForm !== null });
    }
    const expectedRegions = await page.locator('[data-ds-scroll]').count();
    const expectedControls = await page.locator('main#main a[href]:visible, main#main button:visible, main#main input:visible, main#main select:visible, main#main summary:visible').count();
    const label = `${route.path} [p6:${design}] ${vp.width} tab order`;
    expect.soft(seen.some((s) => s.skip), `${label}: reaches the skip link`).toBe(true);
    expect.soft(seen.some((s) => s.nav), `${label}: reaches the nav`).toBe(true);
    expect.soft(seen.filter((s) => s.region).length, `${label}: reaches every scroll region`).toBe(expectedRegions);
    expect.soft(seen.filter((s) => !s.ring).map((s) => s.key), `${label}: every stop shows a visible focus ring`).toEqual([]);
    expect.soft(seen.length >= expectedControls, `${label}: ${seen.length} stops for ${expectedControls} controls in main`).toBe(true);
    record('tab-order', `${route.name}@${vp.width}`, { navLinksVisible, navForm: seen.find((s) => s.nav)?.navForm ?? null, stops: seen.length, expectedControls, expectedRegions, withoutRing: seen.filter((s) => !s.ring).map((s) => s.key) });
  }

  async function declaredPass(browser: Browser): Promise<void> {
    test.setTimeout(30 * 60_000);
    const home = p6Routes().find((r) => r.name === 'aflw-home') ?? { name: 'aflw-home', path: '/aflw', audience: 'public', expect: 200, pageId: 'aflw-home', states: [] };
    for (const w of widthsHere().filter((x) => x === 1440 || x === 390)) {
      const vp = vpOf(w);
      for (const scheme of THEMES) {
        await withCtx(browser, null, async (ctx) => {
          const o = await open(ctx, home);
          try {
            const read = await o.page.evaluate(() => ({ theme: document.documentElement.dataset.theme ?? null, bg: getComputedStyle(document.body).backgroundColor }));
            record('declared', `system-${scheme}@${w}`, read);
            await shoot(o, home, `system-${scheme}`, vp);
          } finally { await o.page.close(); }
        }, { viewport: vp, colorScheme: scheme });
      }
      await withCtx(browser, 'light', async (ctx) => {
        const o = await open(ctx, home);
        try {
          const toggle = o.page.locator('button.theme-toggle:visible').first();
          if ((await toggle.count()) === 0) { record('declared', `toggle@${w}`, { found: false }); expect.soft(false, `/aflw ${w}: no visible theme toggle`).toBe(true); return; }
          await toggle.click();
          await o.page.waitForTimeout(300);
          const now = await o.page.evaluate(() => document.documentElement.dataset.theme ?? null);
          record('declared', `toggle@${w}`, { found: true, themeAfter: now });
          expect.soft(now, `/aflw ${w}: the toggle switches the theme from light`).toBe('dark');
          await shoot(o, home, 'toggled-dark', vp);
          await tabOrder(o, vp);
        } finally { await o.page.close(); }
      }, { viewport: vp });
      await withCtx(browser, 'light', async (ctx) => { await searchBox(ctx, home, vp); }, { viewport: vp });
    }
  }

  /** The AFLW SearchBox: suggestions waited for (response), Escape closes (no visible listbox); one keyboard frame (ArrowDown opens an option, Escape closes). */
  async function searchBox(ctx: BrowserContext, home: P6Route, vp: Vp): Promise<void> {
    const o = await open(ctx, home);
    try {
      const input = o.page.locator('main#main input[role="combobox"]').first();
      if ((await input.count()) === 0) { expect.soft(false, `/aflw ${vp.width}: no SearchBox combobox in main#main`).toBe(true); return; }
      const lists = o.page.locator('ul[role="listbox"]:visible');
      for (const round of ['escape', 'keyboard'] as const) {
        await input.fill('');
        const answered = o.page.waitForResponse(isAutocomplete, { timeout: 20_000 }).then(() => true, () => false);
        await input.click();
        await input.pressSequentially('mel', { delay: 60 });
        expect.soft(await answered, `/aflw ${vp.width} ${round}: the autocomplete response arrived`).toBe(true);
        await o.page.waitForTimeout(400);
        if (round === 'keyboard') {
          await input.press('ArrowDown');
          await o.page.waitForTimeout(200);
          const active = await input.getAttribute('aria-activedescendant');
          expect.soft((await lists.count()) > 0 && active !== null, `/aflw ${vp.width}: ArrowDown opens the list and marks an option (aria-activedescendant ${active})`).toBe(true);
          await shoot(o, home, 'light', vp, 'listbox-open-keyboard');
        }
        await input.press('Escape');
        await expect.soft(lists, `/aflw ${vp.width} ${round}: Escape closes the suggestions list`).toHaveCount(0);
      }
      record('searchbox', `${vp.width}`, { ok: true });
    } finally { await o.page.close(); }
  }

  // --- E6 not found, control frames, E10, banner ---------------------------------------------------------------------------------------

  async function notFoundPass(browser: Browser): Promise<void> {
    test.setTimeout(30 * 60_000);
    const classic = readClassicFile().p6?.notFound ?? {};
    for (const theme of THEMES) {
      for (const w of widthsHere().filter((x) => [1440, 834, 390, 360].includes(x))) {
        const vp = vpOf(w);
        await withCtx(browser, theme, async (ctx) => {
          for (const route of notFoundRoutes()) {
            const o = await open(ctx, route);
            try {
              const label = `${route.path} [p6:${design}] ${w} ${theme}`;
              const empty = o.page.locator('main#main > .empty');
              await expect.soft(empty, `${label}: main#main > .empty`).toHaveCount(1);
              await expect.soft(o.page.locator('.site-design main#main > .empty'), `${label}: the boundary sits inside .site-design`).toHaveCount(1);
              await expect.soft(o.page.locator('main#main h1').first(), `${label}: h1 visible`).toBeVisible();
              const actions = o.page.locator('main#main .empty a:visible, main#main .empty button:visible');
              expect.soft(await actions.count(), `${label}: actions visible`).toBeGreaterThan(0);
              const text = ((await empty.first().innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ');
              const want = classic[route.path];
              if (want) expect.soft(squashCi(text) === squashCi(want.emptyText), `${label}: Classic text ${firstDiff(text, want.emptyText)}`).toBe(true);
              else expect.soft(false, `${label}: the Classic file has no not-found read for ${route.path}`).toBe(true);
              const events2 = o.events.slice(o.healthFrom);
              expect.soft(o.probe.hydration.length > 0 && !declaredMismatch(route) ? o.probe.hydration : [], `${label}: no hydration error`).toEqual([]);
              expect.soft(events2.includes('RECOVERABLE_HYDRATION_ERROR') && !declaredMismatch(route), `${label}: no hydration beacon`).toBe(false);
              if (declaredMismatch(route)) record('declared', `${route.name}@${w}-${theme}`, { hydration: o.probe.hydration, healthEvents: events2 });
              await shoot(o, route, theme, vp, 'not-found');
              record('e6', `${route.name}@${w}-${theme}`, { status: o.status, text: text.slice(0, 160), actions: await actions.count() });
            } finally { await o.page.close(); }
          }
        }, { viewport: vp });
      }
    }
    // staff catch-all 404s: Classic frame, no .site-design
    await withCtx(browser, 'light', async (ctx) => {
      for (const path of ['/admin/zz-not-a-page', '/beta/zz-not-a-page']) {
        const o = await open(ctx, { name: path.slice(1).replace(/\W+/g, '-'), path, audience: 'public', expect: 404 }).catch(() => null);
        if (!o) continue;
        try {
          await expect.soft(o.page.locator('.site-design'), `${path}: Classic frame, no .site-design`).toHaveCount(0);
          record('e6', `staff${path}`, { status: o.status });
        } finally { await o.page.close(); }
      }
    }, { beta: false });
  }

  async function controlPass(browser: Browser): Promise<void> {
    const { P6_CONTROL_NL, P6_CONTROL_FRAMES } = kitRoutes();
    const list = [...P6_CONTROL_FRAMES.filter((c) => !c.only || c.only === design), P6_CONTROL_NL];
    for (const w of widthsHere()) {
      await withCtx(browser, 'light', async (ctx) => {
        for (const c of list) {
          const route: P6Route = { name: c.name, path: c.path, audience: 'public', expect: 200, ...(c.state ? { logging: true } : {}) };
          if (c.state && cls === 'cluster') { record('control', `${c.name}@${w}`, { skipped: 'a logging /search URL is never loaded on the cluster (R11-388-23)' }); continue; }
          const o = await open(ctx, route, consent, c.state !== undefined);
          try {
            if (c.state) {
              const r = await kit().assertDom(o.page, c.state, { status: o.status, strict: false });
              expect.soft(r.ok, `${c.path} control expected state ${r.kind}: ${r.problems.join('; ')}`).toBe(true);
            }
            await expect.soft(o.page.locator('.site-design'), `${c.path} control frame is inside the design`).toHaveCount(1);
            const image = await shoot(o, route, 'light', vpOf(w), undefined, 'control');
            record('control', `${c.name}@${w}`, { path: c.path, image, status: o.status });
          } finally { await o.page.close(); }
        }
      }, { viewport: vpOf(w) });
    }
  }

  async function e10Pass(browser: Browser): Promise<void> {
    const classic = readClassicFile().p6?.e10 ?? {};
    for (const path of ['/beta', '/admin/login']) {
      const reads: Record<string, StyleRead> = {};
      for (const theme of THEMES) {
        await withCtx(browser, theme, async (ctx) => {
          const o = await open(ctx, { name: path.slice(1).replace(/\W+/g, '-'), path, audience: 'anon', expect: 200 }).catch(() => null);
          if (!o) return;
          try {
            await expect.soft(o.page.locator('.site-design, [data-site-design]'), `${path} ${theme}: anonymous staff page holds no .site-design`).toHaveCount(0);
            reads[theme] = await o.page.evaluate(styleRead);
            const want = classic[path]?.[theme];
            if (want) expect.soft(reads[theme], `${path} ${theme}: computed styles equal Classic's`).toEqual(want);
            else expect.soft(false, `${path}: the Classic file has no e10 read`).toBe(true);
          } finally { await o.page.close(); }
        }, { beta: false });
      }
      record('e10', path, reads);
    }
  }

  async function bannerPass(browser: Browser): Promise<void> {
    const home = p6Routes().find((r) => r.name === 'aflw-home') ?? { name: 'aflw-home', path: '/aflw', audience: 'public', expect: 200, states: [] };
    for (const w of widthsHere().filter((x) => x === 1440 || x === 390)) {
      await withCtx(browser, 'light', async (ctx) => {
        const o = await open(ctx, home, 'unanswered');
        try {
          await expect.soft(o.page.locator('.consent-banner'), '/aflw consent banner (unanswered)').toBeVisible();
          record('banner', `${w}`, await d.expectConsentBannerPlacement(o.page, design, `/aflw [p6:${design}] ${w}`));
          await shoot(o, home, 'light', vpOf(w), 'consent-unanswered');
        } finally { await o.page.close(); }
      }, { mode: 'unanswered', viewport: vpOf(w) });
    }
  }

  // --- Classic ---------------------------------------------------------------------------------------------------------------------

  function readClassicFile(): ClassicFile {
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE;
    expect(file, 'AFLDB_E2E_CLASSIC_NR_FILE is not set').toBeTruthy();
    return existsSync(file!) ? (JSON.parse(readFileSync(file!, 'utf8')) as ClassicFile) : {};
  }

  async function classicPass(browser: Browser): Promise<void> {
    test.setTimeout(30 * 60_000);
    const routes: Record<string, ClassicP6> = {};
    const notFound: Record<string, ClassicNotFound> = {};
    const e10: ClassicP6File['e10'] = {};
    await withCtx(browser, 'light', async (ctx) => {
      for (const route of p6Routes().filter((r) => r.expect === 200 && r.pageId && !r.noCapture)) {
        try {
          const o = await open(ctx, route);
          try {
            await openAllDetails(o.page);
            const read = reduceClassicP6(await o.page.content(), route.pageId!);
            read.mainText = ((await o.page.locator('main#main').first().innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ');
            read.tokens = mensTokensIn(read.mainText);
            routes[route.path] = read;
          } finally { await o.page.close(); }
        } catch (e) { expect.soft(false, `${route.path} [p6:classic]: could not be read (${message(e)})`).toBe(true); }
      }
      for (const route of notFoundRoutes()) {
        const o = await open(ctx, route).catch(() => null);
        if (!o) continue;
        try {
          const empty = o.page.locator('main#main .empty').first();
          notFound[route.path] = {
            status: o.status, h1: ((await o.page.locator('main#main h1').first().textContent().catch(() => '')) ?? '').trim(),
            actions: await o.page.locator('main#main .empty a, main#main .empty button').evaluateAll((els) => els.map((a) => ({ text: (a.textContent ?? '').trim(), href: a.getAttribute('href') }))),
            emptyText: ((await empty.innerText().catch(() => '')) ?? '').replace(/\s+/g, ' '),
          };
        } finally { await o.page.close(); }
      }
    });
    for (const path of ['/beta', '/admin/login']) {
      const reads: Partial<Record<Theme, StyleRead>> = {};
      for (const theme of THEMES) {
        await withCtx(browser, theme, async (ctx) => {
          const o = await open(ctx, { name: path.slice(1).replace(/\W+/g, '-'), path, audience: 'anon', expect: 200 }).catch(() => null);
          if (!o) return;
          try { reads[theme] = await o.page.evaluate(styleRead); } finally { await o.page.close(); }
        }, { beta: false });
      }
      if (reads.light && reads.dark) e10[path] = { light: reads.light, dark: reads.dark };
    }
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE!;
    const merged: ClassicFile = { ...readClassicFile(), p6: { at: new Date().toISOString(), routes, notFound, e10 } };
    mkdirSync(dirname(resolve(file)), { recursive: true });
    writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`);
    record('classicP6', 'read', { routes: Object.keys(routes).length, notFound: Object.keys(notFound), e10: Object.keys(e10) });
  }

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
    d.mergeJson(`p6-telemetry.${design}.${projWidth()}.json`, (json) => { json[test.info().title] = rep; });
  }

  return { framesPass, declaredPass, notFoundPass, controlPass, e10Pass, bannerPass, classicPass, beforeTest, afterTest, widthsHere };
}

export function registerP6(d: P3Deps): void {
  test.describe('site design capture P6 (ISSUE-388)', () => {
    if (process.env.AFLDB_E2E_P6 !== '1') {
      test('[p6] passes need AFLDB_E2E_P6=1', async () => {
        test.skip(true, 'AFLDB_E2E_P6 is not 1');
      });
      return;
    }
    const design = readDesignName();
    const consent = readConsentMode();
    const run = createRun(d, design, consent);
    const tag = `[p6:${design}] `;
    const designOnly = () => test.skip(design === 'classic', 'AFLDB_E2E_DESIGN is classic: this pass needs a design build');
    const declinedOnly = () => test.skip(consent === 'unanswered', 'AFLDB_E2E_CONSENT=unanswered: this pass runs the banner test only');
    test.beforeEach(() => run.beforeTest());
    test.afterEach(() => run.afterTest());

    for (const theme of THEMES) {
      test(`${tag}routes, stored ${theme}: E3 frames and checks, E9 tables and placeholders${theme === 'light' ? ', E5 live parity' : ''}`, async ({ browser }) => {
        designOnly();
        declinedOnly();
        await run.framesPass(browser, theme);
      });
    }
    test(`${tag}system schemes, theme toggle, tab order and AFLW SearchBox suggestions`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      test.skip(![1440, 390].includes(d.viewport().width), 'captured at 1440 and 390 only');
      await run.declaredPass(browser);
    });
    test(`${tag}E6 not found: /afldb-design-check-404, route-level AFLW 404s and the staff catch-all 404s`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      await run.notFoundPass(browser);
    });
    test(`${tag}control frames (R22-388-01): compare empty states, NL no-answer, FR player profile`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      test.skip(![1440, 390].includes(d.viewport().width), 'captured at 1440 and 390 only');
      test.skip(process.env.AFLDB_E2E_TARGET_CLASS === 'cluster', 'the cluster never loads a logging /search URL (R11-388-23)');
      await run.controlPass(browser);
    });
    test(`${tag}E10 staff pages: /beta and /admin/login anonymous hold no .site-design`, async ({ browser }) => {
      designOnly();
      declinedOnly();
      test.skip(d.viewport().width !== 1440, 'captured at 1440 only');
      await run.e10Pass(browser);
    });
    test(`${tag}consent unanswered: banner placement on /aflw`, async ({ browser }) => {
      designOnly();
      test.skip(consent !== 'unanswered', 'AFLDB_E2E_CONSENT is not unanswered: the banner pass is the one unanswered pass per design');
      test.skip(![1440, 390].includes(d.viewport().width), 'captured at 1440 and 390 only');
      await run.bannerPass(browser);
    });
    test(`${tag}classic reads of the P6 instances, not-found pages and staff pages for the design comparison`, async ({ browser }) => {
      test.skip(design !== 'classic', 'AFLDB_E2E_DESIGN is not classic');
      test.skip(d.viewport().width !== 1440, 'captured at 1440 only');
      await run.classicPass(browser);
    });
  });
}
