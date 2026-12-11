// tests | Playwright P4 Classic read, parity, E4, layout and profile passes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

import type { Consent, P3Deps, Theme } from './site-design-capture-p3';
import { openAllDetails } from './site-design-capture-p3-tables';
import {
  P4_KEYS,
  compareP4,
  p4PathId,
  readClassicProfileBrownlow,
  readDesignP4,
  readDesignProfileBrownlow,
  readHonourAside,
  readLayout,
  readPlaceholders,
  reduceClassicP4,
  type ClassicP4,
  type HonourAside,
  type P4Id,
  type P4Key,
} from './site-design-capture-p4-tables';

/**
 * ISSUE-388 P4: the passes that compare a design with Classic or measure layout (Classic read, E4-E6 parity, E4 round asides and the
 * cross-route aside, E9 layout fit, profile Brownlow cells). They are built by `createChecks` from the helpers the P4 capture module
 * owns (open a route, a context, the checks recorder) and registered there, so this module registers no test itself. The Classic
 * file keeps the P2 keys and the P3 keys; this module owns the `p4` key.
 */

export type P4Deps = P3Deps;
export type RouteIn = { name: string; path: string; audience: string; expect: number; widths?: number[] };

/** E4: the paths whose round cells are read per row; `plain` = the page prints no "AFLDB Round" string at all. */
// `noRounds`: the route has no round column (after-the-siren prints its round inside the occurrence note), so only the
// no-aside check applies there (R9-388-15).
const E4_PATHS: Array<{ path: string; plain: boolean; noRounds?: true }> = [
  { path: '/records/first-kick-goal', plain: false },
  { path: '/records/first-kick-goal?club=geelong', plain: false },
  { path: '/records/after-the-siren', plain: true, noRounds: true },
  { path: '/records/most-goals-in-a-game', plain: true },
  { path: '/records/most-disposals-in-a-game', plain: true },
  { path: '/awards/rising-star/2013', plain: true },
];
const PROFILE_BROWNLOW = ['/players/dick-reynolds-3786', '/players/scott-pendlebury-11724'];
const CROSS_PLAYER = '/players/patrick-voss-10252';
const CRITERION: Record<P4Key, string> = {
  h1: 'E5', notRecorded: 'E6', zero: 'E6', cells: 'E6', order: 'E6', brownlow: 'E5', texts: 'E4/E5', marked: 'E5', links: 'E6',
  segments: 'E6', notices: 'E3', anchors: 'E3', dash: 'E6',
};

type ClassicFile = {
  p4?: {
    at: string;
    routes: Record<string, ClassicP4>;
    /** Classic profile Brownlow text by `table|row`, per profile path (P4-I-1 (d)). */
    profiles: Record<string, Record<string, string>>;
    /** Classic's first-kick-goal honour line per profile path (E4 cross-route). */
    honour: Record<string, HonourAside>;
  };
} & Record<string, unknown>;

/** What the P4 capture module hands over. */
export type ChecksBase = {
  d: P4Deps;
  design: string;
  withCtx: <T>(browser: Browser, theme: Theme | null, fn: (ctx: BrowserContext) => Promise<T>, mode?: Consent) => Promise<T>;
  open: (ctx: BrowserContext, route: { path: string; expect: number }) => Promise<{ page: Page }>;
  record: (section: string, key: string, value: unknown) => void;
  p4Routes: () => RouteIn[];
  widthOk: (r: RouteIn) => boolean;
  asideOf: (text: string | null | undefined) => string | null;
};

