import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Automated accessibility (axe-core) on representative high-value routes (owner instruction 23 Dec 2026 (b)
 * section 6; config `playwright.a11y.config.ts`). Each route is checked in the light and the dark theme, at the
 * desktop and the 390 px project width, signed out with analytics consent declined (the banner answered), on
 * whatever design the build serves.
 *
 * Gate: no violation of a WCAG 2.0 / 2.1 / 2.2 level A or AA rule, at any impact. Every rule axe runs for those
 * tags stays enabled; nothing is excluded from the page. axe's best-practice rules (landmarks, heading order,
 * region) run too and are recorded in the evidence JSON and as annotations, but they are advice, not WCAG
 * conformance, so they do not fail the test.
 *
 * Routes whose path depends on the dataset (a player, a match, a records category) are discovered from a stable
 * list page at run time, so the spec does not pin a production id: the first profile link on /players, the first
 * match link on the season page, the first category on /records.
 */

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const ALL_TAGS = [...WCAG_TAGS, 'best-practice'];

const SEASON = process.env.AFLDB_A11Y_SEASON ?? '2025';
const CLUB = process.env.AFLDB_A11Y_CLUB ?? 'footscray';
const EVIDENCE = process.env.AFLDB_A11Y_EVIDENCE_DIR;

type Route = {
  name: string;
  /** A fixed path, or how to find one: the first link matching `link` on page `from`. */
  path?: string;
  from?: string;
  link?: string;
};

const ROUTES: Route[] = [
  { name: 'home', path: '/' },
  { name: 'search', path: '/search?q=Marcus%20Bontempelli' },
  { name: 'players-table', path: '/players' },
  { name: 'player-profile', from: '/players', link: 'main a[href^="/players/"]:not([href^="/players/compare"])' },
  { name: 'season', path: `/seasons/${SEASON}` },
  { name: 'season-fixtures', path: `/seasons/${SEASON}/fixtures` },
  { name: 'match', from: `/seasons/${SEASON}`, link: 'main a[href^="/matches/"]' },
  { name: 'club', path: `/clubs/${CLUB}` },
  { name: 'records-table', from: '/records', link: 'main a[href^="/records/"]' },
  { name: 'admin-login', path: '/admin/login' },
  // Cycle 26 Dec 2026: pages whose violations the ten above could not show (ISSUE-406 G4).
  { name: 'draft-year', path: '/draft/1990' },
  { name: 'brownlow-year', path: `/brownlow/${SEASON}` },
  { name: 'after-the-siren', path: '/records/after-the-siren' },
  { name: 'privacy', path: '/privacy' },
];

const THEMES = ['light', 'dark'] as const;

async function prepare(page: Page, theme: (typeof THEMES)[number], baseURL: string) {
  // The client health beacon inserts into app_health_events: never let a scan write it (review RA-05; as stream E's
  // read-only lanes do). The config already refuses a non-loopback base URL.
  await page.route('**/api/health-event', (route) => route.abort());
  await page.context().addCookies([{ name: 'afldb_consent', value: 'declined', url: baseURL }]);
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((t) => {
    try {
      window.localStorage.setItem('afldb-theme', t);
    } catch {
      // A browser refusing storage still follows the emulated colour scheme.
    }
  }, theme);
}

async function resolvePath(page: Page, route: Route): Promise<string> {
  if (route.path) return route.path;
  const response = await page.goto(route.from!, { waitUntil: 'load' });
  expect(response?.status(), `${route.from} (to find ${route.name})`).toBe(200);
  const href = await page.locator(route.link!).first().getAttribute('href');
  expect(href, `a link matching ${route.link} on ${route.from}`).toBeTruthy();
  return href!;
}

for (const route of ROUTES) {
  for (const theme of THEMES) {
    test(`${route.name} (${theme})`, async ({ page, baseURL }, testInfo) => {
      await prepare(page, theme, baseURL!);
      const path = await resolvePath(page, route);
      const response = await page.goto(path, { waitUntil: 'load' });
      expect(response?.status(), path).toBe(200);
      // Client islands (menus, the search box, focus reveals) hydrate after load.
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
      const design = await page.evaluate(
        () => document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic',
      );
      const results = await new AxeBuilder({ page }).withTags(ALL_TAGS).analyze();
      const wcag = results.violations.filter((v) => v.tags.some((t) => WCAG_TAGS.includes(t)));
      const advice = results.violations.filter((v) => !v.tags.some((t) => WCAG_TAGS.includes(t)));
      const summary = (v: (typeof results.violations)[number]) => ({
        id: v.id,
        impact: v.impact,
        wcag: v.tags.filter((t) => WCAG_TAGS.includes(t) || /^wcag\d{3,}$/.test(t)),
        help: v.help,
        nodes: v.nodes.length,
        targets: v.nodes.slice(0, 25).map((n) => n.target.join(' ')),
        // the distinct reasons (for colour contrast: each foreground / background pair), not just the first node's
        reasons: [...new Set(v.nodes.map((n) => (n.failureSummary ?? '').split('\n').slice(1).join(' ').trim()))].slice(0, 12),
      });
      const record = {
        route: route.name,
        path,
        theme,
        project: testInfo.project.name,
        design,
        axe: results.testEngine.version,
        url: page.url(),
        wcag: wcag.map(summary),
        bestPractice: advice.map(summary),
        incomplete: results.incomplete.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      };
      if (EVIDENCE) {
        mkdirSync(EVIDENCE, { recursive: true });
        writeFileSync(
          join(EVIDENCE, `${design}-${testInfo.project.name}-${route.name}-${theme}.json`),
          `${JSON.stringify(record, null, 2)}\n`,
        );
      }
      for (const v of advice) {
        testInfo.annotations.push({ type: 'axe best-practice', description: `${v.id} (${v.impact}, ${v.nodes.length})` });
      }
      // SC 1.4.10: at 320 CSS px (a 1280 px window at 400 %) a wide table scrolls inside itself, never the page.
      if (testInfo.project.name === 'a11y-mobile' && theme === 'light') {
        await page.setViewportSize({ width: 320, height: 640 });
        const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect.soft(pageWidth, `page width at 320 px on ${path} (${design})`).toBeLessThanOrEqual(320);
      }
      expect(wcag.map(summary), `WCAG A/AA violations on ${path} (${design}, ${theme})`).toEqual([]);
    });
  }
}