export function createChecks(b: ChecksBase) {
  const { d, design, withCtx, open, record, p4Routes, widthOk, asideOf } = b;

  // --- Classic file, E4-E6 parity -------------------------------------------------------------------------------------

  function readClassicFile(): ClassicFile {
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE;
    expect(file, 'AFLDB_E2E_CLASSIC_NR_FILE is not set').toBeTruthy();
    return existsSync(file!) ? (JSON.parse(readFileSync(file!, 'utf8')) as ClassicFile) : {};
  }

  /** Classic candidate: read the P4 instances once into the `p4` section of the shared file (the P2 and P3 keys are kept). */
  async function classicPass(browser: Browser): Promise<void> {
    const routes: Record<string, ClassicP4> = {};
    const profiles: Record<string, Record<string, string>> = {};
    const honour: Record<string, HonourAside> = {};
    const list = p4Routes().filter((r) => r.expect === 200);
    expect(list.length, 'the route list names no P4 instance (use PW_ROUTES=all)').toBeGreaterThan(0);
    await withCtx(browser, 'light', async (ctx) => {
      for (const route of list) {
        const o = await open(ctx, route);
        try {
          await expect.soft(o.page.locator('[data-site-design]'), `${route.path}: Classic has no design wrapper`).toHaveCount(0);
          const read = reduceClassicP4(await o.page.content(), p4PathId(route.path) as P4Id, route.path);
          const emptyState = /[?&](q|lq)=zzzzqx/.test(route.path);
          expect.soft(emptyState || Object.keys(read.order).length > 0, `${route.path}: Classic tables recognised by the P4 spec`).toBe(true);
          routes[route.path] = read;
        } finally {
          await o.page.close();
        }
      }
      for (const path of [...PROFILE_BROWNLOW, CROSS_PLAYER]) {
        const o = await open(ctx, { path, expect: 200 });
        try {
          await expect.soft(o.page.locator('[data-site-design]'), `${path}: Classic has no design wrapper`).toHaveCount(0);
          if (path !== CROSS_PLAYER) profiles[path] = await readClassicProfileBrownlow(o.page);
          else honour[path] = await readHonourAside(o.page);
        } finally {
          await o.page.close();
        }
      }
    });
    const file = process.env.AFLDB_E2E_CLASSIC_NR_FILE!;
    const merged: ClassicFile = { ...readClassicFile(), p4: { at: new Date().toISOString(), routes, profiles, honour } };
    mkdirSync(dirname(resolve(file)), { recursive: true });
    writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`);
    record('classicP4', 'read', {
      routes: Object.fromEntries(Object.entries(routes).map(([p, r]) => [p, { rows: r.rows, cells: r.cells.length, tables: Object.keys(r.order).length, positional: r.positional, notices: r.notices.length }])),
      profiles: Object.fromEntries(Object.entries(profiles).map(([p, r]) => [p, Object.keys(r).length])),
      honour,
    });
  }

  /** E4-E6 live: not-recorded and zero cells, Brownlow and text cells, row order, links, segments, notices, anchors against Classic. */
  async function parityPass(browser: Browser): Promise<void> {
    const classic = readClassicFile().p4?.routes;
    expect(classic, 'the Classic file has no p4 section: run the [p4:classic] pass (run.sh pw-classic) first').toBeTruthy();
    await withCtx(browser, 'light', async (ctx) => {
      for (const route of p4Routes()) {
        if (route.expect !== 200 || !widthOk(route)) continue;
        const reference = classic![route.path];
        expect.soft(reference, `${route.path}: the Classic read exists`).toBeTruthy();
        if (!reference) continue;
        const o = await open(ctx, route);
        try {
          await openAllDetails(o.page);
          const cmp = compareP4(reference, await readDesignP4(o.page));
          for (const k of P4_KEYS) expect.soft(cmp.problems[k], `${route.path} ${CRITERION[k]} ${k}: the design equals Classic`).toEqual([]);
          record('parity', route.path, { ...cmp.detail, problems: cmp.problems });
        } finally {
          await o.page.close();
        }
      }
    });
  }

  /** E4 (R9-388-08): each design's round cell text (label plus aside) equals Classic's on the same row, for the list and both tiles. */
  async function e4Pass(browser: Browser): Promise<void> {
    const classic = readClassicFile().p4?.routes;
    expect(classic, 'the Classic file has no p4 section: run the [p4:classic] pass (run.sh pw-classic) first').toBeTruthy();
    await withCtx(browser, 'light', async (ctx) => {
      for (const { path, plain, noRounds } of E4_PATHS) {
        const reference = classic![path];
        expect.soft(reference, `${path}: the Classic read exists`).toBeTruthy();
        if (!reference) continue;
        const o = await open(ctx, { path, expect: 200 });
        try {
          await openAllDetails(o.page);
          const read = await readDesignP4(o.page);
          const { rounds } = compareP4(reference, read);
          const bad = rounds.filter((r) => r.design === null || r.design.replace(/\s+/g, '') !== r.classic.replace(/\s+/g, ''));
          if (noRounds) expect.soft(rounds.length, `${path}: no round column to compare`).toBe(0);
          else expect.soft(rounds.length, `${path}: Classic has round cells to compare`).toBeGreaterThan(0);
          expect.soft(bad.map((r) => `${r.table}|${r.row}${r.link ? ` (${r.link})` : ''}: Classic "${r.classic}", design "${r.design ?? 'no cell'}"`), `${path} E4: round text equal per row`).toEqual([]);
          const designHas = read.pageText.replace(/\s+/g, '').includes('AFLDBRound');
          if (plain) {
            expect.soft(designHas, `${path} E4: no "AFLDB Round" string on the page`).toBe(false);
            expect.soft(reference.aflDbRound, `${path}: Classic prints no "AFLDB Round" string either`).toBe(false);
          } else {
            expect.soft(designHas, `${path} E4: the design prints an aside exactly where Classic does`).toBe(reference.aflDbRound);
          }
          record('e4', path, {
            rows: rounds.length, mismatches: bad.length, withAside: rounds.filter((r) => /AFLDB Round/.test(r.classic)).length,
            highlights: rounds.filter((r) => r.table === 'highlights').map((r) => ({ row: r.row, classic: r.classic, design: r.design })),
            designHasAflDbRound: designHas, classicHasAflDbRound: reference.aflDbRound, bad,
          });
        } finally {
          await o.page.close();
        }
      }
    });
  }

  /** E4 cross-route (P4-I-2): the aside on the list row of one linked player equals the aside on that player's profile honour. */
  async function crossRoutePass(browser: Browser): Promise<void> {
    const file = readClassicFile().p4;
    const reference = file?.routes['/records/first-kick-goal'];
    const row = reference ? Object.entries(reference.links).find(([k, hrefs]) => k.startsWith('players|') && hrefs.includes(CROSS_PLAYER)) : undefined;
    const classicAside = reference && row ? asideOf(reference.texts[`${row[0]}|round`]) : null;
    if (!classicAside) {
      record('e4-cross', CROSS_PLAYER, { note: 'no instance: Classic has no first-kick-goal row with an aside for this player (declared, not a failure)', classicRow: row?.[0] ?? null });
      test.info().annotations.push({ type: 'no-instance', description: `E4 cross-route: no Classic aside for ${CROSS_PLAYER}` });
      return;
    }
    await withCtx(browser, 'light', async (ctx) => {
      const list = await open(ctx, { path: '/records/first-kick-goal', expect: 200 });
      let listAside: string | null = null;
      let listText: string | null = null;
      try {
        await openAllDetails(list.page);
        const target = list.page.locator('[data-ds-table="players"] [data-ds-row]:visible').filter({ has: list.page.locator(`a[href="${CROSS_PLAYER}"]`) }).first();
        expect.soft(await target.count(), `first-kick-goal [p4:${design}]: a list row links ${CROSS_PLAYER}`).toBe(1);
        listText = await target.locator('[data-ds-col="round"]').first().textContent().catch(() => null);
        listAside = asideOf(listText);
      } finally {
        await list.page.close();
      }
      const profile = await open(ctx, { path: CROSS_PLAYER, expect: 200 });
      let honour: HonourAside = { found: false, text: '', aside: null };
      try {
        honour = await readHonourAside(profile.page);
      } finally {
        await profile.page.close();
      }
      expect.soft(listAside, `E4 cross-route: the list row's aside equals Classic's (${classicAside})`).toBe(classicAside);
      expect.soft(honour.found, `${CROSS_PLAYER}: the profile shows the first-kick-goal honour`).toBe(true);
      expect.soft(honour.aside, `E4 cross-route: the profile honour's aside equals the list row's (${classicAside})`).toBe(classicAside);
      expect.soft(honour.aside, 'E4 cross-route: the profile honour aside equals Classic profile').toBe(file?.honour[CROSS_PLAYER]?.aside ?? classicAside);
      record('e4-cross', CROSS_PLAYER, { classicAside, listText, listAside, honour });
    });
  }

  // --- E9 layout fit -------------------------------------------------------------------------------------------------------

  async function layoutPass(browser: Browser): Promise<void> {
    const width = d.viewport().width;
    await withCtx(browser, 'light', async (ctx) => {
      for (const route of p4Routes()) {
        if (route.expect !== 200 || !widthOk(route)) continue;
        const o = await open(ctx, route);
        try {
          await openAllDetails(o.page);
          const layout = await readLayout(o.page);
          const placeholders = await readPlaceholders(o.page);
          const key = route.name;
          layout.regions.forEach((r, i) => {
            if (width !== 1440) {
              expect.soft(r.focusable, `${key}: scroll region ${i} (${r.table}) is focusable`).toBe(true);
              expect.soft(r.named, `${key}: scroll region ${i} (${r.table}) has an accessible name`).toBe(true);
              expect.soft(r.position, `${key}: scroll region ${i} (${r.table}) is position: relative (P2-F6)`).toBe('relative');
            }
            if (width === 1440 && design === 'footy-record') {
              expect.soft(r.scrollWidth <= r.clientWidth, `${key}: FR table region ${i} (${r.table}) fits at 1440 (${r.scrollWidth} > ${r.clientWidth}) (P2-F11)`).toBe(true);
            }
            expect.soft(r.strayText, `${key}: scroll region ${i} (${r.table}) holds nothing but its table (notes go in a figcaption outside it, P2-F10)`).toEqual([]);
          });
          if (width !== 1440) expect.soft(layout.unwrapped, `${key}: a boxed data-ds-table table outside a [data-ds-scroll] region (I-6)`).toEqual([]);
          expect.soft(layout.figcaptionsInRegion, `${key}: no figcaption inside a scroll region (P2-F10)`).toBe(0);
          for (const p of placeholders) {
            expect.soft(p.fits, `${key}: placeholder "${p.text}" of ${p.name} ${p.textWidth.toFixed(1)}px in ${p.contentWidth.toFixed(1)}px (P2-F8)`).toBe(true);
          }
          record('e9', key, { ...layout, placeholders });
        } finally {
          await o.page.close();
        }
      }
    });
  }

  // --- profile instances (P4-I-1 (d), P4-I-15, R9-388-11) ----------------------------------------------------------------

  /** P4-I-1 (d): the player profile's Brownlow cells say what Classic's say, and none carries a not-recorded hook. */
  async function profileBrownlowPass(browser: Browser): Promise<void> {
    const classic = readClassicFile().p4?.profiles;
    expect(classic, 'the Classic file has no p4 section: run the [p4:classic] pass (run.sh pw-classic) first').toBeTruthy();
    await withCtx(browser, 'light', async (ctx) => {
      for (const path of PROFILE_BROWNLOW) {
        const reference = classic![path];
        expect.soft(reference, `${path}: the Classic profile Brownlow read exists`).toBeTruthy();
        if (!reference) continue;
        const o = await open(ctx, { path, expect: 200 });
        try {
          const read = await readDesignProfileBrownlow(o.page);
          const keys = Object.keys(reference);
          const bad = keys.filter((k) => read.cells[k] !== reference[k]).map((k) => `${k}: Classic "${reference[k]}", design "${read.cells[k] ?? 'no cell'}"`);
          expect.soft(keys.length, `${path}: Classic shows at least one Brownlow cell`).toBeGreaterThan(0);
          expect.soft(bad, `${path} P4-I-1 (d): the Brownlow cells equal Classic`).toEqual([]);
          expect.soft(read.marked, `${path} P4-I-1 (d): a Brownlow cell carries data-not-recorded`).toEqual([]);
          record('profile', path, { classicKeys: keys.length, designKeys: Object.keys(read.cells).length, bad, marked: read.marked });
        } finally {
          await o.page.close();
        }
      }
    });
  }

  return { classicPass, parityPass, e4Pass, crossRoutePass, layoutPass, profileBrownlowPass };
}
