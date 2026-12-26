// tests | ISSUE-388 site design resolution, preview claims, staff paths and build resolver tests
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { describe, expect, it } from 'vitest';

// AFLDB-ISSUE-388 plan section 5.2: no other suite covers site design resolution.

// ---- BEGIN runtime cases (effective design, preview claim, isStaffPath, coverage manifest) ----
import { afterEach, beforeEach, vi } from 'vitest';

import { signClaim, verifyClaim, type AccessClaim } from '@/lib/auth/tokens';
import {
  PREVIEW_CLAIM_EPOCH,
  PREVIEW_COOKIE,
  PREVIEW_TTL_SECONDS,
  builtSiteDesign as runtimeBuiltSiteDesign,
  getEffectiveSiteDesign,
  getSiteDesignState,
  PREVIEW_INSECURE_ORIGIN_MESSAGE,
  parsePreviewClaimSub,
  previewBlockedReason,
  previewClaimSub,
  previewOriginIsSecure,
} from '@/lib/site-design';
import { isStaffPath } from '@/lib/site-nav-model';

const runtime = vi.hoisted(() => ({
  draft: false,
  cookie: undefined as string | undefined,
  user: null as unknown,
  userThrows: undefined as unknown,
  cookiesRead: 0,
  userRead: 0,
}));

const SECRET = 'preview-test-secret-0123456789abcdef-xyz';

vi.mock('next/headers', () => ({
  draftMode: vi.fn(async () => ({ isEnabled: runtime.draft })),
  cookies: vi.fn(async () => {
    runtime.cookiesRead += 1;
    return {
      get: (name: string) => (name === 'afldb_design_preview' && runtime.cookie !== undefined
        ? { name, value: runtime.cookie }
        : undefined),
    };
  }),
}));

vi.mock('@/lib/auth/session', () => ({
  getAdminUser: vi.fn(async () => {
    runtime.userRead += 1;
    if (runtime.userThrows !== undefined) throw runtime.userThrows;
    return runtime.user;
  }),
  sessionSecret: () => SECRET,
}));

const superAdmin = { id: 1, email: 'root@example.com', role: 'super_admin', canManageAdmins: true, mustChangePassword: false };

function mintPreview(sub: string, overrides: Partial<AccessClaim> = {}): Promise<string> {
  return signClaim({
    v: 1,
    kind: 'preview',
    sub,
    exp: Math.floor(Date.now() / 1000) + PREVIEW_TTL_SECONDS,
    epoch: PREVIEW_CLAIM_EPOCH,
    ...overrides,
  }, SECRET);
}

describe('site design runtime: effective design resolver (AFLDB-ISSUE-388 3.5)', () => {
  beforeEach(() => {
    runtime.draft = false;
    runtime.cookie = undefined;
    runtime.user = superAdmin;
    runtime.userThrows = undefined;
    runtime.cookiesRead = 0;
    runtime.userRead = 0;
    delete process.env.AFLDB_SITE_DESIGN_BUILT;
  });

  afterEach(() => {
    delete process.env.AFLDB_SITE_DESIGN_BUILT;
  });

  const LIVE = { built: 'classic', effective: 'classic', draftMode: true, preview: null };

  it('Draft Mode off returns the built design and reads no cookie and no session', async () => {
    process.env.AFLDB_SITE_DESIGN_BUILT = 'club-archive';
    runtime.cookie = await mintPreview('1:stats-desk');

    expect(await getSiteDesignState()).toEqual({
      built: 'club-archive', effective: 'club-archive', draftMode: false, preview: null,
    });
    expect(await getEffectiveSiteDesign()).toBe('club-archive');
    expect(runtime.cookiesRead).toBe(0);
    expect(runtime.userRead).toBe(0);
  });

  it('builtSiteDesign is classic when the build constant is undefined or not a design', () => {
    expect(runtimeBuiltSiteDesign()).toBe('classic');
    process.env.AFLDB_SITE_DESIGN_BUILT = '';
    expect(runtimeBuiltSiteDesign()).toBe('classic');
    process.env.AFLDB_SITE_DESIGN_BUILT = 'garbage';
    expect(runtimeBuiltSiteDesign()).toBe('classic');
    process.env.AFLDB_SITE_DESIGN_BUILT = 'stats-desk';
    expect(runtimeBuiltSiteDesign()).toBe('stats-desk');
  });

  it('Draft Mode on with a valid claim returns the preview design', async () => {
    runtime.draft = true;
    runtime.cookie = await mintPreview('1:stats-desk');

    expect(await getSiteDesignState()).toEqual({
      built: 'classic', effective: 'stats-desk', draftMode: true, preview: 'stats-desk',
    });
    expect(await getEffectiveSiteDesign()).toBe('stats-desk');
  });

  it('a preview claim minted at the named epoch verifies without a minimum epoch', async () => {
    // R4-388-09: epoch is a documented constant and verifyClaim is called
    // without minEpoch, so the beta kill-switch epoch cannot reach a preview.
    expect(PREVIEW_CLAIM_EPOCH).toBe(1);
    const token = await mintPreview('1:footy-record');
    const claim = await verifyClaim(token, SECRET, { kind: 'preview' });
    expect(claim?.epoch).toBe(PREVIEW_CLAIM_EPOCH);
    expect(PREVIEW_TTL_SECONDS).toBe(2 * 3600);
    expect(PREVIEW_COOKIE).toBe('afldb_design_preview');
  });

  it('Draft Mode on falls back to the live design for every unauthorised or invalid claim', async () => {
    runtime.draft = true;
    const valid = await mintPreview('1:stats-desk');

    // No session.
    runtime.user = null;
    runtime.cookie = valid;
    expect(await getSiteDesignState()).toEqual(LIVE);

    // A session without the capability (a plain admin, a contributor).
    for (const role of ['admin', 'contributor']) {
      runtime.user = { ...superAdmin, role, canManageAdmins: false };
      expect(await getSiteDesignState()).toEqual(LIVE);
    }

    // A pending temporary password.
    runtime.user = { ...superAdmin, mustChangePassword: true };
    expect(await getSiteDesignState()).toEqual(LIVE);

    runtime.user = superAdmin;

    // No cookie, a malformed cookie, a tampered signature.
    runtime.cookie = undefined;
    expect(await getSiteDesignState()).toEqual(LIVE);
    runtime.cookie = 'not-a-token';
    expect(await getSiteDesignState()).toEqual(LIVE);
    runtime.cookie = `${valid.slice(0, -2)}AA`;
    expect(await getSiteDesignState()).toEqual(LIVE);

    // Signed with another secret.
    runtime.cookie = await signClaim({
      v: 1, kind: 'preview', sub: '1:stats-desk',
      exp: Math.floor(Date.now() / 1000) + 600, epoch: 1,
    }, 'a-completely-different-secret-0123456789');
    expect(await getSiteDesignState()).toEqual(LIVE);

    // Expired.
    runtime.cookie = await mintPreview('1:stats-desk', { exp: Math.floor(Date.now() / 1000) - 10 });
    expect(await getSiteDesignState()).toEqual(LIVE);

    // Another admin's claim.
    runtime.cookie = await mintPreview('2:stats-desk');
    expect(await getSiteDesignState()).toEqual(LIVE);

    // An unknown design, and a malformed sub.
    runtime.cookie = await mintPreview('1:not-a-design');
    expect(await getSiteDesignState()).toEqual(LIVE);
    runtime.cookie = await mintPreview('stats-desk');
    expect(await getSiteDesignState()).toEqual(LIVE);

    // A token of another kind never stands in for a preview.
    runtime.cookie = await mintPreview('1:stats-desk', { kind: 'admin' });
    expect(await getSiteDesignState()).toEqual(LIVE);
    runtime.cookie = await mintPreview('1:stats-desk', { kind: 'beta' });
    expect(await getSiteDesignState()).toEqual(LIVE);
  });

  it('a session read that throws returns the live design, with Draft Mode still reported on', async () => {
    runtime.draft = true;
    runtime.cookie = await mintPreview('1:stats-desk');
    runtime.userThrows = new Error('database unreachable');

    expect(await getSiteDesignState()).toEqual(LIVE);
    expect(await getEffectiveSiteDesign()).toBe('classic');
  });

  it("Next's control-flow errors are rethrown, never swallowed", async () => {
    runtime.draft = true;
    runtime.cookie = await mintPreview('1:stats-desk');
    runtime.userThrows = Object.assign(new Error('NEXT_REDIRECT'), {
      digest: 'NEXT_REDIRECT;replace;/admin/login;307;',
    });

    await expect(getSiteDesignState()).rejects.toThrow('NEXT_REDIRECT');
  });
});

describe('site design runtime: preview claim encoding (AFLDB-ISSUE-388 3.5)', () => {
  it('round-trips "<adminId>:<design>" and parses strictly', () => {
    expect(previewClaimSub(5, 'stats-desk')).toBe('5:stats-desk');
    expect(parsePreviewClaimSub('5:stats-desk')).toEqual({ adminId: 5, design: 'stats-desk' });
    for (const design of ['classic', 'footy-record', 'stats-desk', 'club-archive'] as const) {
      expect(parsePreviewClaimSub(previewClaimSub(42, design))).toEqual({ adminId: 42, design });
    }
    for (const bad of ['', '5', ':classic', '0:classic', '05:classic', 'x:classic', '5:garbage', '5:', '-1:classic', '1.5:classic', null, undefined, 5]) {
      expect(parsePreviewClaimSub(bad)).toBeNull();
    }
  });

  it('kind isolation: a preview token never verifies as beta or admin, and vice versa', async () => {
    const preview = await mintPreview('1:classic');
    expect(await verifyClaim(preview, SECRET, { kind: 'preview' })).not.toBeNull();
    expect(await verifyClaim(preview, SECRET, { kind: 'beta' })).toBeNull();
    expect(await verifyClaim(preview, SECRET, { kind: 'admin' })).toBeNull();

    for (const kind of ['beta', 'admin'] as const) {
      const other = await mintPreview('1:classic', { kind });
      expect(await verifyClaim(other, SECRET, { kind })).not.toBeNull();
      expect(await verifyClaim(other, SECRET, { kind: 'preview' })).toBeNull();
    }
  });
});

describe('site design runtime: preview needs a secure context (PR #41 review)', () => {
  const h = (values: Record<string, string>) => new Headers(values);
  it('is secure over https or on a loopback host, and not on a plain-HTTP LAN or other host', () => {
    const secure: Record<string, string>[] = [
      { 'x-forwarded-proto': 'https', host: 'afldb.com' },
      { 'x-forwarded-proto': 'https, http', 'x-forwarded-host': 'beta.afldb.com' },
      { 'x-forwarded-proto': 'http', host: 'localhost:3100' },
      { 'x-forwarded-proto': 'http', host: '127.0.0.1:3891' },
      { 'x-forwarded-proto': 'http', host: '127.8.9.10' },
      { 'x-forwarded-proto': 'http', host: '[::1]:3100' },
      { 'x-forwarded-proto': 'http', host: 'admin.localhost:3100' },
      { 'x-forwarded-proto': 'http', 'x-forwarded-host': 'LOCALHOST:3100, 10.0.40.100:8090', host: '10.0.40.100:8090' },
    ];
    const insecure: Record<string, string>[] = [
      { 'x-forwarded-proto': 'http', host: '10.0.40.100:8090' },
      { 'x-forwarded-proto': 'http', 'x-forwarded-host': '10.0.40.100:8090', host: '127.0.0.1:3100' },
      { 'x-forwarded-proto': 'http', host: 'dev-insecure.invalid:3893' },
      { 'x-forwarded-proto': 'http', host: 'localhost.example.com' },
      { 'x-forwarded-proto': 'http', host: '127.0.0.1.nip.io' },
      { 'x-forwarded-proto': 'http' },
      { host: 'bad host:x' },
    ];
    for (const values of secure) expect(previewOriginIsSecure(h(values)), JSON.stringify(values)).toBe(true);
    for (const values of insecure) expect(previewOriginIsSecure(h(values)), JSON.stringify(values)).toBe(false);
  });

  it('previewBlockedReason is the message on an insecure origin, null on a secure one, and null under next dev', () => {
    const lan = h({ 'x-forwarded-proto': 'http', host: '10.0.40.100:8090' });
    expect(previewBlockedReason(lan)).toBe(PREVIEW_INSECURE_ORIGIN_MESSAGE);
    expect(previewBlockedReason(h({ 'x-forwarded-proto': 'http', host: 'localhost:3100' }))).toBeNull();
    vi.stubEnv('NODE_ENV', 'development');
    try {
      expect(previewBlockedReason(lan)).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe('site design runtime: isStaffPath (AFLDB-ISSUE-388 3.4)', () => {
  it('is true for /admin, /beta and anything beneath them on a segment boundary', () => {
    for (const path of ['/admin', '/admin/x', '/admin/settings', '/beta', '/beta/a/b']) {
      expect(isStaffPath(path), path).toBe(true);
    }
  });

  it('is false for public paths, including look-alike prefixes', () => {
    for (const path of ['/', '/administrator', '/betas', '/aflw', '/players/1', '/beta-programme', '/api/admin']) {
      expect(isStaffPath(path), path).toBe(false);
    }
  });
});
// ---- END runtime cases ----

// ---- BEGIN P1b nav, tray and coverage cases ----
import * as cfs from 'node:fs';
import * as cpath from 'node:path';

import { getGridAudienceForNav } from '@/db/queries/site-settings';
import { SITE_DESIGN_COVERAGE, uncoveredRoutes } from '@/lib/site-design-coverage';
import { SITE_DESIGN_READINESS, SITE_DESIGNS, type SiteDesign } from '@/lib/site-design-names';
import {
  AFLW_PRIMARY_NAV,
  COMPARE_TRAY_STORAGE_KEY,
  DESIGN_NAV_LABELS,
  PRIMARY_NAV,
  QUICK_TABS,
  TOOL_NAV,
  compareTrayHref,
  designNavLabel,
  parseCompareTray,
  toolNavFor,
} from '@/lib/site-nav-model';

const settingsDb = vi.hoisted(() => ({
  rows: [] as { key: string; value: unknown }[],
  throws: undefined as unknown,
}));

// getGridAudienceForNav reads through getSiteSettings -> sql; the public pool is stubbed here.
vi.mock('@/db/client', () => ({
  sql: vi.fn(async () => {
    if (settingsDb.throws !== undefined) throw settingsDb.throws;
    return settingsDb.rows;
  }),
}));
vi.mock('@/db/authClient', () => ({ authSql: vi.fn() }));

describe('site nav model: TOOL_NAV and toolNavFor (AFLDB-ISSUE-388 3.7)', () => {
  it('TOOL_NAV is Search, Compare, Grid Solver in that order, with only Grid Solver audience-gated', () => {
    expect(TOOL_NAV.map((item) => item.href)).toEqual(['/search', '/players/compare', '/grid-solver']);
    expect(TOOL_NAV.map((item) => item.label)).toEqual(['Search', 'Compare', 'Grid Solver']);
    expect(TOOL_NAV.filter((item) => item.audienceGated).map((item) => item.href)).toEqual(['/grid-solver']);
  });

  it("toolNavFor('public') includes Grid Solver; toolNavFor('omit') excludes it and keeps the rest in order", () => {
    expect(toolNavFor('public').map((item) => item.href)).toEqual(['/search', '/players/compare', '/grid-solver']);
    expect(toolNavFor('omit').map((item) => item.href)).toEqual(['/search', '/players/compare']);
  });

  it('toolNavFor returns plain nav items (no audienceGated flag leaks to a shell)', () => {
    for (const item of toolNavFor('public')) expect(Object.keys(item).sort()).toEqual(['href', 'label']);
  });
});

describe('site nav model: DESIGN_NAV_LABELS and designNavLabel (plan I-5)', () => {
  const item = (href: string) => PRIMARY_NAV.find((entry) => entry.href === href)!;

  it('maps the Club Archive and Stats Desk labels and leaves Footy Record unchanged', () => {
    expect(designNavLabel('club-archive', item('/players'))).toBe('People');
    expect(designNavLabel('club-archive', item('/venues'))).toBe('Grounds');
    expect(designNavLabel('club-archive', item('/draft'))).toBe('Drafts');
    expect(designNavLabel('stats-desk', { href: '/', label: 'AFL' })).toBe('VFL/AFL');
    expect(DESIGN_NAV_LABELS['footy-record']).toEqual({});
  });

  it('falls back to the item label for an unmapped href and always for Classic', () => {
    expect(designNavLabel('club-archive', item('/clubs'))).toBe('Clubs');
    expect(designNavLabel('stats-desk', item('/players'))).toBe('Players');
    expect(designNavLabel('footy-record', item('/draft'))).toBe('Draft');
    expect(designNavLabel('classic', item('/players'))).toBe('Players');
  });

  it('every relabelled href is a destination in the nav model (PRIMARY_NAV, or the root in the AFLW list / quick tabs)', () => {
    const known = new Set([...PRIMARY_NAV, ...AFLW_PRIMARY_NAV, ...QUICK_TABS].map((entry) => entry.href));
    for (const [design, labels] of Object.entries(DESIGN_NAV_LABELS)) {
      for (const href of Object.keys(labels)) expect(known.has(href), `${design} ${href}`).toBe(true);
    }
    // Every Club Archive relabel targets a PRIMARY_NAV item itself.
    for (const href of Object.keys(DESIGN_NAV_LABELS['club-archive'])) {
      expect(PRIMARY_NAV.some((entry) => entry.href === href), href).toBe(true);
    }
  });
});

describe('site nav model: compare tray (D-388-4, plan I-7)', () => {
  it('keys the tray on afldb-compare', () => {
    expect(COMPARE_TRAY_STORAGE_KEY).toBe('afldb-compare');
  });

  it('builds a/b hrefs from two numeric ids, as numbers or canonical strings', () => {
    expect(compareTrayHref([12, 345])).toBe('/players/compare?a=12&b=345');
    expect(compareTrayHref(['12', '345'])).toBe('/players/compare?a=12&b=345');
    expect(compareTrayHref([1, '2147483647'])).toBe('/players/compare?a=1&b=2147483647');
  });

  it('a lone id gives a lone a (the compare page pre-fills the first picker); none gives null', () => {
    expect(compareTrayHref([7])).toBe('/players/compare?a=7');
    expect(compareTrayHref([])).toBeNull();
  });

  it('dedupes and keeps at most the first two valid ids', () => {
    expect(compareTrayHref([5, 5])).toBe('/players/compare?a=5');
    expect(compareTrayHref([5, '5', 6])).toBe('/players/compare?a=5&b=6');
    expect(compareTrayHref([1, 2, 3, 4])).toBe('/players/compare?a=1&b=2');
    expect(compareTrayHref(['x', 1, 'y', 2, 3])).toBe('/players/compare?a=1&b=2');
  });

  it('refuses anything that is not a canonical positive int4 id', () => {
    const bad: unknown[] = [
      '0', '-1', '01', '1.5', '2147483648', '12345678901', 'abc', '', ' 1', '1 ', '1e3', '0x1',
      0, -1, 1.5, 2147483648, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1,
      null, undefined, true, {}, [], { id: 1 }, ['1'], () => 1,
    ];
    for (const value of bad) expect(compareTrayHref([value]), String(value)).toBeNull();
    expect(compareTrayHref([...bad, 9])).toBe('/players/compare?a=9');
  });

  it('parseCompareTray reads a JSON array of canonical ids, at most two, and treats garbage as empty', () => {
    expect(parseCompareTray('[3,4]')).toEqual([3, 4]);
    expect(parseCompareTray('["3","4",5]')).toEqual([3, 4]);
    expect(parseCompareTray('[3,3,4]')).toEqual([3, 4]);
    expect(parseCompareTray('[0,"abc",-2,7]')).toEqual([7]);
    for (const raw of [null, '', 'not json', '{"a":1}', '3', '"3"', 'null', '{', '[', '[null]', '[[1]]']) {
      expect(parseCompareTray(raw), String(raw)).toEqual([]);
    }
  });
});

describe('getGridAudienceForNav (AFLDB-ISSUE-388 3.7, D-388-2)', () => {
  beforeEach(() => {
    settingsDb.rows = [];
    settingsDb.throws = undefined;
  });

  it("is 'public' only when the stored grid audience is exactly public", async () => {
    settingsDb.rows = [{ key: 'grid_solver.audience', value: 'public' }];
    expect(await getGridAudienceForNav()).toBe('public');
    settingsDb.rows = [{ key: 'grid_solver.audience', value: '"public"' }];
    expect(await getGridAudienceForNav()).toBe('public');
  });

  it("is 'omit' for every other audience, an unknown value, and an absent row", async () => {
    for (const value of ['super_admin', 'admin', 'staff', 'Public', 'everyone', '', null, 1]) {
      settingsDb.rows = [{ key: 'grid_solver.audience', value }];
      expect(await getGridAudienceForNav(), String(value)).toBe('omit');
    }
    settingsDb.rows = [];
    expect(await getGridAudienceForNav()).toBe('omit');
  });

  it("is 'omit' when the settings read throws, including a permission error and a dead pool", async () => {
    for (const error of [new Error('connection terminated'), Object.assign(new Error('denied'), { code: '42501' })]) {
      settingsDb.throws = error;
      expect(await getGridAudienceForNav()).toBe('omit');
    }
  });

  it('does not read the session or cookies', async () => {
    runtime.cookiesRead = 0;
    runtime.userRead = 0;
    settingsDb.rows = [{ key: 'grid_solver.audience', value: 'public' }];
    await getGridAudienceForNav();
    expect(runtime.cookiesRead).toBe(0);
    expect(runtime.userRead).toBe(0);
  });
});

// P5 (AFLDB-ISSUE-388, P5-I-2, R11-388-14): routes that only redirect. They are listed in the manifest for every
// non-Classic design (so 3.3 (1) can be met) and have no page branch, no dispatcher and no presentation.
const REDIRECT_ONLY_ROUTES = ['/advanced-search'] as const;

describe('site design coverage manifest (plan 3.3 (1))', () => {
  const appDir = cpath.resolve(__dirname, '..', 'src', 'app');

  /** Route patterns of every public page.tsx: route groups stripped, admin and beta excluded. */
  function publicRoutes(): string[] {
    const routes: string[] = [];
    const walk = (dir: string, segments: string[]) => {
      for (const entry of cfs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          walk(cpath.join(dir, entry.name), [...segments, entry.name]);
        } else if (entry.name === 'page.tsx') {
          const route = segments.filter((segment) => !/^\(.*\)$/.test(segment));
          if (route[0] === 'admin' || route[0] === 'beta') continue;
          routes.push(`/${route.join('/')}`);
        }
      }
    };
    walk(appDir, []);
    return routes.sort();
  }

  const NON_CLASSIC: SiteDesign[] = SITE_DESIGNS.map((option) => option.value).filter((value) => value !== 'classic');

  it('lists exactly the public page.tsx routes found on disk', () => {
    expect(Object.keys(SITE_DESIGN_COVERAGE).sort()).toEqual(publicRoutes());
  });

  it('P2, P3, P4 and the P5 redirect-only route (ISSUE-388): converted routes list their landed designs, no other route lists any, and the readiness map is the reviewed one', async () => {
    const P2 = ['/', '/draft', '/draft/[year]', '/players/[slug]', '/players/[slug]/matches'];
    const P3 = [
      '/seasons', '/seasons/[year]', '/clubs', '/clubs/[slug]', '/clubs/compare',
      '/venues', '/venues/[slug]', '/coaches', '/coaches/[slug]', '/coaches/compare',
    ];
    // AFLDB-ISSUE-411: the fixture route lands with all three designs in one change.
    const ISSUE411 = ['/seasons/[year]/fixtures', '/seasons/[year]/fixtures/by-club'];
    const converted = [...P2, ...P3, ...ISSUE411];
    // P4: each design's fourteen routes join the manifest when that design lands (P4 plan section 7, Manifest row).
    const P4 = [
      '/records', '/records/[category]', '/records/after-the-siren', '/records/coaches', '/records/family', '/records/father-son',
      '/records/first-kick-goal', '/awards', '/awards/[slug]', '/awards/[slug]/[season]', '/brownlow', '/brownlow/[year]',
      '/hall-of-fame', '/honour-teams/[slug]',
    ];
    const P4_LANDED = ['footy-record', 'stats-desk', 'club-archive'];
    // P5 (plan section 7, Manifest row): each design's eight rendered routes join the manifest when that design lands.
    const P5_RENDERED = P5_PAGES.map((p) => p.replace(/^src\/app/, '').replace(/\/page\.tsx$/, ''));
    const P5_LANDED = ['footy-record', 'stats-desk', 'club-archive'];
    // P6 (plan section 7, E1-mid and manifest row): the twelve P6 routes join the manifest per design as it lands.
    const P6_RENDERED = P6_PAGES.map((p) => p.replace(/^src\/app/, '').replace(/\/page\.tsx$/, ''));
    const P6_LANDED = ['footy-record', 'stats-desk', 'club-archive'];
    for (const [route, designs] of Object.entries(SITE_DESIGN_COVERAGE)) {
      // P5: the eight rendered routes list the designs landed so far; `/advanced-search` is redirect-only.
      const expected = converted.includes(route) ? ['club-archive', 'footy-record', 'stats-desk']
        : P4.includes(route) || (REDIRECT_ONLY_ROUTES as readonly string[]).includes(route) ? P4_LANDED
          : P5_RENDERED.includes(route) ? P5_LANDED : P6_RENDERED.includes(route) ? P6_LANDED : [];
      expect([...designs].sort(), route).toEqual([...expected].sort());
    }
    // One entry per design; an entry changes only in that design's own reviewed P6 readiness commit (plan 3.3, P6-I-10).
    const { SITE_DESIGN_READINESS } = await import('@/lib/site-design-names');
    expect(SITE_DESIGN_READINESS).toEqual({ classic: true, 'footy-record': true, 'stats-desk': true, 'club-archive': true });
  });

  it('every value holds only known, non-Classic designs', () => {
    for (const [route, designs] of Object.entries(SITE_DESIGN_COVERAGE)) {
      for (const design of designs) expect(NON_CLASSIC, `${route} ${design}`).toContain(design);
    }
  });

  it('uncoveredRoutes returns a route that lacks the design, and none once it is covered', () => {
    const manifest = { '/a': ['stats-desk'], '/b': [], '/c': ['stats-desk', 'club-archive'] } as const;
    expect(uncoveredRoutes('stats-desk', manifest)).toEqual(['/b']);
    expect(uncoveredRoutes('club-archive', manifest)).toEqual(['/a', '/b']);
    expect(uncoveredRoutes('footy-record', manifest)).toEqual(['/a', '/b', '/c']);
    expect(uncoveredRoutes('classic', manifest)).toEqual([]);
    expect(uncoveredRoutes('stats-desk', { '/a': ['stats-desk'] })).toEqual([]);
  });

  it('every non-Classic design marked ready has no uncovered routes', () => {
    for (const design of NON_CLASSIC) {
      if (SITE_DESIGN_READINESS[design]) expect(uncoveredRoutes(design), design).toEqual([]);
    }
  });
});
// ---- END P1b nav, tray and coverage cases ----

// ---- BEGIN build resolver cases (tools/build/resolve-site-design.ts) ----
import * as bfs from 'node:fs';
import * as bos from 'node:os';
import * as bpath from 'node:path';

import config, { builtSiteDesign, isNextTypegenProcess } from '../next.config';
import {
  SITE_DESIGN_BUILD_RECORD,
  SiteDesignResolutionError,
  decodeStoredSiteDesign,
  redactSecret,
  resolveSiteDesign,
  runResolver,
} from '../tools/build/resolve-site-design';

const ALL_READY = { classic: true, 'footy-record': true, 'stats-desk': true, 'club-archive': true };
// The refusal cases pass this map rather than read the live constant (RA-02, 19 Dec 2026): once the P6 readiness commits
// mark the designs ready, no real design is unready, and the refusals must stay tested.
const ONLY_CLASSIC_READY = { classic: true, 'footy-record': false, 'stats-desk': false, 'club-archive': false };
const stored = (value: unknown) => async () => value;
const neverRead = async () => {
  throw new Error('the database must not be read');
};

async function withTempDir<T>(fn: (dir: string) => T | Promise<T>): Promise<T> {
  const dir = bfs.mkdtempSync(bpath.join(bos.tmpdir(), 'afldb-388-build-'));
  try {
    return await fn(dir);
  } finally {
    bfs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('site design build resolver: resolveSiteDesign (plan 3.2.1)', () => {
  it('a ready stored value resolves from the database', async () => {
    await expect(resolveSiteDesign({ env: {}, readStored: stored('classic') }))
      .resolves.toEqual({ design: 'classic', source: 'db' });
    await expect(resolveSiteDesign({ env: {}, readStored: stored('stats-desk'), readiness: ALL_READY }))
      .resolves.toEqual({ design: 'stats-desk', source: 'db' });
  });

  it('an absent row resolves classic from the database', async () => {
    await expect(resolveSiteDesign({ env: {}, readStored: stored(undefined) }))
      .resolves.toEqual({ design: 'classic', source: 'db' });
  });

  it('an explicit AFLDB_SITE_DESIGN wins and the database is not read', async () => {
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN: 'footy-record' }, readStored: neverRead, readiness: ALL_READY,
    })).resolves.toEqual({ design: 'footy-record', source: 'env' });
    await expect(resolveSiteDesign({ env: { AFLDB_SITE_DESIGN: 'classic' }, readStored: neverRead }))
      .resolves.toEqual({ design: 'classic', source: 'env' });
  });

  it('an empty AFLDB_SITE_DESIGN counts as unset', async () => {
    await expect(resolveSiteDesign({ env: { AFLDB_SITE_DESIGN: '' }, readStored: stored('classic') }))
      .resolves.toEqual({ design: 'classic', source: 'db' });
  });

  it('an unready design needs the unready switch, then resolves env-unready', async () => {
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN: 'club-archive', AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' }, readStored: neverRead,
      readiness: ONLY_CLASSIC_READY,
    })).resolves.toEqual({ design: 'club-archive', source: 'env-unready' });
  });

  it('an unready env design without the switch is refused (anything but "1" is not the switch)', async () => {
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN: 'club-archive' }, readStored: neverRead, readiness: ONLY_CLASSIC_READY,
    })).rejects.toThrow(/not ready to publish/);
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN: 'club-archive', AFLDB_SITE_DESIGN_ALLOW_UNREADY: 'true' }, readStored: neverRead,
      readiness: ONLY_CLASSIC_READY,
    })).rejects.toThrow(/not ready to publish/);
  });

  it('the unready switch does not make a ready design env-unready', async () => {
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN: 'classic', AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' }, readStored: neverRead,
    })).resolves.toEqual({ design: 'classic', source: 'env' });
    // A non-Classic design once marked ready resolves as an ordinary env design, switch or not (RA-02).
    for (const allow of ['1', undefined]) {
      await expect(resolveSiteDesign({
        env: { AFLDB_SITE_DESIGN: 'stats-desk', AFLDB_SITE_DESIGN_ALLOW_UNREADY: allow }, readStored: neverRead,
        readiness: ALL_READY,
      })).resolves.toEqual({ design: 'stats-desk', source: 'env' });
    }
  });

  it('an unready STORED selection is refused, with or without the switch', async () => {
    await expect(resolveSiteDesign({ env: {}, readStored: stored('stats-desk'), readiness: ONLY_CLASSIC_READY }))
      .rejects.toThrow(/not ready to publish/);
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' }, readStored: stored('stats-desk'),
      readiness: ONLY_CLASSIC_READY,
    })).rejects.toThrow(/not ready to publish/);
  });

  it('a stored value that is not a known design fails, never falls back', async () => {
    for (const garbage of ['Classic', 'nope', '', 42, null, true, { design: 'classic' }, ['classic']]) {
      await expect(resolveSiteDesign({ env: {}, readStored: stored(garbage) }))
        .rejects.toThrow(/not a known site design/);
    }
  });

  it('an AFLDB_SITE_DESIGN that is not a known design is refused before any database read', async () => {
    for (const garbage of ['Classic', ' classic', 'footy', 'classic ', '0']) {
      await expect(resolveSiteDesign({ env: { AFLDB_SITE_DESIGN: garbage }, readStored: neverRead }))
        .rejects.toThrow(/not a known site design/);
    }
  });

  it('a database read error fails as a refusal, never falls back to classic', async () => {
    const failing = async () => {
      throw new Error('connect ECONNREFUSED 127.0.0.1:5432');
    };
    const error = await resolveSiteDesign({ env: {}, readStored: failing }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SiteDesignResolutionError);
    expect((error as Error).message).toMatch(/Could not read site\.frontend_design/);
    expect((error as Error).message).toMatch(/ECONNREFUSED/);
  });

  // AFLDB-ISSUE-393: the admin writers store site_settings values double-encoded (postgres.js stringifies a
  // jsonb parameter that is already JSON text), so `value::text` of a saved design is `"\"classic\""`.
  // The resolver must decode that exactly as the app does (JSON parse, then fromStore) and stay fail-closed.
  const fromText = (text: string) => async () => decodeStoredSiteDesign(text);

  it('decodes a single-encoded and a double-encoded stored value alike (ISSUE-393)', async () => {
    expect(decodeStoredSiteDesign('"classic"')).toBe('classic');
    expect(decodeStoredSiteDesign('"\\"classic\\""')).toBe('classic');
    await expect(resolveSiteDesign({ env: {}, readStored: fromText('"classic"') }))
      .resolves.toEqual({ design: 'classic', source: 'db' });
    // The exact text afldb_dev holds after an admin save on 10 Dec 2026.
    await expect(resolveSiteDesign({ env: {}, readStored: fromText('"\\"classic\\""') }))
      .resolves.toEqual({ design: 'classic', source: 'db' });
  });

  it('every design survives single and double encoding unchanged (ISSUE-393)', () => {
    for (const { value: design } of SITE_DESIGNS) {
      expect(decodeStoredSiteDesign(JSON.stringify(design))).toBe(design);
      expect(decodeStoredSiteDesign(JSON.stringify(JSON.stringify(design)))).toBe(design);
    }
  });

  it('a double-encoded unready stored design is still refused as not ready (ISSUE-393)', async () => {
    await expect(resolveSiteDesign({
      env: {}, readStored: fromText(JSON.stringify(JSON.stringify('stats-desk'))), readiness: ONLY_CLASSIC_READY,
    })).rejects.toThrow(/not ready to publish/);
  });

  it('an unknown stored design fails single- or double-encoded, and triple encoding is not unwrapped (ISSUE-393)', async () => {
    const texts = [
      '"nope"', JSON.stringify(JSON.stringify('nope')), '"Classic"', JSON.stringify(JSON.stringify('Classic')),
      'null', JSON.stringify('null'), '42', '"[\\"classic\\"]"', JSON.stringify(JSON.stringify(JSON.stringify('classic'))),
    ];
    for (const text of texts) {
      await expect(resolveSiteDesign({ env: {}, readStored: fromText(text) }))
        .rejects.toThrow(/not a known site design/);
    }
  });

  it('malformed stored text fails as a refusal, never falls back (ISSUE-393)', async () => {
    for (const text of ['classic', '"classic', '', '{']) {
      expect(() => decodeStoredSiteDesign(text)).toThrow();
      const error = await resolveSiteDesign({ env: {}, readStored: fromText(text) }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(SiteDesignResolutionError);
      expect((error as Error).message).toMatch(/Could not read site\.frontend_design/);
    }
  });

  it('an absent row still resolves classic (ISSUE-393)', async () => {
    await expect(resolveSiteDesign({ env: {}, readStored: stored(undefined) }))
      .resolves.toEqual({ design: 'classic', source: 'db' });
  });

  it('redactSecret removes every occurrence of the DSN and tolerates no secret', () => {
    const dsn = 'postgres://user:pa55@db.example:5432/afldb';
    expect(redactSecret(`bad ${dsn} and ${dsn}`, dsn)).toBe('bad [redacted] and [redacted]');
    expect(redactSecret('plain', undefined)).toBe('plain');
    expect(redactSecret('plain', '')).toBe('plain');
  });
});

describe('site design build resolver: runResolver modes', () => {
  const fixedNow = () => new Date('2026-12-08T01:02:03.000Z');

  it('default mode writes the record and prints one summary line', async () => {
    await withTempDir(async (dir) => {
      const out: string[] = [];
      const code = await runResolver({
        argv: [], env: {}, cwd: dir, readStored: stored('classic'), now: fixedNow, stdout: (l) => out.push(l),
      });
      expect(code).toBe(0);
      expect(out).toHaveLength(1);
      expect(out[0]).toMatch(/design=classic source=db/);
      const record = JSON.parse(bfs.readFileSync(bpath.join(dir, SITE_DESIGN_BUILD_RECORD), 'utf8'));
      expect(record).toEqual({ design: 'classic', source: 'db', readAt: '2026-12-08T01:02:03.000Z' });
    });
  });

  it('--check writes nothing and prints exactly one line of JSON', async () => {
    await withTempDir(async (dir) => {
      const out: string[] = [];
      const code = await runResolver({
        argv: ['--check'], env: { AFLDB_SITE_DESIGN: 'footy-record', AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' },
        cwd: dir, readStored: neverRead, readiness: ONLY_CLASSIC_READY, stdout: (l) => out.push(l),
      });
      expect(code).toBe(0);
      expect(out).toEqual(['{"design":"footy-record","source":"env-unready"}']);
      expect(bfs.readdirSync(dir)).toEqual([]);
    });
  });

  it('a refusal exits non-zero, explains on stderr and writes nothing (both modes)', async () => {
    await withTempDir(async (dir) => {
      for (const argv of [[], ['--check']]) {
        const out: string[] = [];
        const err: string[] = [];
        const code = await runResolver({
          argv, env: {}, cwd: dir, readStored: stored('nope'), stdout: (l) => out.push(l), stderr: (l) => err.push(l),
        });
        expect(code).toBe(1);
        expect(out).toEqual([]);
        expect(err.join('\n')).toMatch(/REFUSED.*not a known site design/);
      }
      expect(bfs.readdirSync(dir)).toEqual([]);
    });
  });

  it('a write failure is a refusal, not a silent success', async () => {
    const err: string[] = [];
    const code = await runResolver({
      argv: [], env: {}, cwd: 'unused', readStored: stored('classic'), stderr: (l) => err.push(l),
      writeRecord: () => {
        throw new Error('EACCES');
      },
    });
    expect(code).toBe(1);
    expect(err.join('\n')).toMatch(/Could not write site-design\.build\.json: EACCES/);
  });
});

describe('site design build input in next.config.ts (plan 3.2.2, R4-388-01, R3-388-07)', () => {
  const BUILD = 'phase-production-build';
  const NEXT_BIN = '/repo/node_modules/next/dist/bin/next';
  const record = (design: unknown) => () => JSON.stringify({ design, source: 'db', readAt: 'x' });

  it('next.config.ts imports only node:, next and the dependency-free design-names leaf', () => {
    // Next's config transpiler rewrites `@/` aliases to a root-relative path that Node resolves against the
    // importing file, so an aliased import anywhere in the config's graph fails every build (DEV host, 8 Dec 2026:
    // "Cannot find module './src/lib/home-records'" from site-settings.ts). Neither vitest nor tsc can see it.
    const root = bpath.resolve(__dirname, '..');
    const specifiers = (file: string) =>
      [...bfs.readFileSync(bpath.join(root, file), 'utf8').matchAll(/^\s*(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)]
        .map((m) => m[1] ?? m[2]);
    const configImports = specifiers('next.config.ts');
    expect(configImports).toContain('./src/lib/site-design-names');
    for (const s of configImports) expect(s, s).toMatch(/^(node:|next(\/|$)|\.\/src\/lib\/site-design-names$)/);
    expect(specifiers('src/lib/site-design-names.ts')).toEqual([]);
    expect(bfs.readFileSync(bpath.join(root, 'src/lib/site-design-names.ts'), 'utf8')).not.toMatch(/\brequire\(|\bimport\(/);
  });

  it('the typegen process is recognised by its command token and the next binary only', () => {
    expect(isNextTypegenProcess(['node', NEXT_BIN, 'typegen'])).toBe(true);
    expect(isNextTypegenProcess(['node', 'C:\\repo\\node_modules\\next\\dist\\bin\\next', 'typegen'])).toBe(true);
    // `next build typegen` builds a directory called typegen; it is not typegen.
    expect(isNextTypegenProcess(['node', NEXT_BIN, 'build', 'typegen'])).toBe(false);
    expect(isNextTypegenProcess(['node', NEXT_BIN, 'build', '--webpack'])).toBe(false);
    // A build or static-generation worker is a forked script, never `next typegen`.
    expect(isNextTypegenProcess(['node', '/repo/node_modules/next/dist/compiled/jest-worker/processChild.js'])).toBe(false);
    expect(isNextTypegenProcess(['node', '/repo/other.js', 'typegen'])).toBe(false);
    expect(isNextTypegenProcess([])).toBe(false);
  });

  it('a typecheck before the first build works: typegen takes the non-build path with no record', () => {
    const argv = ['node', NEXT_BIN, 'typegen'];
    const readRecord = () => {
      throw new Error('typegen must not read the record');
    };
    expect(builtSiteDesign(BUILD, { argv, env: {}, readRecord })).toBe('classic');
    expect(builtSiteDesign(BUILD, { argv, env: { AFLDB_SITE_DESIGN: 'stats-desk' }, readRecord })).toBe('stats-desk');
    expect(builtSiteDesign(BUILD, { argv, env: { AFLDB_SITE_DESIGN: 'garbage' }, readRecord })).toBe('classic');
  });

  it('a direct next build with no record refuses, in the parent and in a worker', () => {
    for (const argv of [
      ['node', NEXT_BIN, 'build', '--webpack'],
      ['node', '/repo/node_modules/next/dist/build/worker.js'],
    ]) {
      expect(() => builtSiteDesign(BUILD, { argv, env: {}, readRecord: () => undefined }))
        .toThrow(/site-design\.build\.json is missing[\s\S]*npm run build/);
    }
  });

  it('a build with the resolver record bakes that design and ignores AFLDB_SITE_DESIGN', () => {
    const argv = ['node', NEXT_BIN, 'build', '--webpack'];
    expect(builtSiteDesign(BUILD, { argv, env: {}, readRecord: record('club-archive') })).toBe('club-archive');
    expect(builtSiteDesign(BUILD, { argv, env: { AFLDB_SITE_DESIGN: 'stats-desk' }, readRecord: record('classic') }))
      .toBe('classic');
  });

  it('a build refuses an unreadable record: bad JSON, no design, or an unknown design', () => {
    const argv = ['node', NEXT_BIN, 'build'];
    expect(() => builtSiteDesign(BUILD, { argv, env: {}, readRecord: () => '{not json' })).toThrow(/not valid JSON/);
    expect(() => builtSiteDesign(BUILD, { argv, env: {}, readRecord: () => 'null' })).toThrow(/known site design/);
    for (const bad of [undefined, 'Classic', 7, null]) {
      expect(() => builtSiteDesign(BUILD, { argv, env: {}, readRecord: record(bad) })).toThrow(/known site design/);
    }
  });

  it('reads the record from the project directory it is given', async () => {
    await withTempDir((dir) => {
      const argv = ['node', NEXT_BIN, 'build'];
      expect(() => builtSiteDesign(BUILD, { argv, env: {}, cwd: dir })).toThrow(/is missing/);
      bfs.writeFileSync(bpath.join(dir, SITE_DESIGN_BUILD_RECORD), JSON.stringify({ design: 'stats-desk' }));
      expect(builtSiteDesign(BUILD, { argv, env: {}, cwd: dir })).toBe('stats-desk');
    });
  });

  it('other phases (dev, server) use AFLDB_SITE_DESIGN if known, else classic, and never need a record', () => {
    for (const phase of ['phase-development-server', 'phase-production-server', 'phase-export']) {
      expect(builtSiteDesign(phase, { argv: [], env: {} })).toBe('classic');
      expect(builtSiteDesign(phase, { argv: [], env: { AFLDB_SITE_DESIGN: 'footy-record' } })).toBe('footy-record');
      expect(builtSiteDesign(phase, { argv: [], env: { AFLDB_SITE_DESIGN: 'nope' } })).toBe('classic');
    }
  });

  it('the default export is a phase function that keeps every existing option and adds env', () => {
    const resolved = config('phase-development-server');
    expect(resolved.env).toEqual({ AFLDB_SITE_DESIGN_BUILT: expect.stringMatching(/^(classic|footy-record|stats-desk|club-archive)$/) });
    expect(resolved.output).toBe('standalone');
    expect(resolved.poweredByHeader).toBe(false);
    expect(resolved.serverExternalPackages).toEqual(['postgres', 'nodemailer']);
  });
});
// ---- END build resolver cases ----

// ---- BEGIN P1b CSS scope and token cases ----
// AFLDB-ISSUE-388 P1b: R5-388-01 (scope grammar), R5-388-02 (specificity, no reliance on
// source order), R5-388-03 (token completeness), LQ5-1 (fonts module out of unit-test graphs).
// The three design files and frame.css are parsed with postcss; nothing here imports a CSS file.
import { createHash } from 'node:crypto';
import * as sfs from 'node:fs';
import * as spath from 'node:path';
import { parse as parseCss } from 'postcss';
import type { AtRule, Container, Rule } from 'postcss';
import { SITE_THEMES } from '@/lib/site-settings';

import { PLACEHOLDER_MIN_MARGIN, placeholderFit, placeholderMarginProblems, type PlaceholderFit } from './admin-nav/site-design-capture-p5-tables';

const SD_ROOT = spath.resolve(__dirname, '..');
const SD_DESIGNS = ['footy-record', 'stats-desk', 'club-archive'] as const;
type SdFile = 'frame' | (typeof SD_DESIGNS)[number];
type SdSpec = [number, number, number];

const SD_FRAME_PREFIX = '.site-design.ds-root[data-site-design]';
const sdPrefix = (file: SdFile): string => (
  file === 'frame' ? SD_FRAME_PREFIX : `.site-design.ds-root.ds-${file}[data-site-design="${file}"]`
);
const sdBodyForm = (file: SdFile): string => `body:has(> ${sdPrefix(file)})`;
const sdRead = (rel: string): string => sfs.readFileSync(spath.join(SD_ROOT, rel), 'utf8');
const sdCss = (file: SdFile): string => sdRead(`src/styles/designs/${file}.css`);
const sdNorm = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** The two theme-anchor families a design may put before its prefix (R5-388-01). */
const SD_ANCHORS = [
  { text: ":root[data-theme='dark'] ", needsPrefersMedia: false },
  { text: ":root[data-theme='light'] ", needsPrefersMedia: false },
  { text: ":root:not([data-theme='light']) ", needsPrefersMedia: true },
  { text: ":root:not([data-theme='dark']) ", needsPrefersMedia: true },
] as const;

/**
 * Classic classes a design or the frame may TARGET (never define). Anything else that is
 * not `ds-*` or `site-design` is refused, so a rule can never reach a Classic element by
 * accident. One reason each.
 */
const SD_CLASSIC_CLASS_ALLOWLIST: Record<string, string> = {
  'consent-banner': 'a sibling of the wrapper; restyled as body:has(> prefix) > .consent-banner (plan 3.4)',
  'consent-banner-inner': 'the banner\'s own wrapper, when a design adjusts its layout',
  'consent-banner-actions': 'the banner\'s button row, when a design adjusts its layout',
  btn: 'the banner buttons and Classic-fallback page bodies use it',
  container: 'the banner and the preview banner wrap their content in it',
  panel: 'a theme preset restyles it (themes.css:50); frame.css neutralises that',
  split: 'a theme preset restyles it (themes.css:178); frame.css neutralises that',
  'skip-link': 'the shell\'s first link keeps Classic\'s off-screen-until-focus behaviour',
  'preview-banner': 'the Draft Mode banner renders inside the wrapper in Classic markup',
  'preview-banner-inner': 'part of the preview banner',
  'theme-toggle': 'the existing ThemeToggle (same storage key) renders in every shell',
  'not-recorded': 'Classic-fallback page bodies mark "not recorded" with it',
  'table-wrap': 'the reused Classic NL answer tables scroll in it; the P5 O-1 pin is scoped under .ds-p5-nl (plan 15.13a R15-388-01)',
  wide: 'the identity cell of a reused Classic NL answer table is the row\'s one `td.wide` (first in 12 of the 13 tables, third in the after-siren event table); the P5 O-1 pin names it by that class at any index with its index-matched head (K = 1 and 3), and the one wrap rule hooks td.wide:nth-child(3) (plan 15.13c Item N, 15.13f; R16-388-06, -08)',
  empty: 'not-found markup is restyled by CSS only (plan 3.4)',
  // P6 (R22-388-01): `error.tsx` and `not-found.tsx` keep their markup and classes; a design restyles them by CSS only, as `.ds-main > .empty ...`.
  // (error.tsx's source changed under ISSUE-399/401, which supersedes the byte-identity of P6-I-1; its markup did not.)
  'empty-actions': 'the boundary action row of not-found.tsx and error.tsx, beneath .ds-main > .empty only (P6 plan section 1)',
  'empty-reference': 'the error boundary\'s digest line, beneath .ds-main > .empty only (P6 plan section 1)',
  mono: 'the error boundary\'s digest line is `.empty-reference.mono`, beneath .ds-main > .empty only (P6 plan section 1)',
  'btn-secondary': 'the error boundary\'s "Search AFLDB" link (also P3 compare, P5 NL and FR profile empty states), beneath .ds-main > .empty only',
};

/**
 * Allowlisted Classic classes a selector may name only beneath a given ancestor (F-M1A-01, plan 15.13a R15-388-01): the NL
 * answer table classes are reachable through the Stats Desk P5 `.ds-p5-nl` wrapper, and since P6 also as follows.
 *
 * ISSUE-388 P6 consolidated remediation (owner, 17 Dec 2026, second approval): the shared tables, breadcrumb and filter message that a
 * design page reuses may also be named beneath a design page root, `.ds-page` carrying `data-ds-page`, and nowhere else. `.wide` is
 * named for the venue leaders and for the answer to a search question (`NlAnswerSection`) only.
 */
const SD_PAGE_ROOT_SOURCE = String.raw`\.ds-page(?:\[data-ds-page(?:="[\w-]+")?\]|:is\((?:\[data-ds-page="[\w-]+"\](?:, )?)+\))`;
const SD_CLASSIC_CLASS_ON_PAGE: Record<string, RegExp> = {
  'table-wrap': new RegExp(`${SD_PAGE_ROOT_SOURCE} \\.table-wrap(?= |$)`),
  wide: /\.ds-page(?:\[data-ds-page="venue"\] \.table-wrap td\.wide$|\[data-ds-page="search"\] \.table-wrap (?:table|tbody)(?=[ :]))/,
  breadcrumbs: new RegExp(`${SD_PAGE_ROOT_SOURCE} \\.breadcrumbs$`),
  'filter-errors': new RegExp(`${SD_PAGE_ROOT_SOURCE} \\.filter-errors$`),
};

const SD_CLASSIC_CLASS_REQUIRES: Record<string, string> = {
  'table-wrap': '.ds-p5-nl .table-wrap',
  wide: '.ds-p5-nl .table-wrap ',
  // P6 (R22-388-01): the boundary form. The boundary `div.empty` is the direct child of `main#main.ds-main`.
  empty: '.ds-main > .empty',
  'empty-actions': '.ds-main > .empty',
  'empty-reference': '.ds-main > .empty',
  mono: '.ds-main > .empty',
  'btn-secondary': '.ds-main > .empty',
};

function sdCheckSelector(raw: string, file: SdFile, inPrefersMedia: boolean): string[] {
  const out: string[] = [];
  let rest = sdNorm(raw);
  for (const anchor of SD_ANCHORS) {
    if (!rest.startsWith(anchor.text)) continue;
    if (file === 'frame') out.push(`frame.css must not use a theme anchor: ${raw}`);
    if (anchor.needsPrefersMedia && !inPrefersMedia) {
      out.push(`${anchor.text.trim()} is only allowed inside a prefers-color-scheme media rule: ${raw}`);
    }
    rest = rest.slice(anchor.text.length);
    break;
  }
  const prefix = sdPrefix(file);
  const bodyForm = sdBodyForm(file);
  const form = rest.startsWith(bodyForm) ? bodyForm : rest.startsWith(prefix) ? prefix : null;
  if (form === null) {
    out.push(`selector does not begin with the file's prefix (leaky list, unscoped, bare :root/html or wrong design): ${raw}`);
    return out;
  }
  const after = rest.slice(form.length);
  const followOk = form === prefix ? /^(?:$|[ :.[])/ : /^(?:$| )/;
  if (!followOk.test(after)) out.push(`the prefix is followed by something that is not a scoped continuation: ${raw}`);
  if (/^\s*[+~]/.test(after)) out.push(`a sibling combinator after the prefix reaches outside the wrapper: ${raw}`);
  if (/(^|[^\w-])(?:html|body|:root)(?![\w-])/.test(after)) out.push(`html, body or :root inside the scoped part: ${raw}`);
  for (const match of rest.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
    const cls = match[1];
    if (SD_CLASSIC_CLASS_ON_PAGE[cls]?.test(rest)) continue;
    const needs = SD_CLASSIC_CLASS_REQUIRES[cls];
    if (needs !== undefined && !rest.includes(needs)) {
      out.push(`class .${cls} is allowlisted only beneath ${needs.trim()}: ${raw}`);
      continue;
    }
    if (cls.startsWith('ds-') || cls === 'site-design' || cls in SD_CLASSIC_CLASS_ALLOWLIST) continue;
    out.push(`class .${cls} is neither ds-*, site-design nor allowlisted: ${raw}`);
  }
  return out;
}

function sdWalkScope(container: Container, file: SdFile, inPrefersMedia: boolean, out: string[]): void {
  container.each((node) => {
    if (node.type === 'comment') return;
    if (node.type === 'atrule') {
      const name = node.name.toLowerCase();
      if (name === 'media' || name === 'supports') {
        const prefers = inPrefersMedia || (name === 'media' && /prefers-color-scheme/i.test(node.params));
        sdWalkScope(node, file, prefers, out);
      } else if (name === 'keyframes') {
        if (!node.params.trim().startsWith('ds-')) out.push(`@keyframes ${node.params.trim()} must be named ds-*`);
      } else {
        out.push(`@${node.name} is not allowed in a design stylesheet`);
      }
      return;
    }
    if (node.type === 'rule') {
      if (node.nodes.some((child) => child.type === 'rule' || child.type === 'atrule')) {
        out.push(`nesting inside ${sdNorm(node.selector)}`);
      }
      for (const selector of node.selectors) out.push(...sdCheckSelector(selector, file, inPrefersMedia));
      if (file === 'frame') {
        node.each((child) => {
          if (child.type === 'decl' && child.prop.startsWith('--')) out.push(`frame.css declares custom property ${child.prop}`);
        });
      }
    }
  });
}

/** The consolidated remediation block of a design stylesheet (owner, 17 Dec 2026), and the text before and after it. */
const SD_REMEDIATION_BANNER = 'P6 consolidated remediation, P1 to P6 pages (AFLDB-ISSUE-388';
function sdRemediationSplit(design: (typeof SD_DESIGNS)[number]): { before: string; block: string; after: string } {
  const css = sdCss(design);
  const at = css.indexOf(SD_REMEDIATION_BANNER);
  if (at < 0 || css.indexOf(SD_REMEDIATION_BANNER, at + 1) >= 0) throw new Error(`${design}: expected one remediation banner`);
  const start = css.lastIndexOf('/* ====', at);
  const end = css.indexOf('/* ====', at);
  if (start < 0 || end < 0) throw new Error(`${design}: the remediation block is not delimited`);
  return { before: css.slice(0, start), block: css.slice(start, end), after: css.slice(end) };
}

/** The one checker used for the real files AND the negative fixtures. */
function sdCheckCss(css: string, file: SdFile): string[] {
  const out: string[] = [];
  try {
    sdWalkScope(parseCss(css), file, false, out);
  } catch (error) {
    out.push(`parse error: ${(error as Error).message}`);
  }
  return out;
}

/**
 * P2-F5: a `ds-*` page class glued straight onto the wrapper attribute selector
 * (`...[data-site-design="stats-desk"].ds-page`) can never match, because every page
 * class lives on a DESCENDANT of the wrapper. The design-level wrapper classes
 * (`site-design`, `ds-root`, `ds-<design>`) come BEFORE the attribute and never trip this.
 * Returns `line N: <selector text>` for each offender, so a failure names the rule.
 */
function sdCompoundedPageClasses(css: string): string[] {
  const out: string[] = [];
  parseCss(css).walkRules((rule) => {
    const startLine = rule.source?.start?.line ?? 0;
    for (const match of rule.selector.matchAll(/\[data-site-design(?:=(?:"[^"]*"|'[^']*'))?\]\.ds-[\w-]*/g)) {
      const line = startLine + (rule.selector.slice(0, match.index).match(/\n/g)?.length ?? 0);
      out.push(`line ${line}: ${match[0]}`);
    }
  });
  return out;
}

describe('P1b design CSS scope grammar (R5-388-01, R5-388-02)', () => {
  it.each(['frame', ...SD_DESIGNS] as SdFile[])('%s.css obeys the scope grammar', (file) => {
    expect(sdCheckCss(sdCss(file), file)).toEqual([]);
  });

  it.each(['frame', ...SD_DESIGNS] as SdFile[])(
    '%s.css never compounds a ds-* page class onto the wrapper attribute selector (P2-F5)',
    (file) => {
      expect(sdCompoundedPageClasses(sdCss(file)), `${file}.css: ds-* glued to the wrapper (needs a descendant space)`).toEqual([]);
    },
  );

  it('the compounded-page-class check flags the P2-F5 pattern and spares wrapper-level classes', () => {
    const p = sdPrefix('stats-desk');
    const bad = `${p}.ds-page .ds-table { color: red; }\n${p} .ds-ok,\n${p}.ds-main a { color: red; }`;
    expect(sdCompoundedPageClasses(bad)).toEqual([
      `line 1: [data-site-design="stats-desk"].ds-page`,
      `line 3: [data-site-design="stats-desk"].ds-main`,
    ]);
    expect(sdCompoundedPageClasses(`${sdPrefix('stats-desk')} .ds-page { color: red; }\nbody:has(> ${p}) > .consent-banner { color: red; }`)).toEqual([]);
    expect(sdCompoundedPageClasses(`${SD_FRAME_PREFIX}.ds-page { color: red; }`)).toEqual([`line 1: [data-site-design].ds-page`]);
  });

  it('Footy Record releases the draft picks table from max-content and wraps "Drafted from" only at 1000 px and wider (P2-F11)', () => {
    // Phone (390) and tablet (834) keep the max-content table scrolling in its region (ruling I-6), so every rule
    // aimed at the picks table must sit inside the desktop media query.
    const hits: { selector: string; media: string | null; decls: Record<string, string> }[] = [];
    parseCss(sdCss('footy-record')).walkRules((rule) => {
      if (!rule.selector.includes("[data-ds-table='picks']")) return;
      const parent = rule.parent as { type?: string; name?: string; params?: string } | undefined;
      const media = parent?.type === 'atrule' && parent.name === 'media' ? (parent.params ?? null) : null;
      const decls: Record<string, string> = {};
      rule.walkDecls((d) => {
        decls[d.prop] = d.value;
      });
      hits.push({ selector: sdNorm(rule.selector), media, decls });
    });
    expect(hits.length).toBe(2);
    for (const hit of hits) expect(hit.media, hit.selector).toBe('(min-width: 1000px)');
    expect(hits.find((h) => h.selector.endsWith('.ds-table'))?.decls['min-width']).toBe('0');
    expect(hits.find((h) => h.selector.endsWith("td[data-ds-col='originClub']"))?.decls['white-space']).toBe('normal');
  });

  it('Footy Record releases every P3 `.ds-fr-fit` table only at 1000 px and wider (P3-I-9, P2-F11)', () => {
    // The P3 tables share one fit class; at 390 and 834 they keep max-content and scroll in their region (I-6).
    const hits: { selector: string; media: string | null; decls: Record<string, string> }[] = [];
    parseCss(sdCss('footy-record')).walkRules((rule) => {
      if (!rule.selector.includes('.ds-fr-fit')) return;
      const parent = rule.parent as { type?: string; name?: string; params?: string } | undefined;
      const media = parent?.type === 'atrule' && parent.name === 'media' ? (parent.params ?? null) : null;
      const decls: Record<string, string> = {};
      rule.walkDecls((d) => {
        decls[d.prop] = d.value;
      });
      hits.push({ selector: sdNorm(rule.selector), media, decls });
    });
    expect(hits.length).toBeGreaterThanOrEqual(3);
    for (const hit of hits) expect(hit.media, hit.selector).toBe('(min-width: 1000px)');
    expect(hits.find((h) => h.selector.endsWith('.ds-fr-fit .ds-table'))?.decls['min-width']).toBe('0');
    const wrap = hits.find((h) => h.selector.includes(".ds-fr-fit .ds-table tbody th[scope='row']"));
    expect(wrap?.selector).toContain('.ds-fr-fit .ds-table td');
    expect(wrap?.decls['white-space']).toBe('normal');
  });

  // ISSUE-388 P5 visual review fixes FIX-1 to FIX-5 (13 Dec 2026; documentation/plans/PLAN-issue388-site-designs-REVIEW-p5-visual.md section 9,
  // "Regression coverage. Static" items 1 to 5). Same `parseCss` helpers as the two cases above; each case names the finding it guards.
  type SdRuleHit = { selector: string; media: string | null; decls: Record<string, string> };
  const sdRuleHits = (file: SdFile, keep: (selector: string) => boolean, css: string = sdCss(file)): SdRuleHit[] => {
    const hits: SdRuleHit[] = [];
    parseCss(css).walkRules((rule) => {
      const parent = rule.parent as { type?: string; name?: string; params?: string } | undefined;
      const media = parent?.type === 'atrule' && parent.name === 'media' ? (parent.params ?? null) : null;
      const decls: Record<string, string> = {};
      rule.walkDecls((d) => {
        decls[d.prop] = d.value.trim();
      });
      for (const selector of rule.selectors.map(sdNorm)) if (keep(selector)) hits.push({ selector, media, decls });
    });
    return hits;
  };

  it('FIX-1 (C-012, V-FR-07 b): Footy Record releases the grid board from max-content below 1000 px, page-scoped and outside .ds-fr-fit', () => {
    const board = sdRuleHits('footy-record', (s) => s.includes("[data-ds-page='grid-solver']") && s.includes("[data-ds-table='board']"));
    const table = board.find((h) => h.selector.endsWith('.ds-table'));
    expect(table, 'a grid-solver board rule ending .ds-table').toBeTruthy();
    expect(table?.decls['min-width']).toBe('0');
    expect(table?.selector).not.toContain('.ds-fr-fit');
    expect(table?.media).toBe('(max-width: 999.98px)');
    const header = board.find((h) => h.selector.endsWith("tbody th[scope='row']"));
    expect(header, 'a grid-solver board rule on tbody th[scope=row]').toBeTruthy();
    expect(header?.decls['overflow-wrap']).toBe('anywhere');
    expect(header?.selector).not.toContain('.ds-fr-fit');
    expect(header?.media).toBe('(max-width: 999.98px)');
  });

  it('FIX-2 (C-012): Club Archive lets the grid board row question wrap below 900 px, page-scoped', () => {
    const header = sdRuleHits('club-archive', (s) => s.includes('[data-ds-page="grid-solver"]') && s.includes('[data-ds-table="board"]') && s.endsWith('tbody th[scope="row"]'));
    expect(header.length, 'one board row-header rule').toBe(1);
    expect(header[0].decls['white-space']).toBe('normal');
    expect(header[0].decls['min-width']).toBe('9rem');
    expect(header[0].decls['overflow-wrap']).toBe('anywhere');
    expect(header[0].media).toBe('(max-width: 899.98px)');
  });

  // FIX-3 (V-CA-02, V-VR-03): the pinned edge of a P5 table is at least 3:1 against every background a pinned table row can sit on.
  const sdHex = (value: string): [number, number, number] => {
    const m = /^#([0-9a-f]{6})$/i.exec(value.trim());
    if (!m) throw new Error(`not a #rrggbb colour: ${value}`);
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const sdLuminance = ([r, g, b]: [number, number, number]): number => {
    const lin = (c: number): number => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const sdContrast = (a: string, b: string): number => {
    const x = sdLuminance(sdHex(a));
    const y = sdLuminance(sdHex(b));
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  /** Custom-property values declared by the rules whose selector list includes `selectorText` (last declaration wins). */
  const sdTokenValues = (css: string, selectorText: string, where: 'top' | 'dark-media'): Record<string, string> => {
    const values: Record<string, string> = {};
    parseCss(css).walkRules((rule) => {
      const parent = rule.parent;
      const top = parent?.type === 'root';
      const darkMedia = parent?.type === 'atrule'
        && (parent as AtRule).name.toLowerCase() === 'media'
        && /prefers-color-scheme:\s*dark/i.test((parent as AtRule).params);
      if (where === 'top' ? !top : !darkMedia) return;
      if (!rule.selectors.map(sdNorm).includes(selectorText)) return;
      rule.walkDecls((d) => {
        if (d.prop.startsWith('--')) values[d.prop] = d.value.trim();
      });
    });
    return values;
  };
  const SD_EDGE_RULES = {
    'footy-record': (s: string) => s.includes('.ds-fr-p5-page .ds-pinned-table') && (s.endsWith('[data-ds-pin]') || s.endsWith('.ds-th-pin')),
    'club-archive': (s: string) => s.includes('[data-ds-page="grid-solver"]') && s.includes('.ds-table tbody th[scope="row"]') && !s.includes('[data-ds-table="board"]'),
  } as const;
  const SD_EDGE_BACKGROUNDS = ['--bg', '--bg-raised', '--bg-subtle', '--bg-hover'] as const;

  it.each(['footy-record', 'club-archive'] as const)('FIX-3 (V-CA-02, V-VR-03): the %s P5 pinned-edge colour is at least 3:1 on every background, light and dark', (design) => {
    const css = sdCss(design);
    const prefix = sdPrefix(design);
    const edge = sdRuleHits(design, SD_EDGE_RULES[design]).filter((h) => h.decls['box-shadow'] !== undefined);
    expect(edge.length, `${design}: a P5 pinned-edge rule that sets box-shadow`).toBeGreaterThanOrEqual(1);
    const schemes: Array<[string, Record<string, string>]> = [
      ['light', sdTokenValues(css, prefix, 'top')],
      ['stored dark', sdTokenValues(css, `:root[data-theme='dark'] ${prefix}`, 'top')],
      ['system dark', sdTokenValues(css, `:root:not([data-theme='light']) ${prefix}`, 'dark-media')],
    ];
    for (const hit of edge) {
      const token = /var\((--[\w-]+)\)\s*$/.exec(hit.decls['box-shadow'])?.[1];
      expect(token, `${design}: the edge colour of "${hit.selector}" is a token`).toBeTruthy();
      if (design === 'club-archive') {
        // FIX-3b (V-CA-02): its tables are border-collapse: collapse, where an OUTER 1px shadow on the pinned cell was measured as declared but not painted (vr-probe (e-paint),
        // 13 Dec 2026), so the edge is drawn INSIDE the pinned cell's own box: an inset shadow with a negative x offset.
        expect(hit.decls['box-shadow'], `${design}: "${hit.selector}" draws its edge as an inset shadow with a negative x offset`)
          .toMatch(/^inset\s+-\d*\.?\d+px\s+0(?:px)?\s+0(?:px)?\s+var\(--[\w-]+\)\s*$/);
      }
      for (const [scheme, tokens] of schemes) {
        for (const bg of SD_EDGE_BACKGROUNDS) {
          expect(tokens[token as string], `${design} ${scheme}: ${token} is declared`).toBeTruthy();
          expect(
            sdContrast(tokens[token as string], tokens[bg]),
            `${design} ${scheme}: ${token} (${tokens[token as string]}) against ${bg} (${tokens[bg]})`,
          ).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('FIX-5 (V-SD-06, V-VR-02): the Stats Desk P5 search placeholder sets var(--text-muted) at full opacity, outside any media query', () => {
    const rules = sdRuleHits('stats-desk', (s) => s.includes('[data-ds-page="search"]') && s.includes('.ds-p5-searchbox') && s.endsWith('input[type="search"]::placeholder'))
      .filter((h) => h.decls.color !== undefined);
    expect(rules.length, 'one P5 search placeholder colour rule').toBe(1);
    expect(rules[0].decls.color).toBe('var(--text-muted)');
    expect(rules[0].decls.opacity).toBe('1');
    expect(rules[0].media).toBeNull();
  });

  it('FIX-4 (V-CA-04): the three compare sources carry the one Leader sentence on both tables, and it never says "dash"', () => {
    const sentence = '— under Leader means neither player leads: the two figures are level, or cannot be compared.';
    expect(sentence).toContain('level');
    expect(sentence).not.toMatch(/dash/i);
    expect(sentence).not.toMatch(/shown as/i);
    // the existing `dash` rule (site-design-capture-p4-tables.ts:420-423): no "— ... not rec", no "— means/=/is not recorded"
    expect(/—/.test(sentence) && /not rec/i.test(sentence)).toBe(false);
    expect(sentence).not.toMatch(/—\s*(means|=|is)\s+not\s+recorded/i);
    for (const rel of [
      'src/components/site-design/club-archive/pages/p5-compare-parts.tsx',
      'src/components/site-design/footy-record/pages/fr-p5-compare.tsx',
      'src/components/site-design/stats-desk/pages/sd-p5-compare.tsx',
    ]) {
      const source = sdRead(rel);
      expect(source.split(sentence).length - 1, `${rel}: the sentence appears once`).toBe(1);
      expect(source.split('caption={LEADER_NOTE}').length - 1, `${rel}: the career and the statistics table both take it as their caption`).toBe(2);
    }
  });

  // ---- O-1 (ISSUE-388 P5, plan 15.13 and 15.13a R15-388-01, -02, -03 (7), -09, -10; 13 Dec 2026) ----
  // Stats Desk pinned row identity at 760 px and narrower: the first cell of every row of every P5 `.ds-table` in a
  // `[data-ds-scroll]` region (head corner included), and of the reused NL answer tables' one `td.wide` per row at any index
  // (first in 12 of the 13 tables, third in the after-siren event table) with its index-matched head (plan 15.13c Item N, 15.13f).
  const SD_P5_PAGES = [
    'search', 'search-qualifying-matches', 'match-search', 'players-index', 'players-compare', 'match', 'venue-matches', 'grid-solver',
  ] as const;
  const SD_O1_MEDIA = '(max-width: 760px)';
  const SD_O1_ROOT = `${sdPrefix('stats-desk')} .ds-page`;
  /** The region's inner width at 360 px: 360 less main padding 16 + 16 less the region border 1 + 1 (390 measured 356). */
  const SD_O1_REGION_360 = 326;
  /** The NL answer-table rules (Item N, plan 15.13c, 15.13f): `/search` only, under `.ds-p5-nl .table-wrap`. */
  const SD_O1_NL_ROOT = `${SD_O1_ROOT}[data-ds-page="search"] .ds-p5-nl .table-wrap`;
  /** The head over the identity column, matched by index to the `td.wide` hook at the same index (K = 1 or 3). */
  const sdO1NlHead = (k: number): string => `${SD_O1_NL_ROOT} table:has(> tbody > tr > td.wide:nth-child(${k})) > thead > tr > th:nth-child(${k})`;
  /** The after-siren "What happened" wrap rule's selector (plan 15.13f "The 'What happened' wrap"). */
  const SD_O1_NL_WRAP = `${SD_O1_NL_ROOT} tbody > tr > td.wide:nth-child(3) ~ td:nth-child(6)`;
  // A pinned-cell rule: the table family ends `:first-child` inside a scroll region; the NL family ends `td.wide` (body) or
  // `th:nth-child(1|3)` (the head over the identity column). The wrap rule ends `td:nth-child(6)` and is not a pin.
  // ISSUE-388 P6 F-S4v-sd-360-v03-1: an AFLW team sheet's identity is its second cell (`th scope="row"` after the jumper number), so the
  // P6 team-sheet pin also ends `th[scope="row"]` (body) or `thead tr > :nth-child(2)` (head), inside a scroll region.
  /** The O-1 rules: the stylesheet without the consolidated remediation block, whose pins have their own contract (below, "R-1" to "R-7"). */
  const sdO1Hits = (): SdRuleHit[] => {
    const { before, after } = sdRemediationSplit('stats-desk');
    return sdRuleHits('stats-desk', () => true, `${before}\n${after}`);
  };
  const sdO1Pin = (s: string): boolean => s.startsWith(SD_O1_ROOT) && (
    (/:first-child$/.test(s) && s.includes('[data-ds-scroll]'))
    || (/(?:th\[scope="row"\]|thead tr > :nth-child\(2\))$/.test(s) && s.includes('[data-ds-scroll]') && s.includes('[data-ds-table^="team-sheet-"]'))
    || (s.includes('.ds-p5-nl .table-wrap') && /(?:td\.wide|th:nth-child\((?:1|3)\))$/.test(s))
  );
  const sdO1Px = (value: string | undefined): number => {
    const m = /^(\d*\.?\d+)(rem|px)$/.exec(value ?? '');
    return m ? Number(m[1]) * (m[2] === 'rem' ? 16 : 1) : Number.NaN;
  };
  /** ISSUE-388 P6 F-S4a-02 (orchestrator 4 ruling F-S4r-01, 15 Dec 2026): the P6 pin family (P6 page ids only, F-S2-SD-01) may also pin
   *  from 761px up, because the AFLW tables and the cookie table overflow their regions at 761 to 1440 and E9 requires the identity cell
   *  visible wherever a region overflows. That rung keeps the cell's natural width (no width, min-width or wrap; (f) covers the 760px rung). */
  const SD_O1_P6_WIDE_MEDIA = '(min-width: 761px)';
  const sdO1P6Only = (selector: string): boolean => {
    const ids = Array.from(selector.matchAll(/\[data-ds-page="([^"]+)"\]/g), (m) => m[1]);
    return ids.length > 0 && ids.every((id) => P6_PAGE_IDS.includes(id));
  };
  const sdO1P6Wide = (h: SdRuleHit): boolean => h.media === SD_O1_P6_WIDE_MEDIA && sdO1P6Only(h.selector);
  /** The last declaration of `prop` among the hits for exactly `selector` (source order). */
  const sdO1Last = (hits: SdRuleHit[], selector: string, prop: string): string | undefined => (
    [...hits].reverse().find((h) => h.selector === selector && h.decls[prop] !== undefined)?.decls[prop]
  );

  it('O-1 (a): every sticky rule and every pinned-cell rule sits inside @media (max-width: 760px) and nowhere else (P6-only rules may also sit in the 761px-and-wider rung)', () => {
    const hits = sdO1Hits();
    const sticky = hits.filter((h) => h.decls.position === 'sticky');
    expect(sticky.length, 'rules declaring position: sticky').toBeGreaterThanOrEqual(2);
    for (const h of sticky) expect(h.media === SD_O1_MEDIA || sdO1P6Wide(h), h.selector).toBe(true);
    const pins = hits.filter((h) => sdO1Pin(h.selector));
    expect(pins.length, 'pinned first-cell rules').toBeGreaterThanOrEqual(8);
    for (const h of pins) expect(h.media === SD_O1_MEDIA || sdO1P6Wide(h), h.selector).toBe(true);
    // every P5-id pin stays in the 760px rung only (the P5 rules themselves are unchanged; the consolidated block also pins P5 pages above 760px, contract R-4)
    for (const h of pins.filter((x) => !sdO1P6Only(x.selector))) expect(h.media, h.selector).toBe(SD_O1_MEDIA);
    expect(sticky.filter(sdO1P6Wide).length, 'the P6 wide rung pins (F-S4a-02)').toBeGreaterThanOrEqual(1);
  });

  it('O-1 (b): every O-1 selector starts at the Stats Desk root and names only P5 data-ds-page ids, or only P6 ids', () => {
    const hits = sdO1Hits().filter((h) => h.decls.position === 'sticky' || sdO1Pin(h.selector));
    expect(hits.length).toBeGreaterThanOrEqual(8);
    for (const h of hits) {
      expect(h.selector.startsWith(SD_O1_ROOT), `${h.selector} starts at <SD> .ds-page`).toBe(true);
      const ids = Array.from(h.selector.matchAll(/\[data-ds-page="([^"]+)"\]/g), (m) => m[1]);
      expect(ids.length, `${h.selector} names a data-ds-page id`).toBeGreaterThan(0);
      // ISSUE-388 P6 (F-S2-SD-01, orchestrator ruling 15 Dec 2026): a separate P6 pin family naming only P6 page ids (never
      // mixed with a P5 id). It obeys O-1 (a) and (c)-(f) like the P5 family; the P6 scoping test keeps it after the banner.
      if (ids.every((id) => P6_PAGE_IDS.includes(id))) continue;
      for (const id of ids) expect(SD_P5_PAGES as readonly string[], h.selector).toContain(id);
      // the table rules take all eight P5 ids (as the 761px wrap rule does); only the NL pin is /search-only
      if (!h.selector.includes('.ds-p5-nl')) expect([...ids].sort(), h.selector).toEqual([...SD_P5_PAGES].sort());
    }
  });

  it('O-1 (c): a pinned cell is position: sticky, left: 0 and carries a z-index', () => {
    const sticky = sdO1Hits().filter((h) => h.decls.position === 'sticky');
    expect(sticky.length).toBeGreaterThanOrEqual(2);
    for (const h of sticky) {
      expect(h.decls.left, `${h.selector} left`).toBe('0');
      expect(h.decls['z-index'], `${h.selector} z-index`).toMatch(/^\d+$/);
    }
  });

  it('O-1 (d): body cells, the hovered row and the head corner pin on an opaque token background, for the table family and the NL family', () => {
    const hits = sdO1Hits();
    const selectors = Array.from(new Set(hits.filter((h) => sdO1Pin(h.selector) && h.decls.background !== undefined).map((h) => h.selector)));
    const opaque = /^var\(--bg(?:-subtle|-raised|-hover)?\)$/;
    for (const [family, inFamily] of [
      ['table', (s: string) => s.includes('[data-ds-scroll]')],
      ['nl', (s: string) => s.includes('.ds-p5-nl .table-wrap')],
    ] as const) {
      const members = selectors.filter(inFamily);
      const body = members.filter((s) => s.includes('tbody') && !s.includes(':hover') && !s.includes('thead'));
      const hover = members.filter((s) => s.includes(':hover'));
      const head = members.filter((s) => s.includes('thead'));
      expect(body.length, `${family}: a body-cell background rule`).toBeGreaterThanOrEqual(1);
      expect(hover.length, `${family}: a hovered-row background rule`).toBeGreaterThanOrEqual(1);
      expect(head.length, `${family}: a head-corner background rule`).toBeGreaterThanOrEqual(1);
      for (const s of body) expect(sdO1Last(hits, s, 'background'), s).toBe('var(--bg)');
      for (const s of hover) expect(sdO1Last(hits, s, 'background'), s).toBe('var(--bg-hover)');
      for (const s of head) expect(sdO1Last(hits, s, 'background'), s).toBe('var(--bg-subtle)');
      for (const s of [...body, ...hover, ...head]) expect(sdO1Last(hits, s, 'background'), s).toMatch(opaque);
    }
  });

  it('O-1 (e): the pinned edge is an inset negative-x token shadow, at least 3:1 on every background, light and dark', () => {
    const css = sdCss('stats-desk');
    const prefix = sdPrefix('stats-desk');
    const sticky = sdRuleHits('stats-desk', () => true).filter((h) => h.decls.position === 'sticky');
    expect(sticky.length).toBeGreaterThanOrEqual(2);
    const schemes: Array<[string, Record<string, string>]> = [
      ['light', sdTokenValues(css, prefix, 'top')],
      ['stored dark', sdTokenValues(css, `:root[data-theme='dark'] ${prefix}`, 'top')],
      ['system dark', sdTokenValues(css, `:root:not([data-theme='light']) ${prefix}`, 'dark-media')],
    ];
    for (const hit of sticky) {
      const shadow = hit.decls['box-shadow'];
      expect(shadow, `${hit.selector} draws an edge`).toBeTruthy();
      // review 12.2 / FIX-3b: stats-desk tables are border-collapse: collapse, so an outer shadow on a pinned cell does not paint
      expect(shadow, `${hit.selector} draws its edge as an inset shadow with a negative x offset`)
        .toMatch(/^inset\s+-\d*\.?\d+px\s+0(?:px)?\s+0(?:px)?\s+var\(--[\w-]+\)\s*$/);
      const token = /var\((--[\w-]+)\)\s*$/.exec(shadow)?.[1];
      for (const [scheme, tokens] of schemes) {
        for (const bg of SD_EDGE_BACKGROUNDS) {
          expect(tokens[token as string], `${scheme}: ${token} is declared`).toBeTruthy();
          expect(
            sdContrast(tokens[token as string], tokens[bg]),
            `${scheme}: ${token} (${tokens[token as string]}) against ${bg} (${tokens[bg]})`,
          ).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('O-1 (f): a pinned cell wraps, with an explicit min-width equal to its width, never a max-width, and leaves the window the plan names at 360', () => {
    const hits = sdO1Hits();
    const pins = hits.filter((h) => sdO1Pin(h.selector));
    expect(pins.length).toBeGreaterThanOrEqual(8);
    for (const h of pins) expect(h.decls['max-width'], `${h.selector} sets no max-width`).toBeUndefined();
    const sticky = hits.filter((h) => h.decls.position === 'sticky' && !sdO1P6Wide(h));
    expect(sticky.length).toBeGreaterThanOrEqual(2);
    // the P6 761px-and-wider rung (F-S4r-01 ruling): natural width, so it declares no width, min-width or wrap override, and paints
    // its edge with the FIX-3b inset shadow on an opaque background
    const wide = hits.filter((h) => h.decls.position === 'sticky' && sdO1P6Wide(h));
    expect(wide.length).toBeGreaterThanOrEqual(1);
    for (const h of wide) {
      for (const p of ['width', 'min-width', 'max-width', 'white-space', 'overflow-wrap']) expect(h.decls[p], `${h.selector} ${p}`).toBeUndefined();
      expect(h.decls['box-shadow'], `${h.selector} painted edge`).toBe('inset -1px 0 0 var(--text-faint)');
      const body = hits.find((x) => x.media === SD_O1_P6_WIDE_MEDIA && x.selector === h.selector && x.decls.background !== undefined);
      expect(body?.decls.background, `${h.selector} opaque background`).toMatch(/^var\(--bg(-subtle)?\)$/);
    }
    for (const h of sticky) {
      expect(h.decls['white-space'], `${h.selector} white-space`).toBe('normal');
      expect(h.decls['overflow-wrap'], `${h.selector} overflow-wrap`).toBe('anywhere');
      expect(h.decls['min-width'], `${h.selector} declares a min-width`).toBeTruthy();
      expect(h.decls.width, `${h.selector} width equals its min-width`).toBe(h.decls['min-width']);
      // R15-388-02: every pinned column other than the board's leaves a window of 120 px or more in the region at 360
      expect(SD_O1_REGION_360 - sdO1Px(h.decls.width), `${h.selector} window at 360`).toBeGreaterThanOrEqual(120);
    }
    // the board: the row question W_q and one square column W_s fit the region at 360, the window being at least max(120, W_s)
    const square = hits.find((h) => h.selector === `${sdPrefix('stats-desk')} td.ds-p5-sq`);
    const squareWidth = sdO1Px(square?.decls['min-width']);
    expect(squareWidth, 'the square column floor (td.ds-p5-sq min-width) is a length').toBeGreaterThan(0);
    const board = pins.filter((h) => h.selector.includes('[data-ds-table="board"]'));
    expect(board.length, 'a board pinned-width rule').toBeGreaterThanOrEqual(1);
    for (const h of board) {
      expect(h.decls['min-width'], `${h.selector} declares a min-width`).toBeTruthy();
      expect(h.decls.width, `${h.selector} width equals its min-width`).toBe(h.decls['min-width']);
      expect(SD_O1_REGION_360 - sdO1Px(h.decls.width), `${h.selector} board window at 360`)
        .toBeGreaterThanOrEqual(Math.max(120, squareWidth));
    }
  });

  it('O-1 (i) (F-S4v-sd-360-v03-1): an AFLW team sheet pins the player cell and its head (never the leading jumper number), in both rungs, and releases the jumper cell', () => {
    const hits = sdO1Hits();
    const sheet = `${SD_O1_ROOT}[data-ds-page="aflw-match"] .ds-table-block[data-ds-table^="team-sheet-"]`;
    const body = `${sheet} [data-ds-scroll] .ds-table tbody tr > th[scope="row"]`;
    const hover = `${sheet} [data-ds-scroll] .ds-table tbody tr:hover > th[scope="row"]`;
    const head = `${sheet} [data-ds-scroll] .ds-table thead tr > :nth-child(2)`;
    for (const media of [SD_O1_MEDIA, SD_O1_P6_WIDE_MEDIA]) {
      const at = (selector: string): SdRuleHit[] => hits.filter((h) => h.media === media && h.selector === selector);
      for (const selector of [body, head]) {
        const pin = at(selector).find((h) => h.decls.position === 'sticky');
        expect(pin, `${media}: ${selector} is pinned`).toBeTruthy();
        expect(pin?.decls.left).toBe('0');
        expect(pin?.decls['z-index']).toBe('1');
        expect(pin?.decls['box-shadow']).toBe('inset -1px 0 0 var(--text-faint)');
      }
      expect(at(body).find((h) => h.decls.background !== undefined)?.decls.background).toBe('var(--bg)');
      expect(at(hover).find((h) => h.decls.background !== undefined)?.decls.background).toBe('var(--bg-hover)');
      expect(at(head).find((h) => h.decls.background !== undefined)?.decls.background).toBe('var(--bg-subtle)');
      // the jumper cell (and the head over it) is released back to a static, unshadowed cell, at a specificity above the pin family's
      for (const part of ['tbody', 'thead']) {
        const released = at(`${sheet} .ds-table ${part} tr > :first-child`).find((h) => h.decls.position === 'static');
        expect(released, `${media}: the team-sheet ${part} first cell is released`).toBeTruthy();
        expect(released?.decls['z-index']).toBe('auto');
        expect(released?.decls['box-shadow']).toBe('none');
      }
    }
    // the narrow rung keeps the pin family's width arithmetic (equal width and min-width, a 182px window at 360) and also resets the jumper cell's
    const narrow = hits.find((h) => h.media === SD_O1_MEDIA && h.selector === body && h.decls.position === 'sticky');
    expect(narrow?.decls['min-width']).toBe('9rem');
    expect(narrow?.decls.width).toBe('9rem');
    expect(narrow?.decls['white-space']).toBe('normal');
    expect(narrow?.decls['overflow-wrap']).toBe('anywhere');
    expect(SD_O1_REGION_360 - sdO1Px(narrow?.decls.width)).toBeGreaterThanOrEqual(120);
    const released = hits.find((h) => h.media === SD_O1_MEDIA && h.selector === `${sheet} .ds-table tbody tr > :first-child`);
    expect(released?.decls.width).toBe('auto');
    expect(released?.decls['min-width']).toBe('0');
    expect(released?.decls['white-space']).toBe('nowrap');
    // only the team-sheet block names these selectors; every other P6 table keeps `:first-child` as its pinned identity cell
    const rowPins = hits.filter((h) => sdO1Pin(h.selector) && /th\[scope="row"\]$/.test(h.selector));
    for (const h of rowPins) expect(h.selector.startsWith(`${sheet} `), h.selector).toBe(true);
  });

  it('F-S4v-sd-360-v04-1: the season-span cells of /aflw/venues (Seasons) and /aflw/players (Span) wrap inside their cell instead of running under the pinned cell', () => {
    const hits = sdRuleHits('stats-desk', (s) => s.startsWith(SD_O1_ROOT) && /\[data-ds-page="aflw-[a-z]+"\] \.ds-table td\[data-ds-col="(?:seasons|span)"\]$/.test(s));
    expect(hits.map((h) => h.selector).sort()).toEqual([
      `${SD_O1_ROOT}[data-ds-page="aflw-players"] .ds-table td[data-ds-col="span"]`,
      `${SD_O1_ROOT}[data-ds-page="aflw-venues"] .ds-table td[data-ds-col="seasons"]`,
    ]);
    for (const h of hits) {
      expect(h.media, `${h.selector} applies at every width`).toBeNull();
      expect(h.decls['white-space']).toBe('normal');
      expect(h.decls['overflow-wrap']).toBe('break-word');
      expect(h.decls['min-width']).toBe('8rem');
      // the floor leaves the cell inside the 182px window beside the 144px pinned cell at 360
      expect(sdO1Px(h.decls['min-width'])).toBeLessThanOrEqual(SD_O1_REGION_360 - 144);
      for (const p of ['max-width', 'width', 'position', 'text-align', 'overflow']) expect(h.decls[p], `${h.selector} sets no ${p}`).toBeUndefined();
    }
  });

  it('S6A-01: the Footy Record /privacy cookie table may shrink below max-content so its prose cells wrap', () => {
    const cookies = '.site-design.ds-root.ds-footy-record[data-site-design="footy-record"] .ds-page.ds-p6-page .ds-p6-cookies .ds-table';
    const table = sdRuleHits('footy-record', (s) => s === cookies);
    expect(table).toHaveLength(1);
    expect(table[0].media).toBeNull();
    expect(table[0].decls['min-width']).toBe('0');
    const cells = sdRuleHits('footy-record', (s) => s === `${cookies} td`);
    expect(cells).toHaveLength(1);
    expect(cells[0].decls['white-space']).toBe('normal');
    // F-S6a-r3-01: prose cells may break anywhere, the pinned cookie name only between words
    expect(cells[0].decls['overflow-wrap']).toBe('anywhere');
    const pin = sdRuleHits('footy-record', (s) => s === `${cookies} td[data-ds-pin]`);
    expect(pin).toHaveLength(1);
    expect(pin[0].media).toBeNull();
    expect(pin[0].decls['overflow-wrap']).toBe('normal');
    // F-S6a-r4-01: the cookie name is a <code>; the prose code rule breaks anywhere, so the pinned code is reset too
    const prose = sdRuleHits('footy-record', (s) => s === '.site-design.ds-root.ds-footy-record[data-site-design="footy-record"] .ds-page.ds-p6-page .ds-p6-prose code');
    expect(prose.map((h) => h.decls['overflow-wrap'])).toContain('anywhere');
    const pinCode = sdRuleHits('footy-record', (s) => s === `${cookies} td[data-ds-pin] code`);
    expect(pinCode).toHaveLength(1);
    expect(pinCode[0].media).toBeNull();
    expect(pinCode[0].decls['overflow-wrap']).toBe('normal');
    // the shared rule this overrides is still max-content for every other Footy Record table
    const shared = sdRuleHits('footy-record', (s) => s === '.site-design.ds-root.ds-footy-record[data-site-design="footy-record"] .ds-page .ds-table');
    expect(shared.map((h) => h.decls['min-width'])).toContain('max-content');
  });

  it('O-1 (g): the board column heads wrap with the square floor as their min-width, so a square column is W_s whatever the question', () => {
    const hits = sdO1Hits();
    const square = hits.find((h) => h.selector === `${sdPrefix('stats-desk')} td.ds-p5-sq`);
    const heads = hits.filter((h) => h.selector.startsWith(SD_O1_ROOT) && h.selector.includes('[data-ds-table="board"]') && h.selector.endsWith('thead th:not(:first-child)'));
    expect(heads.length, 'one board column-head rule').toBe(1);
    expect(heads[0].media).toBe(SD_O1_MEDIA);
    expect(heads[0].decls['white-space']).toBe('normal');
    expect(heads[0].decls['overflow-wrap']).toBe('anywhere');
    expect(heads[0].decls['min-width']).toBe(square?.decls['min-width']);
  });

  it('O-1 (g2) (F-M45-002, plan 15.13h): the board squares wrap at 760 px and narrower, so no square note widens a square column past W_s', () => {
    const hits = sdO1Hits();
    // `.ds-page .ds-table td { white-space: nowrap }` outranks the base `td.ds-p5-sq` rule, so the wrap must come from an O-1 rule
    // rooted at `.ds-page` that ends `.ds-table td.ds-p5-sq` (a higher specificity), inside the O-1 media query
    const nowrap = hits.find((h) => h.selector === `${sdPrefix('stats-desk')} .ds-page .ds-table td` && h.decls['white-space'] === 'nowrap');
    expect(nowrap, 'the table-cell nowrap rule this case guards against').toBeTruthy();
    const squares = hits.filter((h) => h.selector.startsWith(SD_O1_ROOT) && h.selector.includes('[data-ds-table="board"]') && h.selector.endsWith('.ds-table td.ds-p5-sq'));
    expect(squares.length, 'one board square rule').toBe(1);
    expect(squares[0].media).toBe(SD_O1_MEDIA);
    expect(squares[0].decls['white-space'], 'a square wraps').toBe('normal');
    expect(squares[0].decls['overflow-wrap']).toBe('anywhere');
  });

  it('O-1 (h) rewritten (Item N, plan 15.13c and 15.13f, R16-388-06 and -08): the NL answer tables pin their one td.wide at any index and the index-matched head (K = 1 and 3), no other :nth-child, no :first-child, overriding Classic\'s min-width: 12rem', () => {
    const hits = sdO1Hits();
    // the five NL selectors: sticky body, body background, hover background, head sticky (K = 1, 3), head background (K = 1, 3)
    // = 7 hits over 4 selectors (the sticky rule is one list of three; the body and head backgrounds are separate rules)
    const nl = hits.filter((h) => sdO1Pin(h.selector) && h.selector.includes('.ds-p5-nl .table-wrap'));
    const body = `${SD_O1_NL_ROOT} tbody td.wide`;
    const hover = `${SD_O1_NL_ROOT} tbody tr:hover > td.wide`;
    expect(nl.length, 'NL pin hits (sticky list of 3, body bg, hover bg, 2 head bg)').toBe(7);
    expect(Array.from(new Set(nl.map((h) => h.selector))).sort(), 'the NL pin selectors').toEqual([body, hover, sdO1NlHead(1), sdO1NlHead(3)].sort());
    for (const h of nl) {
      expect(h.selector.startsWith(SD_O1_NL_ROOT), `${h.selector} is /search-scoped under .ds-p5-nl .table-wrap`).toBe(true);
      // body selectors end td.wide (no :first-child), so the Season-first table is pinned at its own td.wide index
      if (!h.selector.includes('thead')) expect(h.selector.endsWith('td.wide'), `${h.selector} ends td.wide`).toBe(true);
    }
    const pick = (selector: string, prop: string): SdRuleHit[] => nl.filter((h) => h.selector === selector && h.decls[prop] !== undefined);
    expect(pick(body, 'position').length, 'a sticky body rule').toBe(1);
    expect(pick(body, 'position')[0].decls.position).toBe('sticky');
    expect(sdO1Last(hits, body, 'background'), 'body background').toBe('var(--bg)');
    expect(sdO1Last(hits, hover, 'background'), 'hover background').toBe('var(--bg-hover)');
    for (const k of [1, 3]) {
      expect(pick(sdO1NlHead(k), 'position').length, `a sticky head rule at K = ${k}`).toBe(1);
      expect(pick(sdO1NlHead(k), 'position')[0].decls.position).toBe('sticky');
      expect(sdO1Last(hits, sdO1NlHead(k), 'background'), `head background at K = ${k}`).toBe('var(--bg-subtle)');
    }
    // every :nth-child in an NL rule is the td.wide hook or its index-matched th (same K in the same selector), K in {1, 3};
    // the wrap rule's `td.wide:nth-child(3) ~ td:nth-child(6)` is the only other :nth-child form
    for (const h of hits.filter((x) => x.selector.includes('.ds-p5-nl'))) {
      expect(h.selector, `${h.selector} uses no :first-child`).not.toContain(':first-child');
      if (h.selector === SD_O1_NL_WRAP) continue;
      const nth = Array.from(h.selector.matchAll(/([\w.]+):nth-child\((\d+)\)/g), (m) => ({ tag: m[1], k: Number(m[2]) }));
      expect(nth.length, `${h.selector}: its :nth-child count`).toBe(h.selector.includes('thead') ? 2 : 0);
      if (nth.length === 0) continue;
      expect(nth.map((n) => n.tag).sort(), `${h.selector}: the td.wide hook and its th`).toEqual(['td.wide', 'th']);
      expect(new Set(nth.map((n) => n.k)).size, `${h.selector}: the same K in the hook and the head`).toBe(1);
      expect([1, 3], `${h.selector}: K`).toContain(nth[0].k);
    }
    // Classic's `td.wide { min-width: 12rem }` (globals.css:515) is 192 px: the pinned cell takes the explicit smaller width
    const sticky = nl.filter((h) => h.decls.position === 'sticky');
    expect(sticky.length, 'sticky NL selectors (body, head K = 1, head K = 3)').toBe(3);
    for (const h of sticky) {
      expect(sdO1Px(h.decls['min-width']), `${h.selector}: the pinned cell overrides min-width: 12rem`).toBeLessThan(192);
      expect(h.decls.width, `${h.selector}: width equals min-width`).toBe(h.decls['min-width']);
    }
  });

  // ---- N3 and the wrap hook: a parse of the reused NL answer markup (plan 15.13c N3, 15.13f, R16-388-08) ----
  type SdNlCell = { attrs: string; inner: string; index: number };
  const sdNlCellRe = (tag: 'td' | 'th'): RegExp => new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g');
  const sdNlCells = (src: string, tag: 'td' | 'th'): SdNlCell[] => (
    Array.from(src.matchAll(sdNlCellRe(tag)), (m) => ({ attrs: m[1] ?? '', inner: m[2], index: m.index ?? 0 }))
  );
  /** What precedes the identity cell: only whole `td`/`th` elements, none spanning, nothing conditional (`{... &&`, a ternary). */
  const sdNlPrefixDefects = (prefix: string, tag: 'td' | 'th', label: string): string[] => {
    const defects: string[] = [];
    for (const cell of sdNlCells(prefix, tag)) {
      if (/\b(?:colSpan|rowSpan)\b/.test(cell.attrs)) defects.push(`${label}: a spanning ${tag} (${sdNorm(cell.attrs)}) before the identity`);
    }
    const rest = sdNorm(prefix.replace(sdNlCellRe(tag), ''));
    if (rest !== '') defects.push(`${label}: markup other than whole ${tag} cells before the identity: ${rest}`);
    return defects;
  };
  type SdNlTable = { fn: string; headRow: string; rows: string[] };
  const sdNlTables = (src: string): SdNlTable[] => Array.from(src.matchAll(/<table>([\s\S]*?)<\/table>/g), (m) => {
    const fn = Array.from(src.slice(0, m.index ?? 0).matchAll(/^(?:export )?function (\w+)\(/gm)).pop()?.[1] ?? '';
    const thead = /<thead>([\s\S]*?)<\/thead>/.exec(m[1])?.[1] ?? '';
    const tbody = /<tbody>([\s\S]*?)<\/tbody>/.exec(m[1])?.[1] ?? '';
    return {
      fn,
      headRow: /<tr>([\s\S]*?)<\/tr>/.exec(thead)?.[1] ?? '',
      rows: Array.from(tbody.matchAll(/<tr(?:\s[^>]*)?>([\s\S]*?)<\/tr>/g), (r) => r[1]),
    };
  });
  const sdNlAnalyse = (table: SdNlTable) => {
    const defects: string[] = [];
    const ks: number[] = [];
    let wide = 0;
    for (const row of table.rows) {
      const hooks = Array.from(row.matchAll(/<td\s+className="(?:[^"]*\s)?wide(?:\s[^"]*)?"/g));
      wide += hooks.length;
      if (hooks.length !== 1) {
        defects.push(`${table.fn}: ${hooks.length} td.wide in a body row (exactly one is required)`);
        continue;
      }
      const prefix = row.slice(0, hooks[0].index ?? 0);
      defects.push(...sdNlPrefixDefects(prefix, 'td', table.fn));
      ks.push(sdNlCells(prefix, 'td').length + 1);
    }
    const k = ks[0] ?? 0;
    if (ks.some((x) => x !== k)) defects.push(`${table.fn}: td.wide at different indices ${ks.join(',')}`);
    const heads = sdNlCells(table.headRow, 'th');
    let headBefore = -1;
    if (heads.length < k || k < 1) {
      defects.push(`${table.fn}: no head cell at index ${k}`);
    } else {
      const prefix = table.headRow.slice(0, heads[k - 1].index);
      defects.push(...sdNlPrefixDefects(prefix, 'th', `${table.fn} head`));
      headBefore = sdNlCells(prefix, 'th').length;
    }
    return { fn: table.fn, k, wide, defects, headBefore, heads, firstRowCells: sdNlCells(table.rows[0] ?? '', 'td') };
  };
  const sdNlSource = (): ReturnType<typeof sdNlAnalyse>[] => sdNlTables(sdRead('src/components/NlAnswerSection.tsx')).map(sdNlAnalyse);

  it('N3 (R16-388-08): every NL answer table renders one td.wide per body row at index 1 or 3, its head sits at the same index, and no conditional, colSpan or rowSpan cell precedes either', () => {
    const tables = sdNlSource();
    // 13 tables, 14 td.wide cells (HeadToHeadTable has two body rows); K is 1 in 12 tables and 3 in the after-siren event table
    expect(tables.length, 'NL answer tables (<table> blocks)').toBe(13);
    expect(tables.reduce((n, t) => n + t.wide, 0), 'td.wide cells').toBe(14);
    for (const t of tables) {
      expect(t.defects, t.fn).toEqual([]);
      expect([1, 3], `${t.fn}: the td.wide index`).toContain(t.k);
      expect(t.headBefore, `${t.fn}: th before the identity head equals td before td.wide (K - 1)`).toBe(t.k - 1);
    }
    expect(tables.filter((t) => t.k === 1).length, 'tables with the identity first').toBe(12);
    expect(tables.filter((t) => t.k === 3).map((t) => t.fn)).toEqual(['AfterSirenEventTable']);
  });

  it('N3 negative: the parser flags a conditional, a colSpan or a second td.wide before or beside the identity', () => {
    const table = (row: string, head: string): SdNlTable => ({ fn: 'T', headRow: head, rows: [row] });
    expect(sdNlAnalyse(table('<td className="num">1</td><td className="wide">a</td>', '<th scope="col">A</th><th scope="col">B</th>')).defects).toEqual([]);
    expect(sdNlAnalyse(table('{x && <td>1</td>}<td className="wide">a</td>', '<th>A</th><th>B</th>')).defects.length).toBeGreaterThan(0);
    expect(sdNlAnalyse(table('<td colSpan={2}>1</td><td className="wide">a</td>', '<th>A</th><th>B</th>')).defects.length).toBeGreaterThan(0);
    expect(sdNlAnalyse(table('<td className="wide">a</td><td className="wide">b</td>', '<th>A</th><th>B</th>')).defects.length).toBeGreaterThan(0);
    expect(sdNlAnalyse(table('<td className="wide">a</td>', '{x && <th>A</th>}<th>B</th>')).defects.length).toBeGreaterThan(0);
  });

  it('Wrap hook (plan 15.13f): the one table with td.wide third is AfterSirenEventTable, its sixth head is "What happened" and its sixth body cell is the plain label cell', () => {
    const third = sdNlSource().filter((t) => t.k === 3);
    expect(third.map((t) => t.fn), 'tables with td.wide third').toEqual(['AfterSirenEventTable']);
    expect(third[0].heads[5]?.inner.trim(), 'the sixth head').toBe('What happened');
    const sixth = third[0].firstRowCells[5];
    expect(sixth?.attrs.trim(), 'the sixth body cell is a plain <td> (no class, no span)').toBe('');
    expect(sixth?.inner.trim(), 'the sixth body cell holds the label').toBe('{afterSirenEventLabel(r)}');
    // R17-388-03: nothing conditional or spanning anywhere before the sixth cell, in the body row and in the head row, so the rendered sixth cell is the label cell
    const tbl = sdNlTables(sdRead('src/components/NlAnswerSection.tsx')).find((t) => t.fn === 'AfterSirenEventTable');
    const row = tbl?.rows[0] ?? '';
    const rowCells = sdNlCells(row, 'td');
    expect(rowCells.length, 'body cells in the after-siren row').toBeGreaterThanOrEqual(6);
    expect(sdNlPrefixDefects(row.slice(0, rowCells[5].index), 'td', 'AfterSirenEventTable before the sixth cell')).toEqual([]);
    const headCells = sdNlCells(tbl?.headRow ?? '', 'th');
    expect(headCells.length, 'head cells in the after-siren table').toBeGreaterThanOrEqual(6);
    expect(sdNlPrefixDefects((tbl?.headRow ?? '').slice(0, headCells[5].index), 'th', 'AfterSirenEventTable head before the sixth cell')).toEqual([]);
  });

  it('Wrap (plan 15.13f, F-I1-03): one rule wraps the after-siren "What happened" cell at 10rem, 760px and narrower, /search and .ds-p5-nl .table-wrap scoped, nothing else', () => {
    const wrap = sdRuleHits('stats-desk', (s) => s.includes('td.wide:nth-child(3) ~ td:nth-child(6)'));
    expect(wrap.length, 'rules naming td.wide:nth-child(3) ~ td:nth-child(6)').toBe(1);
    const [rule] = wrap;
    expect(rule.selector).toBe(SD_O1_NL_WRAP);
    expect(rule.selector.startsWith(`${SD_O1_ROOT}[data-ds-page="search"] .ds-p5-nl .table-wrap `)).toBe(true);
    expect(rule.media).toBe(SD_O1_MEDIA);
    expect(rule.decls['white-space']).toBe('normal');
    expect(rule.decls['overflow-wrap']).toBe('break-word');
    expect(rule.decls['min-width']).toBe('10rem');
    expect(rule.decls.width).toBe(rule.decls['min-width']);
    for (const prop of ['max-width', 'height', 'max-height', 'text-overflow', 'overflow', 'position']) {
      expect(rule.decls[prop], `the wrap rule sets no ${prop}`).toBeUndefined();
    }
    expect(Object.keys(rule.decls).sort(), 'the wrap rule sets only these four properties').toEqual(['min-width', 'overflow-wrap', 'white-space', 'width']);
    // the window beside the pinned player at 360 is 328 - 144 = 184 px; the cell leaves at least 4 px
    expect(sdO1Px(rule.decls.width), 'the wrap column fits the window at 360 with 4 px spare').toBeLessThanOrEqual(184 - 4);
  });

  // ---- Item P: the /search placeholder rungs (plan 15.13c Item P, 15.13d R16-388-02 and -04, 15.13f; owner answers 13 Dec) ----
  /** A signed px or rem length in px (`-6px`, `0.75rem`); NaN for anything else. */
  const sdPx = (value: string | undefined): number => {
    const m = /^(-?\d*\.?\d+)(rem|px)$/.exec(value ?? '');
    return m ? Number(m[1]) * (m[2] === 'rem' ? 16 : 1) : Number.NaN;
  };
  const SD_P_SD = `${sdPrefix('stats-desk')} .ds-page[data-ds-page="search"]`;
  const SD_P_FR = `${sdPrefix('footy-record')} .ds-page.ds-fr-p5-page[data-ds-page="search"]`;
  const SD_P_CA = `${sdPrefix('club-archive')} .ds-page[data-ds-page="search"]`;
  /** Per design: the font-step bound it already had, the selector fragment that marks a P5 `/search` rule, and the rung declarations. */
  const SD_P = {
    'stats-desk': {
      bound: '(max-width: 500px)',
      marker: '.ds-p5-searchbox',
      block: `${SD_P_SD} .ds-p5-searchbox`,
      field: `${SD_P_SD} .ds-p5-searchbox form input[type="search"]`,
      rungs: [
        [`${SD_P_SD} .ds-p5-searchbox form input[type="search"]`, 'padding-inline', '6px'],
        [`${SD_P_SD} .ds-p5-searchbox`, 'margin-inline', '-6px'],
        [`${SD_P_SD} .ds-p5-searchbox form input[type="search"]::placeholder`, 'font-size', '12px'],
      ],
    },
    'footy-record': {
      bound: '(max-width: 480px)',
      marker: '.ds-fr-p5-enquiry',
      block: `${SD_P_FR} .ds-fr-p5-enquiry`,
      field: `${SD_P_FR} .ds-fr-p5-enquiry form input[type='search']`,
      rungs: [
        [`${SD_P_FR} .ds-fr-p5-enquiry form input[type='search']`, 'padding-inline', '6px'],
        [`${SD_P_FR} .ds-fr-p5-enquiry`, 'padding-inline', '6px'],
        [`${SD_P_FR} .ds-fr-p5-enquiry`, 'margin-inline', '-12px'],
        [`${SD_P_FR} .ds-fr-p5-enquiry form input[type='search']::placeholder`, 'font-size', '0.75rem'],
      ],
    },
    'club-archive': {
      bound: '(max-width: 549px)',
      marker: '.ds-ca-enquiry',
      block: `${SD_P_CA} .ds-ca-enquiry`,
      field: `${SD_P_CA} .ds-ca-enquiry form input[type="search"]`,
      rungs: [
        [`${SD_P_CA} .ds-ca-enquiry form input[type="search"]`, 'padding-inline', '6px'],
        [`${SD_P_CA} .ds-ca-enquiry`, 'padding-inline', '6px'],
        [`${SD_P_CA} .ds-ca-enquiry`, 'margin-inline', '-16px'],
        [`${SD_P_CA} .ds-ca-enquiry form input[type="search"]::placeholder`, 'font-size', '12px'],
        [`${SD_P_CA} .ds-ca-enquiry form input[type="search"]::placeholder`, 'letter-spacing', '-0.02em'],
      ],
    },
  } as const;

  it('P-floor (owner 12 px floor): every P5 /search ::placeholder rule that sets font-size gives at least 12 px, in every media query, in all three designs', () => {
    for (const design of SD_DESIGNS) {
      const spec = SD_P[design];
      const sized = sdRuleHits(design, (s) => s.includes(spec.marker) && s.endsWith('::placeholder')).filter((h) => h.decls['font-size'] !== undefined);
      expect(sized.length, `${design}: P5 /search placeholder rules that set font-size`).toBeGreaterThanOrEqual(1);
      for (const h of sized) {
        expect(sdPx(h.decls['font-size']), `${design}: ${h.selector} (${h.media ?? 'no media'}) font-size ${h.decls['font-size']}`).toBeGreaterThanOrEqual(12);
      }
    }
  });

  it('P-bounds (R16-388-02): each rung is declared exactly once, with the exact value, only inside its design\'s bound query; the box chain at 360 leaves at least 4 px', () => {
    for (const design of SD_DESIGNS) {
      const spec = SD_P[design];
      for (const [selector, prop, value] of spec.rungs) {
        const hits = sdRuleHits(design, (s) => s === selector).filter((h) => h.decls[prop] !== undefined);
        expect(hits.length, `${design}: ${selector} declares ${prop} once`).toBe(1);
        expect(hits[0].decls[prop], `${design}: ${selector} ${prop}`).toBe(value);
        expect(hits[0].media, `${design}: ${selector} ${prop} sits only inside ${spec.bound}`).toBe(spec.bound);
      }
    }
    const decl = (design: (typeof SD_DESIGNS)[number], selector: string, prop: string): number => sdPx(
      sdRuleHits(design, (s) => s === selector).filter((h) => h.decls[prop] !== undefined).pop()?.decls[prop],
    );
    // Box chain at 360, from the declared rung values; the unchanged parts are constants from the I1 box-chain read
    // (i1-summary.txt, "Page field box chain"): main padding 16 each side (`.ds-main`), the field border (SD 1, FR 2, CA 1),
    // the SD block's own padding and border 0, the CA spine 4 and right border 1. The widest string is the I1 measurement at 12 px
    // (CA at -0.02em): SD 317, FR 303, CA 317.1.
    const MAIN = 16;
    const sd = SD_P['stats-desk'];
    const sdContent = 360 - 2 * (MAIN + decl('stats-desk', sd.block, 'margin-inline') + 0 + 1 + decl('stats-desk', sd.field, 'padding-inline'));
    expect(sdContent, 'Stats Desk content width at 360').toBe(326);
    expect(sdContent - 317, 'Stats Desk clearance at 360').toBeGreaterThanOrEqual(4);
    const fr = SD_P['footy-record'];
    const frContent = 360 - 2 * (MAIN + decl('footy-record', fr.block, 'margin-inline') + decl('footy-record', fr.block, 'padding-inline') + 0 + 2
      + decl('footy-record', fr.field, 'padding-inline'));
    expect(frContent, 'Footy Record content width at 360').toBe(324);
    expect(frContent - 303, 'Footy Record clearance at 360').toBeGreaterThanOrEqual(4);
    const ca = SD_P['club-archive'];
    const caPad = decl('club-archive', ca.block, 'padding-inline');
    const caMargin = decl('club-archive', ca.block, 'margin-inline');
    const caField = decl('club-archive', ca.field, 'padding-inline');
    const caContent = 360 - (MAIN + caMargin + 4 + caPad + 1 + caField) - (MAIN + caMargin + 1 + caPad + 1 + caField);
    expect(caContent, 'Club Archive content width at 360').toBe(329);
    expect(caContent - 317.1, 'Club Archive clearance at 360').toBeGreaterThanOrEqual(4);
  });

  it('CA letter-spacing (owner 13 Dec, Option 1): exactly one letter-spacing among the Club Archive P5 /search rules, -0.02em on ::placeholder only, inside (max-width: 549px); none in Stats Desk or Footy Record', () => {
    const ca = sdRuleHits('club-archive', (s) => s.includes('.ds-ca-enquiry')).filter((h) => h.decls['letter-spacing'] !== undefined);
    expect(ca.length, 'Club Archive P5 /search rules with letter-spacing').toBe(1);
    expect(ca[0].selector.endsWith('::placeholder'), `${ca[0].selector} ends ::placeholder (never the input)`).toBe(true);
    expect(ca[0].decls['letter-spacing']).toBe('-0.02em');
    expect(ca[0].media).toBe('(max-width: 549px)');
    for (const design of ['stats-desk', 'footy-record'] as const) {
      // the search FIELD and its placeholder; the Footy Record submit button's own pre-existing letter-spacing (the button label) is not the field
      const hits = sdRuleHits(design, (s) => s.includes(SD_P[design].marker) && s.includes('input[type=')).filter((h) => h.decls['letter-spacing'] !== undefined);
      expect(hits.map((h) => h.selector), `${design}: no letter-spacing on a P5 /search field or placeholder rule`).toEqual([]);
    }
  });

  // ---- F-M7-01 (owner 14 Dec 2026 "Option 1", plan 15.13j-15.13l): the hidden clear button kept its space in an empty search field ----
  const CANCEL = ':placeholder-shown::-webkit-search-cancel-button';
  const SD_CANCEL = {
    'stats-desk': { field: `${SD_P_SD} .ds-p5-searchbox form input[type="search"]`, colour: `${SD_P_SD} .ds-p5-searchbox form input[type="search"]::placeholder` },
    'footy-record': { field: `${sdPrefix('footy-record')} .ds-fr-search-row input[type="search"]`, colour: `${sdPrefix('footy-record')} .ds-fr-search-row input::placeholder` },
    'club-archive': { field: `${SD_P_CA} .ds-ca-enquiry form input[type="search"]`, colour: `${sdPrefix('club-archive')} .ds-ca-enquiry form input[type="search"]::placeholder` },
  } as const;

  it('F-M7-01: each design hides the clear button of its affected search field only while the placeholder shows, in one standalone rule beside the placeholder colour rule, under no media query', () => {
    for (const design of SD_DESIGNS) {
      const spec = SD_CANCEL[design];
      const rules: { selectors: string[]; media: string | null; decls: Record<string, string>; prev: string[] }[] = [];
      let prev: string[] = [];
      parseCss(sdCss(design)).walkRules((rule) => {
        const selectors = rule.selectors.map(sdNorm);
        if (rule.selector.includes('-webkit-search-cancel-button')) {
          const parent = rule.parent as { type?: string; name?: string; params?: string } | undefined;
          const media = parent?.type === 'atrule' ? `@${parent.name ?? ''} ${parent.params ?? ''}` : null;
          const decls: Record<string, string> = {};
          rule.walkDecls((d) => {
            decls[d.prop] = d.value.trim();
          });
          rules.push({ selectors, media, decls, prev });
        }
        prev = selectors;
      });
      // ISSUE-388 P6 (F-FR-02, orchestrator ruling 15 Dec 2026): the `/aflw` SearchBox may get its own hide rule, scoped to
      // `[data-ds-page="aflw-home"]`, rooted at the design wrapper, outside media, `display: none` and nothing else.
      const p6Rules = rules.filter((x) => x.selectors.every((s) => s.includes('[data-ds-page="aflw-home"]')));
      for (const x of p6Rules) {
        for (const s of x.selectors) expect(s.startsWith(sdPrefix(design)) && s.endsWith(CANCEL), `${design}: P6 ${s}`).toBe(true);
        expect(x.media, `${design}: P6 cancel rule has no media query`).toBeNull();
        expect(x.decls, `${design}: P6 cancel rule is display none only`).toEqual({ display: 'none' });
      }
      // ISSUE-388 P6 remediation (owner, 17 Dec 2026: F-S7-01, F-S7-02): exactly these fields, on these pages, same one declaration.
      const remedyFields: Record<string, string[]> = {
        'footy-record': ['[data-ds-page="draft-year"] input#origin', '[data-ds-page="home"] .ds-fr-home-search-row input[type="search"]'],
        'stats-desk': ['[data-ds-page="draft-year"] input#origin', '[data-ds-page="home"] .ds-home-search input[type="search"]'],
        'club-archive': ['[data-ds-page="draft-year"] input#origin'],
      };
      const remedyRules = rules.filter((x) => x.selectors.some((s) => /\[data-ds-page="(?:draft-year|home)"\]/.test(s)));
      expect(remedyRules.flatMap((x) => x.selectors), `${design}: the remediation cancel rules`)
        .toEqual(remedyFields[design].map((field) => `${sdPrefix(design)} .ds-page${field}${CANCEL}`));
      for (const x of remedyRules) {
        expect(x.media, `${design}: remediation cancel rule has no media query`).toBeNull();
        expect(x.decls, `${design}: remediation cancel rule is display none only`).toEqual({ display: 'none' });
      }
      const p5Rules = rules.filter((x) => !p6Rules.includes(x) && !remedyRules.includes(x));
      expect(p5Rules.length, `${design}: rules naming the cancel button`).toBe(1);
      const [r] = p5Rules;
      expect(r.selectors, `${design}: one selector, the affected field, empty state only`).toEqual([`${spec.field}${CANCEL}`]);
      expect(r.selectors[0].startsWith(sdPrefix(design)), `${design}: rooted at the design wrapper`).toBe(true);
      expect(r.media, `${design}: no media query (the strip is reserved at every width)`).toBeNull();
      expect(r.decls, `${design}: display none and nothing else`).toEqual({ display: 'none' });
      expect(r.prev, `${design}: placed right after the field's placeholder colour rule`).toEqual([spec.colour]);
    }
  });

  // RECORDED SUPERSESSION (AFLDB-ISSUE-396, shared-fixes 19 Dec 2026, review V-01): Classic's own SearchBox field now takes the
  // clear-button reserve out of layout while the placeholder shows, in ONE rule of globals.css, scoped to Classic
  // (`:not(.ds-root .search-form)`), so no design stylesheet rule changes. Any other stylesheet naming the button still fails.
  it('F-M7-01: no other stylesheet under src/ names the cancel button (design CSS plus the one scoped ISSUE-396 Classic rule)', () => {
    const found: string[] = [];
    const walk = (dir: string): void => {
      for (const e of sfs.readdirSync(dir, { withFileTypes: true })) {
        const full = spath.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (/\.(css|scss)$/.test(e.name) && sfs.readFileSync(full, 'utf8').includes('-webkit-search-cancel-button')) found.push(spath.relative(SD_ROOT, full).split(spath.sep).join('/'));
      }
    };
    walk(spath.join(SD_ROOT, 'src'));
    expect(found.sort()).toEqual([...SD_DESIGNS.map((d) => `src/styles/designs/${d}.css`), 'src/styles/globals.css'].sort());
    // The globals.css mention is exactly the one Classic-scoped, placeholder-shown rule (display: none and nothing else).
    const classicRules = sfs.readFileSync(spath.join(SD_ROOT, 'src/styles/globals.css'), 'utf8').replace(/\r\n/g, '\n')
      .split('\n').filter((line) => line.includes('-webkit-search-cancel-button'));
    expect(classicRules).toEqual([
      '.search-form.search-box-form:not(.ds-root .search-form) input[type="search"]:placeholder-shown::-webkit-search-cancel-button {',
    ]);
    // Closure C-004 (19 Dec 2026): pin the declaration block too, so the rule cannot grow beyond `display: none`.
    const globalsCss = sfs.readFileSync(spath.join(SD_ROOT, 'src/styles/globals.css'), 'utf8').replace(/\r\n/g, '\n');
    const ruleAt = globalsCss.indexOf(classicRules[0]);
    const body = globalsCss.slice(ruleAt + classicRules[0].length, globalsCss.indexOf('}', ruleAt)).trim();
    expect(body).toBe('display: none;');
  });

  it('F-M7-01 false pass: margin and fit are taken against the rendered text area, never the content box, and an unknown text area fails closed', () => {
    // N1 (Y' 67f42a15), Stats Desk /search at 360: the widest AFL string 317 px; content box 326 px; text area 311 px (hidden clear button in layout)
    const cut = placeholderFit(317, 311, 326, false);
    expect(cut.contentMargin, 'the old reading: 9 px, a pass').toBe(9);
    expect(cut.margin, 'the rendered reading: cut by 6 px').toBe(-6);
    expect(cut.fits).toBe(false);
    const row = (where: PlaceholderFit['where'], textArea: number, transparent = false): PlaceholderFit => {
      const f = placeholderFit(317, textArea, 326, transparent);
      return { where, name: 'q', shown: true, text: 'Try “Scott Pendlebury”, “Dustin Martin”, “Lance Franklin”…', textWidth: 317, contentWidth: 326, textArea, ...f, transparent };
    };
    expect(placeholderMarginProblems([row('search-box', 311)]).length, 'search-box cut: a problem').toBe(1);
    expect(placeholderMarginProblems([row('header', 311)]).length, 'header cut: a problem').toBe(1);
    expect(row('page', 311).fits, 'a Home or filter field cut: fits is false').toBe(false);
    // the F-M7-01 rule restores the text area to the content box: 9 px, green
    expect(placeholderMarginProblems([row('search-box', 326)])).toEqual([]);
    expect(placeholderFit(317, 326, 326, false).margin).toBeGreaterThanOrEqual(PLACEHOLDER_MIN_MARGIN);
    // 3 px of clearance is still under the floor
    expect(placeholderMarginProblems([row('search-box', 320)]).length).toBe(1);
    // an unreadable text area never passes, unless the placeholder is transparent
    expect(placeholderFit(100, Number.NaN, 300, false).fits).toBe(false);
    expect(Number.isNaN(placeholderFit(100, Number.NaN, 300, false).margin)).toBe(true);
    expect(placeholderMarginProblems([row('search-box', Number.NaN)]).length, 'NaN text area: a problem').toBe(1);
    expect(placeholderFit(100, Number.NaN, 300, true).fits, 'transparent placeholder').toBe(true);
    expect(placeholderMarginProblems([row('header', Number.NaN, true)])).toEqual([]);
  });

  // P2-F6 (R7-388-20): the `.visually-hidden` "not recorded" text is absolutely positioned, so a scroll region or a
  // card that is not itself positioned lets it escape and widen the page. Each design CSS file must therefore set
  // `position: relative` on every rule that makes a scroll region and on the season card container.
  const sdScrollPositionDefects = (css: string): string[] => {
    const defects: string[] = [];
    let regions = 0;
    let cards = 0;
    parseCss(css).walkRules((rule) => {
      const decls: Record<string, string> = {};
      rule.walkDecls((d) => {
        decls[d.prop] = d.value.trim();
      });
      const selectors = rule.selectors.map((sel) => sdNorm(sel));
      const makesRegion = /^(auto|scroll)$/.test(decls['overflow-x'] ?? decls.overflow ?? '')
        && selectors.some((sel) => /\.ds-table-scroll|\.ds-pinned-scroll|\.ds-ca-classic-table|\[data-ds-scroll\b/.test(sel));
      const isCard = selectors.some((sel) => /(?:^|\s)(?:\.ds-season-card|a\.ds-p4-card)$/.test(sel));
      if (makesRegion) regions += 1;
      if (isCard) cards += 1;
      if ((makesRegion || isCard) && decls.position !== 'relative') {
        defects.push(`line ${rule.source?.start?.line ?? '?'}: ${selectors.join(', ')} (${makesRegion ? 'scroll region' : 'card'}) lacks position: relative`);
      }
    });
    if (regions === 0) defects.push('no rule makes the table scroll region');
    if (cards === 0 && css.includes('.ds-season-card')) defects.push('no rule styles the season card container');
    return defects;
  };

  it.each(SD_DESIGNS)('%s.css gives every scroll region and card container position: relative (P2-F6)', (file) => {
    expect(sdScrollPositionDefects(sdCss(file))).toEqual([]);
  });

  it('the scroll-region position check flags a region and a card without position: relative, and passes with it', () => {
    const p = sdPrefix('stats-desk');
    const bad = `${p} .ds-table-scroll { overflow-x: auto; }\n${p} .ds-season-card { margin: 0; }`;
    expect(sdScrollPositionDefects(bad)).toEqual([
      expect.stringContaining('.ds-table-scroll'),
      expect.stringContaining('.ds-season-card'),
    ]);
    const good = `${p} .ds-table-scroll { position: relative; overflow-x: auto; }\n${p} .ds-season-card { position: relative; }`;
    expect(sdScrollPositionDefects(good)).toEqual([]);
    expect(sdScrollPositionDefects(`${p} [data-ds-scroll] { overflow: auto; }`)).toEqual([expect.stringContaining('[data-ds-scroll]')]);
    // R8-388-02: the Club Archive wrapper for an inherited Classic table is a scroll region too.
    const ca = sdPrefix('club-archive');
    expect(sdScrollPositionDefects(`${ca} .ds-ca-classic-table { overflow-x: auto; }`)).toEqual([
      expect.stringContaining('.ds-ca-classic-table'),
    ]);
    expect(sdScrollPositionDefects(`${ca} .ds-ca-classic-table { position: relative; overflow-x: auto; }`)).toEqual([]);
  });

  it('accepts a well-formed fixture (so the negatives below fail for their own reason)', () => {
    const p = sdPrefix('stats-desk');
    const css = [
      `${p} .ds-a, ${p} > .ds-b:hover { color: red; }`,
      `body:has(> ${p}) > .consent-banner { --bg: #fff; }`,
      `:root[data-theme='dark'] ${p} { --bg: #000; }`,
      `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) ${p} { --bg: #000; } }`,
      `@keyframes ds-spin { from { opacity: 0; } to { opacity: 1; } }`,
    ].join('\n');
    expect(sdCheckCss(css, 'stats-desk')).toEqual([]);
  });

  const fp = SD_FRAME_PREFIX;
  const dp = sdPrefix('stats-desk');
  const negatives: Array<[string, SdFile, string, RegExp]> = [
    ['a leaky selector list', 'frame', `${fp} .ds-a, a:hover { color: red; }`, /does not begin with the file's prefix/],
    ['an unscoped selector', 'frame', '.ds-a { color: red; }', /does not begin with the file's prefix/],
    ['a bare :root', 'stats-desk', ':root { --bg: red; }', /does not begin with the file's prefix/],
    ['an html selector', 'stats-desk', 'html { color: red; }', /does not begin with the file's prefix/],
    ['an @import', 'frame', '@import url("x.css");', /@import is not allowed/],
    ['an @font-face', 'frame', '@font-face { font-family: x; src: url(x.woff2); }', /@font-face is not allowed/],
    ['a non-ds keyframes name', 'frame', '@keyframes spin { from { opacity: 0; } to { opacity: 1; } }', /@keyframes spin must be named ds-/],
    ['a non-allowlisted class', 'frame', `${fp} .btn-evil { color: red; }`, /class \.btn-evil is neither/],
    ['a custom property in frame.css', 'frame', `${fp} { --bg: red; }`, /frame\.css declares custom property --bg/],
    ['a theme anchor in frame.css', 'frame', `:root[data-theme='dark'] ${fp} { color: red; }`, /frame\.css must not use a theme anchor/],
    ['the wrong design prefix in a design file', 'stats-desk', `${sdPrefix('footy-record')} { color: red; }`, /does not begin with the file's prefix/],
    ['a prefers-only anchor outside a prefers-color-scheme media rule', 'stats-desk', `:root:not([data-theme='light']) ${dp} { --bg: red; }`, /only allowed inside a prefers-color-scheme/],
    ['nesting', 'stats-desk', `${dp} { .ds-a { color: red; } }`, /nesting inside/],
    ['a sibling combinator after the prefix', 'stats-desk', `${dp} + .ds-a { color: red; }`, /sibling combinator/],
    ['html inside the scoped part', 'stats-desk', `${dp} html { color: red; }`, /html, body or :root inside the scoped part/],
    ['a prefix glued to an identifier', 'stats-desk', `${dp}x .ds-a { color: red; }`, /not a scoped continuation/],
    ['another at-rule (@layer)', 'stats-desk', `@layer base { ${dp} { color: red; } }`, /@layer is not allowed/],
    // P6 (R22-388-01): the boundary classes are reachable only through `.ds-main > .empty`.
    ['.table-wrap outside a design page', 'stats-desk', `${dp} .ds-main .table-wrap { color: red; }`, /class \.table-wrap is allowlisted only beneath/],
    ['.table-wrap under a page class without its id attribute', 'stats-desk', `${dp} .ds-page .table-wrap { color: red; }`, /class \.table-wrap is allowlisted only beneath/],
    ['.wide on a page other than venue and search', 'stats-desk', `${dp} .ds-page[data-ds-page="club-hub"] .table-wrap td.wide { color: red; }`, /class \.wide is allowlisted only beneath/],
    ['.breadcrumbs outside a design page', 'stats-desk', `${dp} .breadcrumbs { color: red; }`, /class \.breadcrumbs is neither/],
    ['.filter-errors outside a design page', 'stats-desk', `${dp} .filter-errors { color: red; }`, /class \.filter-errors is neither/],
    ['.empty outside the boundary form', 'stats-desk', `${dp} .empty { color: red; }`, /class \.empty is allowlisted only beneath \.ds-main > \.empty/],
    ['.empty-actions outside the boundary form', 'stats-desk', `${dp} .empty-actions { color: red; }`, /class \.empty-actions is allowlisted only beneath/],
    ['.empty-reference outside the boundary form', 'stats-desk', `${dp} .empty-reference { color: red; }`, /class \.empty-reference is allowlisted only beneath/],
    ['.mono outside the boundary form', 'stats-desk', `${dp} .mono { color: red; }`, /class \.mono is allowlisted only beneath/],
    ['.btn-secondary outside the boundary form', 'stats-desk', `${dp} .ds-page .btn-secondary { color: red; }`, /class \.btn-secondary is allowlisted only beneath/],
  ];

  it.each(negatives)('refuses %s', (_name, file, css, expected) => {
    const found = sdCheckCss(css, file);
    expect(found.length).toBeGreaterThan(0);
    expect(found.join('\n')).toMatch(expected);
  });

  it('accepts the boundary form for every design and the five boundary classes (R22-388-01)', () => {
    for (const design of SD_DESIGNS) {
      const p = sdPrefix(design);
      const css = [
        `${p} .ds-main > .empty { color: red; }`,
        `${p} .ds-main > .empty h1 { color: red; }`,
        `${p} .ds-main > .empty .empty-actions .btn-secondary { color: red; }`,
        `${p} .ds-main > .empty .empty-reference.mono { color: red; }`,
      ].join('\n');
      expect(sdCheckCss(css, design), design).toEqual([]);
    }
  });

  it('each shell imports its own design css and the registry imports frame.css', () => {
    for (const design of SD_DESIGNS) {
      const shell = sdRead(`src/components/site-design/${design}/Shell.tsx`);
      expect(shell).toContain(`@/styles/designs/${design}.css`);
      for (const other of SD_DESIGNS.filter((d) => d !== design)) {
        expect(shell).not.toContain(`@/styles/designs/${other}.css`);
      }
    }
    expect(sdRead('src/components/site-design/shells.tsx')).toContain('@/styles/designs/frame.css');
  });

  it('design markup never uses a class a theme or layout preset restyles', () => {
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of sfs.readdirSync(spath.join(SD_ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.tsx?$/.test(entry.name)) files.push(rel);
      }
    };
    walk('src/components/site-design');
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = sdRead(file);
      expect(text, file).not.toMatch(/(?<![\w-])layout-(?:shell|nav|main)(?![\w-])/);
      expect(text, file).not.toMatch(/className=\{?[`'"][^`'"]*(?<![\w-])(?:panel|split)(?![\w-])/);
    }
  });
});

// ---- specificity (R5-388-02) ----
// Computed from the selector text. The exact-prefix rule above fixes the floor (frame
// 0,3,0 / body 0,3,1; designs 0,4,0 / body 0,4,1); this proves it against the presets.
function sdSplitTop(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i += 1) {
    if (list[i] === '(' || list[i] === '[') depth += 1;
    else if (list[i] === ')' || list[i] === ']') depth -= 1;
    else if (list[i] === ',' && depth === 0) {
      parts.push(list.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(list.slice(start));
  return parts;
}

function sdCmp(a: SdSpec, b: SdSpec): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function sdSpecificity(selector: string): SdSpec {
  let s = selector.replace(/"[^"]*"|'[^']*'/g, '""');
  let a = 0;
  let b = 0;
  let c = 0;
  for (;;) {
    const m = /:(not|is|has|where|matches)\(/.exec(s);
    if (!m) break;
    const innerStart = m.index + m[0].length;
    let depth = 1;
    let i = innerStart;
    while (i < s.length && depth > 0) {
      if (s[i] === '(') depth += 1;
      else if (s[i] === ')') depth -= 1;
      i += 1;
    }
    const inner = s.slice(innerStart, i - 1);
    s = s.slice(0, m.index) + ' ' + s.slice(i);
    if (m[1] === 'where') continue;
    let best: SdSpec = [0, 0, 0];
    for (const part of sdSplitTop(inner)) {
      const spec = sdSpecificity(part.replace(/^\s*[>+~]\s*/, ''));
      if (sdCmp(spec, best) > 0) best = spec;
    }
    a += best[0];
    b += best[1];
    c += best[2];
  }
  s = s.replace(/\[[^\]]*\]/g, () => { b += 1; return ' '; });
  s = s.replace(/#[\w-]+/g, () => { a += 1; return ' '; });
  s = s.replace(/\.[\w-]+/g, () => { b += 1; return ' '; });
  s = s.replace(/::[\w-]+/g, () => { c += 1; return ' '; });
  s = s.replace(/:[\w-]+/g, () => { b += 1; return ' '; });
  s = s.replace(/[A-Za-z][\w-]*/g, () => { c += 1; return ' '; });
  return [a, b, c];
}

type SdSelector = { selector: string; rule: Rule; tokenOnly: boolean };

function sdSelectors(css: string): SdSelector[] {
  const out: SdSelector[] = [];
  parseCss(css).walkRules((rule) => {
    const parent = rule.parent;
    if (parent?.type === 'atrule' && (parent as AtRule).name.toLowerCase().endsWith('keyframes')) return;
    let declarations = 0;
    let custom = 0;
    rule.each((child) => {
      if (child.type !== 'decl') return;
      declarations += 1;
      if (child.prop.startsWith('--')) custom += 1;
    });
    for (const selector of rule.selectors) {
      out.push({ selector: sdNorm(selector), rule, tokenOnly: declarations > 0 && declarations === custom });
    }
  });
  return out;
}

describe('P1b design CSS specificity (R5-388-02)', () => {
  it('the specificity calculator is right on the forms that matter', () => {
    expect(sdSpecificity(SD_FRAME_PREFIX)).toEqual([0, 3, 0]);
    expect(sdSpecificity(sdBodyForm('frame'))).toEqual([0, 3, 1]);
    expect(sdSpecificity(sdPrefix('stats-desk'))).toEqual([0, 4, 0]);
    expect(sdSpecificity(sdBodyForm('stats-desk'))).toEqual([0, 4, 1]);
    expect(sdSpecificity(`:root[data-theme='dark'] ${sdPrefix('stats-desk')}`)).toEqual([0, 6, 0]);
    expect(sdSpecificity(`:root:not([data-theme='light']) ${sdPrefix('stats-desk')}`)).toEqual([0, 6, 0]);
    expect(sdSpecificity(":root[data-site-theme='data-dense'] body")).toEqual([0, 2, 1]);
    expect(sdSpecificity(":root[data-site-theme='modern'] .panel")).toEqual([0, 3, 0]);
    expect(sdSpecificity(':where(.a) .b:not(.c, #d)')).toEqual([1, 1, 0]);
  });

  it('frame.css is at least 0,3,0 everywhere and body rules at least 0,3,1', () => {
    const selectors = sdSelectors(sdCss('frame'));
    expect(selectors.length).toBeGreaterThan(0);
    for (const { selector } of selectors) {
      const spec = sdSpecificity(selector);
      expect(sdCmp(spec, [0, 3, 0]), selector).toBeGreaterThanOrEqual(0);
      if (selector.startsWith('body:')) expect(sdCmp(spec, [0, 3, 1]), selector).toBeGreaterThanOrEqual(0);
    }
  });

  it.each(SD_DESIGNS)('%s.css is at least 0,4,0 everywhere and beats frame.css at the same anchor', (design) => {
    const selectors = sdSelectors(sdCss(design));
    expect(selectors.length).toBeGreaterThan(0);
    for (const { selector } of selectors) {
      expect(sdCmp(sdSpecificity(selector), [0, 4, 0]), selector).toBeGreaterThanOrEqual(0);
    }
    expect(sdCmp(sdSpecificity(sdPrefix(design)), sdSpecificity(SD_FRAME_PREFIX))).toBeGreaterThan(0);
    expect(sdCmp(sdSpecificity(sdBodyForm(design)), sdSpecificity(sdBodyForm('frame')))).toBeGreaterThan(0);
  });

  it('every frame rule that can reach a preset-styled element out-specifies the preset rule', () => {
    const presets = [
      ...sdSelectors(sdRead('src/styles/themes.css')),
      ...sdSelectors(sdRead('src/styles/layouts.css')),
    ].filter((entry) => !entry.tokenOnly);
    // What reaches below <html> in the presets: `body`, `.panel`, `.split` (themes.css), and the
    // sidebar structure (layouts.css: .layout-*, .container.layout-shell), which design markup never uses.
    const reachable = presets.filter((entry) => /(?:^|[ >])(?:body|\.panel|\.split)$/.test(entry.selector));
    expect(reachable.map((entry) => entry.selector.replace(/^:root\[data-site-theme='[a-z-]+'\] /, ''))).toEqual([
      '.panel',
      'body',
      '.split',
    ]);
    const maxReach = reachable.reduce<SdSpec>((max, entry) => {
      const spec = sdSpecificity(entry.selector);
      return sdCmp(spec, max) > 0 ? spec : max;
    }, [0, 0, 0]);
    expect(sdCmp(maxReach, [0, 3, 0])).toBeLessThanOrEqual(0);
    const frame = sdSelectors(sdCss('frame'));
    for (const { selector } of frame) {
      if (!/(?:^|[ >])(?:\.panel|\.split)$/.test(selector) && !/^body:has\(/.test(selector)) continue;
      const floor = selector.startsWith('body:has(') ? [0, 2, 1] as SdSpec : [0, 3, 0] as SdSpec;
      expect(sdCmp(sdSpecificity(selector), floor), selector).toBeGreaterThan(0);
    }
    // Every other preset rule is either a token declaration or keyed on the sidebar classes.
    for (const entry of presets.filter((p) => !reachable.includes(p))) {
      expect(entry.selector, entry.selector).toMatch(/layout-(?:shell|nav|main)|\[data-site-layout=/);
    }
  });
});

// ---- colour pairs of every site theme and design (AFLDB-ISSUE-441) ----
describe('colour tokens of every site theme and design, light and dark (AFLDB-ISSUE-441)', () => {
  type Tokens = Record<string, string>;
  type Reader = { siteTheme: string; prefersDark: boolean; choice: 'light' | 'dark' | null };
  /** The four ways a reader gets light or dark: nothing stored (the OS decides) or a stored choice against the OS. */
  const READERS: { name: string; dark: boolean; prefersDark: boolean; choice: Reader['choice'] }[] = [
    { name: 'light (OS)', dark: false, prefersDark: false, choice: null },
    { name: 'light (chosen, dark OS)', dark: false, prefersDark: true, choice: 'light' },
    { name: 'dark (OS)', dark: true, prefersDark: true, choice: null },
    { name: 'dark (chosen, light OS)', dark: true, prefersDark: false, choice: 'dark' },
  ];
  const DESIGN_FILES = ['footy-record', 'stats-desk', 'club-archive'] as const;

  /** Whether one compound `:root…` selector matches <html> for this reader; undefined for anything it cannot read. */
  function rootMatches(compound: string, reader: Reader): boolean | undefined {
    if (!compound.startsWith(':root')) return undefined;
    let rest = compound.slice(':root'.length);
    let ok = true;
    while (rest) {
      const m = /^(:not\()?\[data-(theme|site-theme)=['"]([\w-]+)['"]\](\))?/.exec(rest);
      if (!m || Boolean(m[1]) !== Boolean(m[4])) return undefined;
      const is = (m[2] === 'theme' ? reader.choice : reader.siteTheme) === m[3];
      if (is === Boolean(m[1])) ok = false;
      rest = rest.slice(m[0].length);
    }
    return ok;
  }

  type Entry = { root: string; target: string; media: string; decls: Tokens; spec: SdSpec };
  /** Every rule that declares a custom property, split into its `:root…` part and the element under it. */
  function entriesOf(file: string): Entry[] {
    const out: Entry[] = [];
    parseCss(sdRead(`src/styles/${file}`)).walkRules((rule) => {
      const decls: Tokens = {};
      rule.each((c) => { if (c.type === 'decl' && c.prop.startsWith('--')) decls[c.prop] = c.value.trim(); });
      if (Object.keys(decls).length === 0) return;
      const parent = rule.parent;
      const media = parent?.type === 'atrule' ? (parent as unknown as { params: string }).params : '';
      for (const raw of rule.selectors) {
        const selector = raw.trim().replace(/\s+/g, ' ');
        const m = /^(:root\S*)(?: (.+))?$/.exec(selector);
        out.push({ root: m ? m[1] : ':root', target: m ? m[2] ?? '' : selector, media, decls, spec: sdSpecificity(selector) });
      }
    });
    return out;
  }
  const CLASSIC = ['globals.css', 'themes.css'].flatMap(entriesOf);
  const DESIGNS = Object.fromEntries(DESIGN_FILES.map((d) => [d, entriesOf(`designs/${d}.css`)]));

  /** The cascade: the matching rules in order of specificity, then source order. */
  function cascade(entries: Entry[], target: string, reader: Reader, from: Tokens = {}): Tokens {
    const live = entries.filter((e) => {
      if (e.target !== target) return false;
      if (e.media && !/prefers-color-scheme/.test(e.media)) return false; // width queries set no colour (asserted below)
      if (e.media && !reader.prefersDark) return false;
      const hit = rootMatches(e.root, reader);
      expect(hit, `a :root selector this test cannot read: ${e.root}`).not.toBeUndefined();
      return hit;
    });
    return live.map((e, i) => ({ e, i })).sort((a, b) => sdCmp(a.e.spec, b.e.spec) || a.i - b.i)
      .reduce<Tokens>((acc, { e }) => ({ ...acc, ...e.decls }), { ...from });
  }

  const isColour = (v: string) => /^(?:#|rgba?\(|hsla?\(|transparent$)/.test(v);
  const rgb = (h: string) => { expect(h).toMatch(/^#[0-9a-f]{6}$/i); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const lum = (c: number[]) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const SURFACES = ['--bg', '--bg-subtle', '--bg-raised', '--bg-hover'];

  const TEXT = ['--text', '--text-muted', '--text-faint', '--accent', '--accent-hover'];
  const RESULTS = ['--win', '--loss', '--draw'];
  /** Every pair below its minimum: text 4.5:1; the focus ring and the edge of a field (--border-strong mixed towards --text) 3:1. */
  function failures(t: Tokens, text: string[], tokenEdge: boolean): string[] {
    const out: string[] = [];
    const check = (name: string, fg: number[], bg: string, min: number) => {
      const r = ratio(fg, rgb(t[bg]));
      if (r < min) out.push(`${name} on ${bg} ${t[bg]}: ${r.toFixed(2)} < ${min}`);
    };
    const mix = parseFloat(t['--ds-field-edge-mix'] ?? '35%') / 100;
    const edge = rgb(t['--border-strong']).map((v, i) => v * (1 - mix) + rgb(t['--text'])[i] * mix);
    for (const surface of SURFACES) {
      for (const name of text) check(`${name} ${t[name]}`, rgb(t[name]), surface, 4.5);
      check(`--focus ${t['--focus']}`, rgb(t['--focus']), surface, 3);
      if (tokenEdge) check('field edge', edge, surface, 3);
    }
    check(`badge --accent ${t['--accent']}`, rgb(t['--accent']), '--accent-subtle', 4.5);
    check(`button --text-invert ${t['--text-invert']}`, rgb(t['--text-invert']), '--accent', 4.5);
    return out;
  }

  it('covers every selectable site theme, and no width query sets a colour', () => {
    const styled = new Set([...sdRead('src/styles/themes.css').matchAll(/\[data-site-theme='([\w-]+)'\]/g)].map((m) => m[1]));
    expect([...styled].sort()).toEqual(SITE_THEMES.map((t) => t.value).filter((v) => v !== 'classic').sort());
    for (const e of [...CLASSIC, ...Object.values(DESIGNS).flat()]) {
      if (!e.media || /^\(prefers-color-scheme: dark\)$/.test(e.media)) continue;
      expect(Object.entries(e.decls).filter(([, v]) => isColour(v)), `${e.media} ${e.target}`).toEqual([]);
    }
  });

  it.each(SITE_THEMES.map((t) => t.value))('site theme %s: text, placeholder, links, focus ring and field edge are readable on all four surfaces', (siteTheme) => {
    const failed = Object.fromEntries(READERS.map((r) => [r.name, failures(cascade(CLASSIC, '', { siteTheme, ...r }), [...TEXT, ...RESULTS], true)]));
    expect(failed).toEqual(Object.fromEntries(READERS.map((r) => [r.name, []])));
  });

  it.each(SITE_THEMES.map((t) => t.value).filter((v) => v !== 'classic'))('site theme %s: every colour its light block sets is set again in both dark blocks, which agree', (siteTheme) => {
    const own = CLASSIC.filter((e) => e.target === '' && e.root.includes(`[data-site-theme='${siteTheme}']`));
    const light = own.filter((e) => e.root === `:root[data-site-theme='${siteTheme}']`);
    const dark = own.filter((e) => e.root !== `:root[data-site-theme='${siteTheme}']`);
    expect([light.length, dark.length]).toEqual([1, 2]);
    const colours = Object.entries(light[0].decls).filter(([, v]) => isColour(v)).map(([k]) => k);
    expect(colours.length).toBeGreaterThan(5);
    for (const block of dark) expect(colours.filter((k) => !(k in block.decls)), `${block.root}: light values that stay in dark mode`).toEqual([]);
    expect(dark[1].decls).toEqual(dark[0].decls);
  });

  it.each(DESIGN_FILES)('design %s: the pairs its search fields and suggestions use, its pages and its consent banner, and no site theme colour shows through', (design) => {
    const wrapper = sdPrefix(design);
    const targets = [wrapper, `body:has(> ${wrapper})`, `body:has(> ${wrapper}) > .consent-banner`];
    for (const target of targets) {
      for (const r of READERS) {
        const seen = SITE_THEMES.map(({ value: siteTheme }) => {
          const page = cascade(CLASSIC, '', { siteTheme, ...r });
          return cascade(DESIGNS[design], target, { siteTheme, ...r }, page);
        });
        // Footy Record and Club Archive draw their own field edges (in --text or their own tokens): the rendered check
        // (tests/a11y/search-fields.spec.ts) measures those
        expect(failures(seen[0], TEXT, design === 'stats-desk'), `${target} ${r.name}`).toEqual([]);
        const colours = (t: Tokens) => Object.fromEntries(Object.entries(t).filter(([, v]) => isColour(v)));
        for (const other of seen) expect(colours(other), `${target} ${r.name}`).toEqual(colours(seen[0]));
      }
    }
  });
});

// ---- token completeness (R5-388-03) ----
function sdCustomProps(rule: Rule): string[] {
  const props: string[] = [];
  rule.each((child) => {
    if (child.type === 'decl' && child.prop.startsWith('--')) props.push(child.prop);
  });
  return props;
}

/** Every custom property Classic declares under a :root selector, and those a Classic dark block sets. */
function sdClassicTokens(): { all: Set<string>; dark: Set<string> } {
  const all = new Set<string>();
  const dark = new Set<string>();
  for (const file of ['globals.css', 'themes.css', 'layouts.css']) {
    parseCss(sdRead(`src/styles/${file}`)).walkRules((rule) => {
      if (!rule.selectors.some((s) => /(^|[^\w-]):root(?![\w-])/.test(s))) return;
      const isDark = rule.selectors.some((s) => s.includes("[data-theme='dark']") || s.includes(":not([data-theme='light'])"));
      for (const prop of sdCustomProps(rule)) {
        all.add(prop);
        if (isDark) dark.add(prop);
      }
    });
  }
  return { all, dark };
}

/** The custom properties declared by the rules whose selector list includes `selectorText`. */
function sdDeclared(css: string, selectorText: string, where: 'top' | 'dark-media'): Set<string> {
  const props = new Set<string>();
  parseCss(css).walkRules((rule) => {
    const parent = rule.parent;
    const top = parent?.type === 'root';
    const darkMedia = parent?.type === 'atrule'
      && (parent as AtRule).name.toLowerCase() === 'media'
      && /prefers-color-scheme:\s*dark/i.test((parent as AtRule).params);
    if (where === 'top' ? !top : !darkMedia) return;
    if (!rule.selectors.map(sdNorm).includes(selectorText)) return;
    for (const prop of sdCustomProps(rule)) props.add(prop);
  });
  return props;
}

describe('P1b design token completeness (R5-388-03)', () => {
  const classic = sdClassicTokens();

  it('finds the Classic token set (a floor, so a broken scan cannot pass vacuously)', () => {
    expect(classic.all.size).toBeGreaterThanOrEqual(28);
    for (const token of ['--bg', '--win', '--edge-shadow', '--font-sans', '--measure', '--gutter', '--header-h', '--radius-pill']) {
      expect(classic.all.has(token), token).toBe(true);
    }
    expect(classic.dark.size).toBeGreaterThanOrEqual(18);
    expect(classic.dark.has('--win')).toBe(true);
    expect(classic.dark.has('--font-sans')).toBe(false);
  });

  it.each(SD_DESIGNS)('%s declares every Classic token in its light rules (wrapper, body, consent banner)', (design) => {
    const css = sdCss(design);
    const prefix = sdPrefix(design);
    const body = sdBodyForm(design);
    for (const selector of [prefix, body, `${body} > .consent-banner`]) {
      const declared = sdDeclared(css, selector, 'top');
      const missing = [...classic.all].filter((token) => !declared.has(token));
      expect(missing, `${design} light ${selector}`).toEqual([]);
    }
  });

  it.each(SD_DESIGNS)('%s declares every Classic dark token on BOTH dark paths', (design) => {
    const css = sdCss(design);
    const prefix = sdPrefix(design);
    const body = sdBodyForm(design);
    for (const target of [prefix, body, `${body} > .consent-banner`]) {
      const stored = sdDeclared(css, `:root[data-theme='dark'] ${target}`, 'top');
      const system = sdDeclared(css, `:root:not([data-theme='light']) ${target}`, 'dark-media');
      expect([...classic.dark].filter((token) => !stored.has(token)), `${design} stored dark ${target}`).toEqual([]);
      expect([...classic.dark].filter((token) => !system.has(token)), `${design} system dark ${target}`).toEqual([]);
    }
  });

  it.each(SD_DESIGNS)('%s declares every --ds-* token that frame.css reads', (design) => {
    const wanted = new Set([...sdCss('frame').matchAll(/var\((--ds-[\w-]+)/g)].map((m) => m[1]));
    expect(wanted.size).toBeGreaterThan(0);
    for (const selector of [sdPrefix(design), sdBodyForm(design)]) {
      const declared = sdDeclared(sdCss(design), selector, 'top');
      expect([...wanted].filter((token) => !declared.has(token)), `${design} ${selector}`).toEqual([]);
    }
  });

  it('the completeness check can fail (a design missing --win is reported)', () => {
    const css = `${sdPrefix('stats-desk')} { --bg: #fff; }`;
    const declared = sdDeclared(css, sdPrefix('stats-desk'), 'top');
    expect([...classic.all].filter((token) => !declared.has(token))).toContain('--win');
  });
});

// ---- consent banner placement (PR #45 review R3) ----
describe('P1b consent banner bottom edge (R3)', () => {
  /** `bottom` declarations on the design's banner rule: [media condition or '', value]. */
  const bannerBottoms = (design: (typeof SD_DESIGNS)[number]): Array<[string, string]> => {
    const banner = sdNorm(`${sdBodyForm(design)} > .consent-banner`);
    const found: Array<[string, string]> = [];
    parseCss(sdCss(design)).walkDecls('bottom', (decl) => {
      const rule = decl.parent as Rule;
      if (!rule.selectors?.map(sdNorm).includes(banner)) return;
      const media = rule.parent?.type === 'atrule' ? (rule.parent as AtRule).params : '';
      found.push([sdNorm(media), decl.value]);
    });
    return found;
  };

  // Classic's globals.css lifts the banner by `--tabbar-height` at 640px and narrower, above its own tab bar.
  it.each(['footy-record', 'club-archive'] as const)('%s (no bottom bar) resets it to 0 outside any media query', (design) => {
    expect(bannerBottoms(design)).toContainEqual(['', '0']);
  });

  it('stats-desk puts it on its bottom tabs where they show', () => {
    expect(bannerBottoms('stats-desk').some(([media, value]) => /max-width/.test(media) && /--tabbar-height/.test(value))).toBe(true);
  });
});

// ---- fonts (LQ5-1, R5-388-07, LQ5-2) ----
describe('P1b design fonts module (LQ5-1)', () => {
  const importOfFonts = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s*)['"][^'"]*site-design-fonts['"]/m;

  it('is imported by src/app/layout.tsx and by nothing under src/components (or anywhere else)', () => {
    const importers: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of sfs.readdirSync(spath.join(SD_ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.(?:ts|tsx|js|jsx|mjs)$/.test(entry.name) && importOfFonts.test(sdRead(rel))) importers.push(rel);
      }
    };
    walk('src');
    expect(importers).toEqual(['src/app/layout.tsx']);
    expect(importers.filter((file) => file.startsWith('src/components/'))).toEqual([]);
  });

  // [family, weight/style faces, variable] per call, in file order. The Stats Desk Pi calls share their Latin1
  // call's family and variable (same value), so nine variables cover eleven calls.
  const FONT_CALLS: Array<[string, string, string]> = [
    ['Barlow Condensed', '600 normal,700 normal,800 normal', '--font-ds-barlow-condensed'],
    ['Barlow', '400 normal,500 normal,600 normal', '--font-ds-barlow'],
    ['Source Serif 4', '400 normal,600 normal', '--font-ds-source-serif'],
    ['AFLDB Stats Sans', '400 normal,500 normal,600 normal,700 normal', '--font-ds-stats-sans'],
    ['AFLDB Stats Sans', '400 normal,500 normal,600 normal,700 normal', '--font-ds-stats-sans'],
    ['AFLDB Stats Mono', '400 normal,500 normal,600 normal', '--font-ds-stats-mono'],
    ['AFLDB Stats Mono', '400 normal,500 normal,600 normal', '--font-ds-stats-mono'],
    ['Libre Caslon Text', '400 normal,700 normal', '--font-ds-caslon'],
    ['Libre Caslon Text', '400 italic', '--font-ds-caslon-italic'],
    ['Libre Franklin', '400 normal,500 normal,600 normal', '--font-ds-libre-franklin'],
    ['Courier Prime', '400 normal,700 normal', '--font-ds-courier-prime'],
  ];
  const fontCalls = (): Array<[string, string]> =>
    [...sdRead('src/lib/site-design-fonts.ts').matchAll(/=\s*([A-Za-z_][A-Za-z0-9_]*)\(\{([\s\S]*?)\n\}\);/g)].map((m) => [m[1], m[2]]);

  it('every font call is next/font/local, swap and preload: false, under its published family and --font-ds-* variable', () => {
    const text = sdRead('src/lib/site-design-fonts.ts');
    const calls = fontCalls();
    expect(calls.map(([loader]) => loader)).toEqual(FONT_CALLS.map(() => 'localFont'));
    calls.forEach(([, body], i) => {
      const [family, faces, variable] = FONT_CALLS[i];
      expect(body, family).toMatch(/preload:\s*false/);
      expect(body, family).toMatch(/display:\s*'swap'/);
      expect(body, family).not.toMatch(/subsets:/);
      expect(/\{\s*prop:\s*'font-family',\s*value:\s*"'([^']+)'"\s*\}/.exec(body)?.[1], family).toBe(family);
      expect([...body.matchAll(/weight:\s*'(\d+)',\s*style:\s*'(normal|italic)'/g)].map((m) => `${m[1]} ${m[2]}`).join(','), family).toBe(faces);
      expect(/variable:\s*'(--font-ds-[\w-]+)'/.exec(body)?.[1], family).toBe(variable);
    });
    expect(text).not.toMatch(/preload:\s*true/);
    expect(text).toContain('export function designFontClass(design: Exclude<SiteDesign, \'classic\'>): string');
  });

  it('imports only next/font/local (Classic is self-hosted too since ISSUE-391)', () => {
    const imports = [...sdRead('src/lib/site-design-fonts.ts').matchAll(/^import\s[^;]*?from\s*'([^']+)';/gm)].map((m) => m[1]);
    expect(imports).toEqual(['next/font/local', '@/lib/site-settings']);
    expect(sdRead('src/lib/site-design-fonts.ts')).not.toMatch(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"]next\/font\/google['"]/);
    expect(sdRead('src/app/layout.tsx')).not.toMatch(/next\/font\/google/);
  });

  it('no design @font-face uses a Classic family name, so Classic text can never match a design face (F-001)', () => {
    // Classic's families are the ones src/lib/classic-fonts.ts declares (ISSUE-391; before it, layout.tsx's
    // next/font/google loaders of the same names).
    const classic = [...new Set([...sdRead('src/lib/classic-fonts.ts').matchAll(/\{\s*prop:\s*'font-family',\s*value:\s*"'([^']+)'"\s*\}/g)].map((m) => m[1]))];
    expect(classic.sort()).toEqual(['IBM Plex Mono', 'IBM Plex Sans', 'Newsreader']);
    const text = sdRead('src/lib/site-design-fonts.ts');
    const declared = [...text.matchAll(/\{\s*prop:\s*'font-family',\s*value:\s*"'([^']+)'"\s*\}/g)].map((m) => m[1]);
    expect(declared.length).toBe(FONT_CALLS.length);
    const fallbacks = [...text.matchAll(/fallback:\s*\["'([^']+)'"\]/g)].map((m) => m[1]);
    for (const name of [...declared, ...fallbacks]) {
      for (const family of classic) {
        expect(name === family || name === `${family} Fallback`, `${name} collides with Classic's ${family}`).toBe(false);
      }
    }
    // Stats Desk's wrapper tokens read only its own families, never Classic's --font-plex-* variables.
    const css = sdRead('src/styles/designs/stats-desk.css');
    const wrapper = /\.site-design\.ds-root\.ds-stats-desk\[data-site-design="stats-desk"\] \{([\s\S]*?)\n\}/.exec(css);
    expect(wrapper).not.toBeNull();
    for (const token of ['--font-serif', '--font-sans', '--ds-font-sans-bold']) {
      expect(wrapper![1], token).toMatch(new RegExp(`${token}:\\s*var\\(--font-ds-stats-sans,`));
    }
    for (const token of ['--font-mono', '--ds-font-mono-semibold']) {
      expect(wrapper![1], token).toMatch(new RegExp(`${token}:\\s*var\\(--font-ds-stats-mono,`));
    }
    expect(wrapper![1]).not.toMatch(/--font-plex-/);
  });

  it('a family that shares a name with another call reuses that fallback face instead of emitting its own', () => {
    const calls = fontCalls();
    const seen = new Set<string>();
    calls.forEach(([, body], i) => {
      const [family] = FONT_CALLS[i];
      const expected = seen.has(family) ? `'${family} Fallback'` : null;
      seen.add(family);
      if (expected) {
        expect(body, family).toMatch(/adjustFontFallback:\s*false/);
        expect(body, family).toContain(`fallback: ["${expected}"]`);
      } else {
        expect(body, family).not.toMatch(/adjustFontFallback:\s*false/);
      }
    });
  });

  it('every referenced font file exists and every file in the font folder matches the README SHA-256 list', () => {
    const dir = 'src/lib/fonts/site-design';
    const readme = sdRead(`${dir}/README.md`);
    const block = /```sha256\n([\s\S]*?)```/.exec(readme);
    expect(block, 'README.md has a ```sha256 block').not.toBeNull();
    const listed = new Map(block![1].trim().split('\n').map((line) => {
      const m = /^([0-9a-f]{64}) {2}(\S+)$/.exec(line);
      expect(m, line).not.toBeNull();
      return [m![2], m![1]] as [string, string];
    }));
    const onDisk: string[] = [];
    for (const sub of sfs.readdirSync(spath.join(SD_ROOT, dir), { withFileTypes: true })) {
      if (!sub.isDirectory()) continue;
      for (const f of sfs.readdirSync(spath.join(SD_ROOT, dir, sub.name))) onDisk.push(`${sub.name}/${f}`);
    }
    expect([...listed.keys()].sort()).toEqual(onDisk.sort());
    for (const [rel, sha] of listed) {
      const bytes = sfs.readFileSync(spath.join(SD_ROOT, dir, rel));
      expect(createHash('sha256').update(bytes).digest('hex'), rel).toBe(sha);
      if (rel.endsWith('.woff2')) expect(bytes.subarray(0, 4).toString('latin1'), rel).toBe('wOF2');
    }
    const referenced = [...sdRead('src/lib/site-design-fonts.ts').matchAll(/path:\s*'\.\/fonts\/site-design\/([^']+)'/g)].map((m) => m[1]);
    expect(referenced.length).toBe(30); // 28 files; the Libre Franklin variable file is declared once per weight
    for (const rel of referenced) {
      expect(sfs.existsSync(spath.join(SD_ROOT, dir, rel)), rel).toBe(true);
      expect(listed.has(rel), rel).toBe(true);
    }
    // Every font file on disk is used, and every family folder carries its licence text.
    expect(new Set(referenced)).toEqual(new Set(onDisk.filter((f) => f.endsWith('.woff2'))));
    for (const sub of new Set(onDisk.map((f) => f.split('/')[0]))) {
      expect(onDisk.some((f) => f.startsWith(`${sub}/`) && /^(OFL\.txt|LICENSE\.(txt|md))$/.test(f.split('/')[1])), sub).toBe(true);
    }
  });
});

// ---- Classic fonts self-hosted (AFLDB-ISSUE-391) ----
describe('Classic fonts module (AFLDB-ISSUE-391)', () => {
  const MODULE = 'src/lib/classic-fonts.ts';
  const DIR = 'src/lib/fonts/classic';
  const LATIN_RANGE = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
  // [family, Google subsets in Google's CSS order, faces per call, variable]
  const FAMILIES: Array<[string, string[], string, string]> = [
    ['Newsreader', ['vietnamese', 'latin-ext', 'latin'], '200 800 normal', '--font-newsreader'],
    ['IBM Plex Sans', ['cyrillic-ext', 'cyrillic', 'greek', 'vietnamese', 'latin-ext', 'latin'], '400 normal,500 normal,600 normal', '--font-plex-sans'],
    ['IBM Plex Mono', ['cyrillic-ext', 'cyrillic', 'symbols2', 'vietnamese', 'latin-ext', 'latin'], '400 normal,500 normal', '--font-plex-mono'],
  ];
  const calls = (): Array<[string, string, string]> =>
    [...sdRead(MODULE).matchAll(/const\s+(\w+)\s*=\s*([A-Za-z_]\w*)\(\{([\s\S]*?)\n\}\);/g)].map((m) => [m[1], m[2], m[3]]);

  it('is imported only by src/app/layout.tsx, which uses its class string and no Google font loader', () => {
    const importers: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of sfs.readdirSync(spath.join(SD_ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.(?:ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
          const text = sdRead(rel);
          if (/['"]@\/lib\/classic-fonts['"]/.test(text)) importers.push(rel);
          expect(text, rel).not.toMatch(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"]next\/font\/google['"]/);
        }
      }
    };
    walk('src');
    expect(importers).toEqual(['src/app/layout.tsx']);
    const layout = sdRead('src/app/layout.tsx');
    expect(layout).toContain("import { classicFontClass } from '@/lib/classic-fonts';");
    expect(layout).toMatch(/const fonts = classicFontClass;/);
    const imports = [...sdRead(MODULE).matchAll(/^import\s[^;]*?['"]([^'"]+)['"];/gm)].map((m) => m[1]);
    expect(imports).toEqual(['next/font/local', '@/styles/classic-font-fallbacks.css']);
  });

  it('declares one next/font/local call per family and Google subset, with Google\'s faces, preloads and fallback', () => {
    const all = calls();
    expect(all.map(([, loader]) => loader)).toEqual(all.map(() => 'localFont'));
    const expected = FAMILIES.flatMap(([family, subsets, faces, variable]) => subsets.map((subset) => ({ family, subset, faces, variable })));
    expect(all.length).toBe(expected.length); // 15
    all.forEach(([name, , body], i) => {
      const { family, subset, faces, variable } = expected[i];
      const label = `${name} (${family} ${subset})`;
      expect(/\{\s*prop:\s*'font-family',\s*value:\s*"'([^']+)'"\s*\}/.exec(body)?.[1], label).toBe(family);
      expect([...body.matchAll(/weight:\s*'([\d ]+)',\s*style:\s*'(normal|italic)'/g)].map((m) => `${m[1]} ${m[2]}`).join(','), label).toBe(faces);
      expect(body, label).toMatch(/display:\s*'swap'/);
      expect(body, label).toMatch(/adjustFontFallback:\s*false/);
      expect(body, label).toContain(`fallback: ["'${family} Fallback'"]`);
      expect(body, label).toMatch(/\{\s*prop:\s*'unicode-range',\s*value:\s*'U\+[0-9A-F]/);
      expect(body.includes(`font-stretch', value: '100%'`), label).toBe(family === 'IBM Plex Sans');
      const latin = subset === 'latin';
      expect(body, label).toMatch(latin ? /preload:\s*true/ : /preload:\s*false/);
      expect(/variable:\s*'(--font-[\w-]+)'/.exec(body)?.[1] ?? null, label).toBe(latin ? variable : null);
      if (latin) expect(body, label).toContain(`{ prop: 'unicode-range', value: '${LATIN_RANGE}' }`);
      for (const m of body.matchAll(/path:\s*'\.\/fonts\/classic\/([^']+)'/g)) expect(m[1], label).toContain(`-${subset}-`);
    });
  });

  it('builds the <html> class from EVERY call (none tree-shaken, review F-103) but keeps only the latin variables', () => {
    const text = sdRead(MODULE);
    const names = calls().map(([name]) => name);
    const all = /const ALL = \[([\s\S]*?)\];/.exec(text);
    expect(all).not.toBeNull();
    expect(all![1].split(',').map((n) => n.trim()).filter(Boolean)).toEqual(names);
    expect(text).toContain('const LATIN: readonly object[] = [newsreaderLatin, plexSansLatin, plexMonoLatin];');
    expect(text).toMatch(/export const classicFontClass: string = ALL\s*\.filter\(\(font\) => LATIN\.includes\(font\)\)\s*\.map\(\(font\) => \('variable' in font \? font\.variable : ''\)\)\s*\.join\(' '\);/);
  });

  it('ships the three fallback faces with next/font/google\'s metrics for these families', () => {
    const css = sdRead('src/styles/classic-font-fallbacks.css');
    const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1].replace(/\s+/g, ' ').trim());
    expect(faces).toEqual([
      "font-family: 'Newsreader Fallback'; src: local(\"Times New Roman\"); ascent-override: 69.68%; descent-override: 25.12%; line-gap-override: 0.00%; size-adjust: 105.48%;",
      "font-family: 'IBM Plex Sans Fallback'; src: local(\"Arial\"); ascent-override: 101.32%; descent-override: 27.18%; line-gap-override: 0.00%; size-adjust: 101.17%;",
      "font-family: 'IBM Plex Mono Fallback'; src: local(\"Arial\"); ascent-override: 76.16%; descent-override: 20.43%; line-gap-override: 0.00%; size-adjust: 134.59%;",
    ]);
    // No // line comment: CSS has none, and one would swallow the first rule.
    expect(css).not.toMatch(/^\/\//m);
  });

  it('every referenced font file exists and every file in the folder matches the README SHA-256 list', () => {
    const readme = sdRead(`${DIR}/README.md`);
    const block = /```sha256\n([\s\S]*?)```/.exec(readme);
    expect(block, 'README.md has a sha256 block').not.toBeNull();
    const listed = new Map(block![1].trim().split('\n').map((line) => {
      const m = /^([0-9a-f]{64}) {2}(\S+)$/.exec(line);
      expect(m, line).not.toBeNull();
      return [m![2], m![1]] as [string, string];
    }));
    const onDisk: string[] = [];
    for (const sub of sfs.readdirSync(spath.join(SD_ROOT, DIR), { withFileTypes: true })) {
      if (!sub.isDirectory()) continue;
      for (const file of sfs.readdirSync(spath.join(SD_ROOT, DIR, sub.name))) onDisk.push(`${sub.name}/${file}`);
    }
    expect([...listed.keys()].sort()).toEqual(onDisk.sort());
    for (const [rel, sha] of listed) {
      const bytes = sfs.readFileSync(spath.join(SD_ROOT, DIR, rel));
      expect(createHash('sha256').update(bytes).digest('hex'), rel).toBe(sha);
      if (rel.endsWith('.woff2')) expect(bytes.subarray(0, 4).toString('latin1'), rel).toBe('wOF2');
    }
    const referenced = [...sdRead(MODULE).matchAll(/path:\s*'\.\/fonts\/classic\/([^']+)'/g)].map((m) => m[1]);
    expect(referenced.length).toBe(33); // 21 files; each IBM Plex Sans file is declared for 400, 500 and 600
    expect(new Set(referenced)).toEqual(new Set(onDisk.filter((file) => file.endsWith('.woff2'))));
    expect(new Set(referenced).size).toBe(21);
    for (const sub of new Set(onDisk.map((file) => file.split('/')[0]))) {
      expect(onDisk.includes(`${sub}/OFL.txt`), sub).toBe(true);
    }
  });
});
// ---- END P1b CSS scope and token cases ----

// ---- Page branch invariants (AFLDB-ISSUE-388 P2 plan 12.1 (a), R6-388-05; P3 review 3.2, R7-388-02) ----
// Retained static guard, no Git and no baseline copy: each converted page may only gain the resolver call and ONE
// conditional return to its design presentation, after its data loading and redirects and before the Classic return.
// Presentation modules read no cookie, header, Draft Mode or search parameter. Comments are stripped before matching.
const P2_PAGES = [
  'src/app/page.tsx',
  'src/app/players/[slug]/page.tsx',
  'src/app/players/[slug]/matches/page.tsx',
  'src/app/draft/page.tsx',
  'src/app/draft/[year]/page.tsx',
] as const;
const P3_PAGES = [
  'src/app/seasons/page.tsx',
  'src/app/seasons/[year]/page.tsx',
  'src/app/clubs/page.tsx',
  'src/app/clubs/[slug]/page.tsx',
  'src/app/clubs/compare/page.tsx',
  'src/app/venues/page.tsx',
  'src/app/venues/[slug]/page.tsx',
  'src/app/coaches/page.tsx',
  'src/app/coaches/[slug]/page.tsx',
  'src/app/coaches/compare/page.tsx',
] as const;
// P4 (AFLDB-ISSUE-388, plan 15.3 / launch review 3.5): the records, awards, Brownlow and honour routes.
const P4_PAGES = [
  'src/app/records/page.tsx',
  'src/app/records/[category]/page.tsx',
  'src/app/records/after-the-siren/page.tsx',
  'src/app/records/coaches/page.tsx',
  'src/app/records/family/page.tsx',
  'src/app/records/father-son/page.tsx',
  'src/app/records/first-kick-goal/page.tsx',
  'src/app/awards/page.tsx',
  'src/app/awards/[slug]/page.tsx',
  'src/app/awards/[slug]/[season]/page.tsx',
  'src/app/brownlow/page.tsx',
  'src/app/brownlow/[year]/page.tsx',
  'src/app/hall-of-fame/page.tsx',
  'src/app/honour-teams/[slug]/page.tsx',
] as const;
// P5 (AFLDB-ISSUE-388, plan 15.4 / launch review 3.3): the search, player index and compare, match, venue match history
// and Grid Solver pages. `/advanced-search` is NOT here: it is redirect-only (REDIRECT_ONLY_ROUTES) and has no branch.
const P5_PAGES = [
  'src/app/search/page.tsx',
  'src/app/search/qualifying-matches/page.tsx',
  'src/app/match-search/page.tsx',
  'src/app/players/page.tsx',
  'src/app/players/compare/page.tsx',
  'src/app/matches/[id]/page.tsx',
  'src/app/venues/[slug]/matches/page.tsx',
  'src/app/grid-solver/page.tsx',
] as const;
// P6 (AFLDB-ISSUE-388, plan section 4 / launch review): `/aflw` and its nine children, `/about` and `/privacy`.
const P6_PAGES = [
  'src/app/aflw/page.tsx',
  'src/app/aflw/clubs/page.tsx',
  'src/app/aflw/clubs/[code]/page.tsx',
  'src/app/aflw/match-search/page.tsx',
  'src/app/aflw/matches/[key]/page.tsx',
  'src/app/aflw/players/page.tsx',
  'src/app/aflw/players/[slug]/page.tsx',
  'src/app/aflw/seasons/page.tsx',
  'src/app/aflw/seasons/[key]/page.tsx',
  'src/app/aflw/venues/page.tsx',
  'src/app/about/page.tsx',
  'src/app/privacy/page.tsx',
] as const;
// AFLDB-ISSUE-411: the public fixture route (one branch, the P3 shape: data, guard, branch, Classic). Since owner decision A
// (23 Dec 2026 evening) the cached page and its force-dynamic club view (`by-club`, reached by the `?club=` rewrite) render
// one shared module, which holds the single branch; both `page.tsx` files only delegate to it (pinned below).
const FIXTURE_PAGES = ['src/app/seasons/[year]/fixtures/season-fixtures.tsx'] as const;
const FIXTURE_ROUTE_FILES = ['src/app/seasons/[year]/fixtures/page.tsx', 'src/app/seasons/[year]/fixtures/by-club/page.tsx'] as const;
const BRANCH_PAGES: readonly string[] = [...P2_PAGES, ...P3_PAGES, ...P4_PAGES, ...P5_PAGES, ...P6_PAGES, ...FIXTURE_PAGES];
// `/players/compare` is the one page with three branches (P5-I-4 option b, plan 15.4).
const COMPARE_PAGE = 'src/app/players/compare/page.tsx';
// The eight P5 routes by design name: each has `pages/<Name>Design.tsx`, a presentation per design, a page id and its page.
const P5_DESIGN_ROUTES = [
  'Search', 'QualifyingMatches', 'MatchSearch', 'PlayersIndex', 'PlayersCompare', 'Match', 'VenueMatches', 'GridSolver',
] as const;
const P5_ROUTE_META: Readonly<Record<(typeof P5_DESIGN_ROUTES)[number], { id: string; page: string }>> = {
  Search: { id: 'search', page: 'src/app/search/page.tsx' },
  QualifyingMatches: { id: 'search-qualifying-matches', page: 'src/app/search/qualifying-matches/page.tsx' },
  MatchSearch: { id: 'match-search', page: 'src/app/match-search/page.tsx' },
  PlayersIndex: { id: 'players-index', page: 'src/app/players/page.tsx' },
  PlayersCompare: { id: 'players-compare', page: 'src/app/players/compare/page.tsx' },
  Match: { id: 'match', page: 'src/app/matches/[id]/page.tsx' },
  VenueMatches: { id: 'venue-matches', page: 'src/app/venues/[slug]/matches/page.tsx' },
  GridSolver: { id: 'grid-solver', page: 'src/app/grid-solver/page.tsx' },
};
const P5_DESIGNS = ['footy-record', 'stats-desk', 'club-archive'] as const;
// The twelve P6 routes by design name: each has `pages/<Name>Design.tsx`, a presentation per design, a page id and its page.
// AFLW names carry an `Aflw` prefix so no module collides with an AFL one (P6-I-4).
const P6_DESIGN_ROUTES = [
  'AflwHome', 'AflwClubs', 'AflwClub', 'AflwMatchSearch', 'AflwMatch', 'AflwPlayers', 'AflwPlayer', 'AflwSeasons', 'AflwSeason',
  'AflwVenues', 'About', 'Privacy',
] as const;
const P6_ROUTE_META: Readonly<Record<(typeof P6_DESIGN_ROUTES)[number], { id: string; page: string }>> = {
  AflwHome: { id: 'aflw-home', page: 'src/app/aflw/page.tsx' },
  AflwClubs: { id: 'aflw-clubs', page: 'src/app/aflw/clubs/page.tsx' },
  AflwClub: { id: 'aflw-club', page: 'src/app/aflw/clubs/[code]/page.tsx' },
  AflwMatchSearch: { id: 'aflw-match-search', page: 'src/app/aflw/match-search/page.tsx' },
  AflwMatch: { id: 'aflw-match', page: 'src/app/aflw/matches/[key]/page.tsx' },
  AflwPlayers: { id: 'aflw-players', page: 'src/app/aflw/players/page.tsx' },
  AflwPlayer: { id: 'aflw-player', page: 'src/app/aflw/players/[slug]/page.tsx' },
  AflwSeasons: { id: 'aflw-seasons', page: 'src/app/aflw/seasons/page.tsx' },
  AflwSeason: { id: 'aflw-season', page: 'src/app/aflw/seasons/[key]/page.tsx' },
  AflwVenues: { id: 'aflw-venues', page: 'src/app/aflw/venues/page.tsx' },
  About: { id: 'about', page: 'src/app/about/page.tsx' },
  Privacy: { id: 'privacy', page: 'src/app/privacy/page.tsx' },
};
// Per P6 page: its dispatcher, the tokens the branch must FOLLOW (the last data call and guard) and PRECEDE (the Classic
// render's first statement or element). Asserted by position (the P5 pattern).
const P6_ORDER: Readonly<Record<string, { dispatcher: string; follows: string[]; precedes: string[] }>> = {
  'src/app/aflw/page.tsx': { dispatcher: 'AflwHomeDesign', follows: ['getAflwLeaders(', 'const top'], precedes: ['const sections'] },
  'src/app/aflw/clubs/page.tsx': {
    dispatcher: 'AflwClubsDesign', follows: ['listAflwClubs(', 'describeFilters('], precedes: ['className="page-header"'],
  },
  'src/app/aflw/clubs/[code]/page.tsx': {
    dispatcher: 'AflwClubDesign', follows: ['notFound(', 'listAflwPlayers('], precedes: ['const sections'],
  },
  'src/app/aflw/match-search/page.tsx': {
    dispatcher: 'AflwMatchSearchDesign', follows: ['runAflwMatchSearch(', 'redirectPastEnd('], precedes: ['className="page-header"'],
  },
  'src/app/aflw/matches/[key]/page.tsx': {
    dispatcher: 'AflwMatchDesign', follows: ['notFound(', 'getAflwMatchScoring('], precedes: ['const sections'],
  },
  'src/app/aflw/players/page.tsx': {
    dispatcher: 'AflwPlayersDesign', follows: ['listAflwPlayers(', 'redirectPastEnd(', 'const sortHref'], precedes: ['const filters'],
  },
  'src/app/aflw/players/[slug]/page.tsx': {
    dispatcher: 'AflwPlayerDesign', follows: ['notFound(', 'getAflwPlayerMatches(', 'redirectPastEnd('], precedes: ['const sections'],
  },
  'src/app/aflw/seasons/page.tsx': {
    dispatcher: 'AflwSeasonsDesign', follows: ['listAflwSeasons(', 'describeFilters('], precedes: ['className="page-header"'],
  },
  'src/app/aflw/seasons/[key]/page.tsx': {
    dispatcher: 'AflwSeasonDesign', follows: ['notFound(', 'getAflwSeasonMatches(', 'const conferences'], precedes: ['const sections'],
  },
  'src/app/aflw/venues/page.tsx': {
    dispatcher: 'AflwVenuesDesign', follows: ['listAflwVenues(', 'describeFilters('], precedes: ['className="page-header"'],
  },
  'src/app/about/page.tsx': { dispatcher: 'AboutDesign', follows: [], precedes: ['className="page-header"'] },
  'src/app/privacy/page.tsx': { dispatcher: 'PrivacyDesign', follows: [], precedes: ['className="page-header"'] },
};
// The boundary files are pinned (P6-I-1, CSS-only boundary): SHA-256 of the LF-normalised bytes.
// RECORDED SUPERSESSION: AFLDB-ISSUE-399/401 (shared-fixes 19 Dec 2026) supersedes ISSUE-388 P6-I-1 for both files.
// `not-found.tsx` (ISSUE-401): adds the `NotFoundAflwLink` client island, which renders nothing on the server or in the first
// client render and an "AFLW home" link under /aflw after hydration; its server markup is unchanged.
// `error.tsx` (ISSUE-399):
// "Try again" now calls `retry()` (re-fetch) and moves focus to the heading after a failed retry (ISSUE-399). The pin below
// is the post-change file; the markup, class names and the no-design-import rule of P6-I-1 are unchanged and still asserted.
const P6_BOUNDARY_SHA256: Readonly<Record<string, string>> = {
  'src/app/not-found.tsx': '6f1b0b63c975a54ba8cbecdc0444cdea48cd97ee80847e7e89f9831a8bdee0aa',
  'src/app/error.tsx': '44d9de9967e8aac80bf186e924ef3225af502d9b3e5c55ef588ff3a039c4fb3b',
};
// SHA-256 of `src/app/advanced-search/page.tsx` at 0c75e90b (LF bytes): the redirect-only page is never edited by P5.
const ADVANCED_SEARCH_SHA256 = 'f0842cd9f24225a4b7db789410dc72825559875f736841d3f0b083e251af0ec8';
// P5 pages whose Classic source already reads a request value: each token's count is pinned from 0c75e90b, never absence.
// `/search` reads the NL session cookie and the run-tag header for telemetry only (`search/page.tsx`, P5-I-6).
const PINNED_REQUEST_READS: Readonly<Record<string, { cookies: number; headers: number }>> = {
  'src/app/search/page.tsx': { cookies: 1, headers: 1 },
};
// Per P5 page: its dispatcher, the tokens the branch must FOLLOW (the page's last data call and gate) and PRECEDE
// (the Classic render's first statement). Asserted by position (plan 15.4, launch review 3.3).
const P5_ORDER: Readonly<Record<string, { dispatcher: string; follows: string[]; precedes: string[] }>> = {
  'src/app/search/page.tsx': {
    dispatcher: 'SearchDesign', follows: ['runNlSearchWithRateLimit(', 'aflwOnlySearch('], precedes: [],
  },
  'src/app/search/qualifying-matches/page.tsx': {
    dispatcher: 'QualifyingMatchesDesign', follows: ['answerTeamAggregateDrilldown('], precedes: ['rows.length === 0'],
  },
  'src/app/match-search/page.tsx': { dispatcher: 'MatchSearchDesign', follows: ['describeMatchQuery('], precedes: [] },
  'src/app/players/page.tsx': {
    dispatcher: 'PlayersIndexDesign', follows: ['describeFilters('], precedes: ['const sortHref'],
  },
  'src/app/players/compare/page.tsx': { dispatcher: 'PlayersCompareDesign', follows: [], precedes: [] },
  'src/app/matches/[id]/page.tsx': {
    dispatcher: 'MatchDesign', follows: ['getMatchPlayers('], precedes: ['const sections'],
  },
  'src/app/venues/[slug]/matches/page.tsx': { dispatcher: 'VenueMatchesDesign', follows: ['getVenueMatches('], precedes: [] },
  'src/app/grid-solver/page.tsx': {
    dispatcher: 'GridSolverDesign', follows: ['requireAudience(', 'solveCellRows('], precedes: ['const sections'],
  },
};
// Pages with no notFound/redirect guard to follow (the branch follows the last data statement).
const NO_GUARD_PAGES: readonly string[] = [
  'src/app/page.tsx',
  'src/app/draft/page.tsx',
  'src/app/clubs/page.tsx',
  'src/app/venues/page.tsx',
  'src/app/coaches/page.tsx',
  'src/app/clubs/compare/page.tsx',
  'src/app/coaches/compare/page.tsx',
  // P4
  'src/app/records/page.tsx',
  'src/app/records/after-the-siren/page.tsx',
  'src/app/records/coaches/page.tsx',
  'src/app/records/family/page.tsx',
  'src/app/records/father-son/page.tsx',
  'src/app/records/first-kick-goal/page.tsx',
  'src/app/awards/page.tsx',
  'src/app/brownlow/page.tsx',
  'src/app/hall-of-fame/page.tsx',
  // P5: no `notFound`/redirect before the branch (the Grid Solver's gate is `requireAudience`, matched separately)
  'src/app/search/page.tsx',
  'src/app/players/compare/page.tsx',
  // P6: no `notFound`/redirect before the branch (list pages with no pagination, the ISR front page, the two static pages)
  'src/app/aflw/page.tsx',
  'src/app/aflw/clubs/page.tsx',
  'src/app/aflw/seasons/page.tsx',
  'src/app/aflw/venues/page.tsx',
  'src/app/about/page.tsx',
  'src/app/privacy/page.tsx',
];
// Routes that are static or ISR, or have no query state, and so must never gain a search parameter read.
const NO_SEARCH_PARAMS_PAGES: readonly string[] = [
  'src/app/page.tsx',
  'src/app/players/[slug]/page.tsx',
  'src/app/seasons/[year]/page.tsx',
  'src/app/clubs/page.tsx',
  'src/app/clubs/[slug]/page.tsx',
  'src/app/venues/[slug]/page.tsx',
  'src/app/coaches/page.tsx',
  // P4
  'src/app/records/page.tsx',
  'src/app/records/after-the-siren/page.tsx',
  'src/app/records/coaches/page.tsx',
  'src/app/records/family/page.tsx',
  'src/app/records/father-son/page.tsx',
  'src/app/awards/page.tsx',
  'src/app/awards/[slug]/[season]/page.tsx',
  'src/app/brownlow/[year]/page.tsx',
  'src/app/honour-teams/[slug]/page.tsx',
  // P5: the match page is ISR and has no query state
  'src/app/matches/[id]/page.tsx',
  // AFLDB-ISSUE-411: the fixture page navigates rounds by anchor; its one query parameter (`club`) reaches the shared
  // module as a plain value from the dynamic `by-club` route only (the ISR `page.tsx` reads none, pinned below)
  'src/app/seasons/[year]/fixtures/season-fixtures.tsx',
  // P6: the ISR front page, the AFLW match page (params only) and the two static pages
  'src/app/aflw/page.tsx',
  'src/app/aflw/matches/[key]/page.tsx',
  'src/app/about/page.tsx',
  'src/app/privacy/page.tsx',
];

/** The only design module that may call `useSearchParams` (AFLDB-ISSUE-398). */
const HEADER_SCOPE_FILE = 'src/components/site-design/header-search-scope.tsx';

const p2Strip = (text: string): string => text
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

function p2WalkSources(dir: string): string[] {
  const out: string[] = [];
  for (const entry of sfs.readdirSync(spath.join(SD_ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...p2WalkSources(rel));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

/**
 * Every `if (design !== 'classic') return (` branch of a page with the offset of its closing `);` (a line holding only
 * the branch's own indentation and `);`). One range per page, except `/players/compare`, which has three (P5-I-4 b).
 */
function branchRanges(src: string): { start: number; end: number }[] {
  return [...src.matchAll(/if \(design !== 'classic'\) return/g)].map((m) => {
    const start = m.index ?? -1;
    const indent = ' '.repeat(start - (src.lastIndexOf('\n', start) + 1));
    return { start, end: src.indexOf(`\n${indent});`, start) };
  });
}

describe('page branch invariants (P2 plan 12.1 (a), P3 review 3.2, P4 review 3.5, P5 plan 15.4)', () => {
  it('covers the five P2, the ten P3, the fourteen P4, the eight P5, the twelve P6 pages and the ISSUE-411 fixture page', () => {
    expect(BRANCH_PAGES).toHaveLength(50);
    expect(FIXTURE_PAGES).toHaveLength(1);
    expect(P4_PAGES).toHaveLength(14);
    expect(P5_PAGES).toHaveLength(8);
    expect(P6_PAGES).toHaveLength(12);
    expect(new Set(BRANCH_PAGES).size).toBe(50);
    for (const rel of [...NO_GUARD_PAGES, ...NO_SEARCH_PARAMS_PAGES]) expect(BRANCH_PAGES).toContain(rel);
    expect(Object.keys(P5_ORDER).sort()).toEqual([...P5_PAGES].sort());
    expect(Object.keys(P6_ORDER).sort()).toEqual([...P6_PAGES].sort());
    expect(Object.values(P6_ROUTE_META).map((meta) => meta.page).sort()).toEqual([...P6_PAGES].sort());
  });

  for (const rel of BRANCH_PAGES) {
    describe(rel, () => {
      const src = p2Strip(sdRead(rel));
      const ranges = branchRanges(src);
      const expectedBranches = rel === COMPARE_PAGE ? 3 : 1;
      const branch = ranges[0]?.start ?? -1;
      const branchEnd = ranges.at(-1)?.end ?? -1;

      it('resolves the design exactly once and branches the expected number of times', () => {
        expect(src.match(/await\s+getEffectiveSiteDesign\(\)/g) ?? []).toHaveLength(1);
        expect(src.match(/if \(design !== 'classic'\) return/g) ?? []).toHaveLength(expectedBranches);
        expect(ranges).toHaveLength(expectedBranches);
        for (const range of ranges) expect(range.end).toBeGreaterThan(range.start);
      });

      it('branches after the last notFound/redirect/requireAudience and before the Classic return', () => {
        let lastGuard = -1;
        for (const m of src.matchAll(/\b(?:notFound|permanentRedirect|redirectPastEnd|redirect|requireAudience)\(/g)) lastGuard = m.index ?? -1;
        // The pages in NO_GUARD_PAGES have no guard to follow; every other page has at least one.
        if (!NO_GUARD_PAGES.includes(rel)) expect(lastGuard).toBeGreaterThan(-1);
        // The Classic return is the last two-space `return` followed by `(` or `<` (a compare page returns an element).
        const classicReturn = [...src.matchAll(/^ {2}return [(<]/gm)].at(-1)?.index ?? -1;
        expect(branch).toBeGreaterThan(lastGuard);
        expect(classicReturn).toBeGreaterThan(branchEnd);
      });

      it('uses site-design components only inside the conditional return', () => {
        const names = [...src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'@\/components\/site-design\/[^']*';?/g)]
          .flatMap((m) => m[1].split(',').map((n) => n.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop() ?? ''))
          .filter(Boolean);
        expect(names.length).toBeGreaterThan(0);
        const body = src.replace(/import[^;]*;/g, (imp) => ' '.repeat(imp.length));
        for (const name of names) {
          const at = [...body.matchAll(new RegExp(`\\b${name}\\b`, 'g'))].map((m) => m.index ?? -1);
          expect(at.length, name).toBeGreaterThan(0);
          for (const index of at) {
            // The union of the branch ranges: one on every page but `/players/compare`, which has three.
            expect(ranges.some((range) => index > range.start && index < range.end), `${name} outside the conditional return`).toBe(true);
          }
        }
      });

      it('reads no cookie, header or Draft Mode beyond the pinned Classic reads, and no search parameter where the route has none', () => {
        // A page whose Classic source already reads a request value is pinned to that count (never to absence, P5-I-3).
        const pinned = PINNED_REQUEST_READS[rel] ?? { cookies: 0, headers: 0 };
        expect(src.split('cookies(').length - 1, 'cookies(').toBe(pinned.cookies);
        expect(src.split('headers(').length - 1, 'headers(').toBe(pinned.headers);
        expect(src.includes('draftMode('), 'draftMode(').toBe(false);
        if (NO_SEARCH_PARAMS_PAGES.includes(rel)) expect(src.includes('searchParams')).toBe(false);
      });
    });
  }

  it('AFLDB-ISSUE-411: both fixture route files delegate to the shared module and resolve no design; only by-club reads the query', () => {
    for (const rel of FIXTURE_ROUTE_FILES) {
      const src = p2Strip(sdRead(rel));
      expect(src, rel).toContain(rel.includes('by-club') ? "from '../season-fixtures';" : "from './season-fixtures';");
      expect(src, rel).toContain('<SeasonFixturesView ');
      expect(src, rel).not.toContain('getEffectiveSiteDesign');
      expect(src, rel).not.toContain('@/components/site-design');
      expect(src.includes('cookies(') || src.includes('headers(') || src.includes('draftMode('), rel).toBe(false);
    }
    expect(p2Strip(sdRead(FIXTURE_ROUTE_FILES[0]))).not.toContain('searchParams');
    expect(p2Strip(sdRead(FIXTURE_ROUTE_FILES[0]))).toContain('export const revalidate = 3600;');
    expect(p2Strip(sdRead(FIXTURE_ROUTE_FILES[1]))).toContain("export const dynamic = 'force-dynamic';");
  });

  // ---- P5 (plan 15.4, launch review 3.3): where each branch sits, by token ----
  for (const rel of P5_PAGES) {
    it(`${rel}: imports its dispatcher and the branch follows its last data call and gate, before the Classic render`, () => {
      const src = p2Strip(sdRead(rel));
      const ranges = branchRanges(src);
      const order = P5_ORDER[rel];
      expect(src, 'dispatcher import').toContain(`from '@/components/site-design/pages/${order.dispatcher}';`);
      for (const token of order.follows) {
        expect(src.indexOf(token), `${token} present`).toBeGreaterThan(-1);
        // Every occurrence precedes the (first) branch: the search, the query or the gate has run on every build.
        expect(src.lastIndexOf(token), `${token} before the branch`).toBeLessThan(ranges[0].start);
      }
      for (const token of order.precedes) {
        expect(src.indexOf(token), `${token} present`).toBeGreaterThan(-1);
        expect(src.indexOf(token), `${token} after the branch`).toBeGreaterThan(ranges.at(-1)!.end);
      }
    });
  }

  it('/players/compare (option b): one resolver call, exactly three branches, each before its own Classic return', () => {
    const src = p2Strip(sdRead(COMPARE_PAGE));
    const ranges = branchRanges(src);
    expect(ranges).toHaveLength(3);
    const pickOpen = 'if (!aPlayer || !bPlayer) {';
    const sameOpen = 'if (aPlayer.id === bPlayer.id) {';
    const pick = src.indexOf(pickOpen);
    const same = src.indexOf(sameOpen);
    const resolver = src.search(/await\s+getEffectiveSiteDesign\(\)/);
    // The resolver is awaited once, after the players load and before the pick block.
    expect(resolver).toBeGreaterThan(src.indexOf('getPlayer('));
    expect(resolver).toBeLessThan(pick);
    // The first statement of the pick block and of the same-player block (only whitespace between `{` and the branch).
    expect(src.slice(pick + pickOpen.length, ranges[0].start).trim()).toBe('');
    expect(src.slice(same + sameOpen.length, ranges[1].start).trim()).toBe('');
    expect(ranges[0].end).toBeLessThan(same);
    // The third follows the comparison data and precedes the final Classic return.
    expect(src.lastIndexOf('getHeadToHeadMatches(')).toBeLessThan(ranges[2].start);
    expect(src.indexOf('const totalShared')).toBeLessThan(ranges[2].start);
    const finalReturn = [...src.matchAll(/^ {2}return [(<]/gm)].at(-1)?.index ?? -1;
    expect(finalReturn).toBeGreaterThan(ranges[2].end);
    // Each branch names its own state and carries only that state's inputs.
    const text = ranges.map((range) => src.slice(range.start, range.end));
    expect(text[0]).toContain('state="pick"');
    expect(text[1]).toContain('state="same"');
    expect(text[2]).toContain('state="comparison"');
    expect(text[0]).not.toContain('honoursA');
    expect(text[1]).not.toContain('honoursA');
    // Classic's two early messages stay in the page (parity asserts them, plan 15.4).
    expect(src).toContain('Pick a player on each side to compare them.');
    expect(src).toContain('Pick two different players.');
  });

  it('/search is pinned to one cookies( and one headers( read, and its search runs before the branch (E4, plan 15.4)', () => {
    const src = p2Strip(sdRead('src/app/search/page.tsx'));
    expect(src.split('cookies(').length - 1).toBe(1);
    expect(src.split('headers(').length - 1).toBe(1);
    // The one NL search (and its one log write) is a single call site, and it precedes the branch.
    expect(src.split('runNlSearchWithRateLimit(').length - 1).toBe(1);
    expect(src.split('globalSearch(').length - 1).toBe(1);
    expect(src.split('aflwOnlySearch(').length - 1).toBe(1);
    expect(src.indexOf('globalSearch(')).toBeLessThan(branchRanges(src)[0].start);
  });

  it('/advanced-search is redirect-only: no branch, no resolver, no design import, no JSX, byte-identical to 0c75e90b (P5-I-2)', () => {
    const rel = 'src/app/advanced-search/page.tsx';
    const raw = sdRead(rel);
    const src = p2Strip(raw);
    expect(REDIRECT_ONLY_ROUTES.map((route) => `src/app${route}/page.tsx`)).toEqual([rel]);
    expect(BRANCH_PAGES).not.toContain(rel);
    expect(src).not.toContain('getEffectiveSiteDesign');
    expect(src).not.toContain('@/components/site-design');
    expect(src).not.toContain('@/lib/site-design');
    expect(src).not.toMatch(/<\/[A-Za-z][\w.]*>|<[A-Za-z][\w.]*(?:\s[^<>]*)?\/>|return\s*\(?\s*<[A-Za-z>]/);
    expect(src).toContain('permanentRedirect(');
    // LF-normalised so a Windows autocrlf checkout hashes like the Linux one. Pinned from the file at 0c75e90b.
    expect(createHash('sha256').update(raw.replace(/\r\n/g, '\n')).digest('hex')).toBe(ADVANCED_SEARCH_SHA256);
  });

  it('every redirect-only route is listed in the manifest for every non-Classic design', () => {
    for (const route of REDIRECT_ONLY_ROUTES) {
      expect([...SITE_DESIGN_COVERAGE[route]].sort(), route).toEqual(['club-archive', 'footy-record', 'stats-desk']);
    }
  });

  it('/clubs/compare branches before the busy return, so the design handles both states (review 3.5)', () => {
    const src = p2Strip(sdRead('src/app/clubs/compare/page.tsx'));
    const branch = src.search(/if \(design !== 'classic'\) return/);
    const busy = src.search(/state\.kind === 'busy'/);
    expect(branch).toBeGreaterThan(-1);
    expect(busy).toBeGreaterThan(branch);
  });

  it('refuses request-scoped reads in every design presentation module and the lineage helper', () => {
    const files = [
      ...p2WalkSources('src/components/site-design'),
      ...(sfs.existsSync(spath.join(SD_ROOT, 'src/lib/club-lineage.ts')) ? ['src/lib/club-lineage.ts'] : []),
    ];
    expect(files.length).toBeGreaterThan(20);
    // The ten P3, the fourteen P4 and the eight P5 dispatchers and the presentations of every design for them are scanned like the P2 ones.
    const dispatched = [
      'SeasonsIndex', 'SeasonYear', 'ClubsIndex', 'ClubHub', 'ClubCompare', 'VenuesIndex', 'Venue', 'CoachesIndex', 'Coach', 'CoachCompare',
      'RecordsIndex', 'RecordCategory', 'AfterSiren', 'CoachRecords', 'FamilyRecords', 'FatherSon', 'FirstKickGoal',
      'AwardsIndex', 'Award', 'AwardSeason', 'BrownlowIndex', 'BrownlowYear', 'HallOfFame', 'HonourTeam',
      ...P5_DESIGN_ROUTES,
      ...P6_DESIGN_ROUTES,
      // AFLDB-ISSUE-411
      'SeasonFixtures',
    ];
    expect(dispatched).toHaveLength(45);
    expect(files).toContain('src/components/site-design/pages/types-p5.ts');
    expect(files).toContain('src/components/site-design/pages/types-p6.ts');
    for (const route of dispatched) {
      expect(files, route).toContain(`src/components/site-design/pages/${route}Design.tsx`);
      for (const design of ['footy-record', 'stats-desk', 'club-archive']) {
        expect(files, `${design} ${route}`).toContain(`src/components/site-design/${design}/pages/${route}.tsx`);
      }
    }
    // One exemption (AFLDB-ISSUE-398, R23-388-01): the header search reads the query string on `/search` only; its own tests bound it.
    expect(files).toContain(HEADER_SCOPE_FILE);
    for (const rel of files) {
      const src = p2Strip(sdRead(rel));
      for (const token of ['cookies(', 'headers(', 'draftMode(', 'useSearchParams(', 'searchParams']) {
        if (rel === HEADER_SCOPE_FILE && token === 'useSearchParams(') continue;
        expect(src.includes(token), `${rel} contains ${token}`).toBe(false);
      }
    }
  });

  // ---- P5 (launch review 3.3, plan 15.4): a design cannot search, query or read the request by construction ----
  /** Every P5 design module: types-p5, the eight dispatchers, the 24 presentations and any helper named `*p5*` (S2 adds some). */
  function p5DesignModules(): string[] {
    const explicit = [
      'src/components/site-design/pages/types-p5.ts',
      ...P5_DESIGN_ROUTES.map((name) => `src/components/site-design/pages/${name}Design.tsx`),
      ...P5_DESIGN_ROUTES.flatMap((name) => P5_DESIGNS.map((design) => `src/components/site-design/${design}/pages/${name}.tsx`)),
    ];
    const helpers = p2WalkSources('src/components/site-design')
      .filter((rel) => /(?:^|-)p5(?:-|\.)/.test(rel.split('/').at(-1) ?? ''));
    return [...new Set([...explicit, ...helpers])];
  }

  /** The module specifier of every import, re-export and dynamic import or require, with whether it is `import type`. */
  function moduleSpecifiers(src: string): { spec: string; typeOnly: boolean }[] {
    const out: { spec: string; typeOnly: boolean }[] = [];
    for (const m of src.matchAll(/\b(?:import|export)\s+(type\s+)?(?:[^'";]*?\bfrom\s*)?['"]([^'"]+)['"]/g)) {
      out.push({ spec: m[2], typeOnly: m[1] !== undefined });
    }
    for (const m of src.matchAll(/\b(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) out.push({ spec: m[1], typeOnly: false });
    return out;
  }

  it('no P5 design module imports the data layer, the NL rate limiter, next/headers or the session (a type-only import of a row type is allowed)', () => {
    const modules = p5DesignModules();
    expect(modules).toHaveLength(1 + 8 + 24 + modules.filter((rel) => /p5-/.test(rel)).length);
    for (const rel of modules) {
      expect(sfs.existsSync(spath.join(SD_ROOT, rel)), rel).toBe(true);
      for (const { spec, typeOnly } of moduleSpecifiers(p2Strip(sdRead(rel)))) {
        // `@/db/` may be named only for its row and result TYPES (the prop contract); never as a value.
        if (spec.startsWith('@/db/')) expect(typeOnly, `${rel} imports ${spec} as a value`).toBe(true);
        for (const banned of ['@/app/search/rate-limit', 'next/headers', '@/lib/auth/']) {
          expect(spec.startsWith(banned), `${rel} imports ${spec}`).toBe(false);
        }
      }
    }
  });

  it('every P5 presentation keeps its root: the ds-page, its page id, and a Club Archive shell trail only where Classic has no Breadcrumbs', () => {
    for (const name of P5_DESIGN_ROUTES) {
      const { id, page } = P5_ROUTE_META[name];
      const classicHasTrail = p2Strip(sdRead(page)).includes('<Breadcrumbs');
      for (const design of P5_DESIGNS) {
        const src = p2Strip(sdRead(`src/components/site-design/${design}/pages/${name}.tsx`));
        expect(src, `${design} ${name}`).toMatch(/className="ds-page(?: [^"]*)?"/);
        expect(src, `${design} ${name}`).toContain(`data-ds-page="${id}"`);
        // R7-388-11: at most one visible trail. A Club Archive root without a trail of its own keeps the shell's.
        expect(src.includes('data-ds-shell-trail'), `${design} ${name} shell trail`).toBe(design === 'club-archive' && !classicHasTrail);
      }
    }
  });

  // ---- P6 (plan section 4, launch review R22-388-01..13): twelve routes, two byte-identical boundary files ----
  for (const rel of P6_PAGES) {
    it(`${rel}: imports its dispatcher and the branch follows its last data call and guard, before the Classic render`, () => {
      const src = p2Strip(sdRead(rel));
      const ranges = branchRanges(src);
      const order = P6_ORDER[rel];
      expect(src, 'dispatcher import').toContain(`from '@/components/site-design/pages/${order.dispatcher}';`);
      for (const token of order.follows) {
        expect(src.indexOf(token), `${token} present`).toBeGreaterThan(-1);
        expect(src.lastIndexOf(token), `${token} before the branch`).toBeLessThan(ranges[0].start);
      }
      for (const token of order.precedes) {
        expect(src.indexOf(token), `${token} present`).toBeGreaterThan(-1);
        expect(src.indexOf(token), `${token} after the branch`).toBeGreaterThan(ranges.at(-1)!.end);
      }
    });

    it(`${rel}: token counts are pinned (one resolver import and call, one dispatcher import and element, one design prop)`, () => {
      const src = p2Strip(sdRead(rel));
      const { dispatcher } = P6_ORDER[rel];
      expect(src.split('getEffectiveSiteDesign').length - 1, 'getEffectiveSiteDesign').toBe(2);
      expect(src.split(`from '@/lib/site-design';`).length - 1, 'resolver import').toBe(1);
      expect(src.split('design={design}').length - 1, 'design={design}').toBe(1);
      expect(src.split(`<${dispatcher}`).length - 1, `<${dispatcher}`).toBe(1);
      // The import name, the module path and the element.
      expect(src.match(new RegExp(`\\b${dispatcher}\\b`, 'g')) ?? [], dispatcher).toHaveLength(3);
    });
  }

  it('the twelve P6 routes are in the coverage manifest (they list their designs as each lands, not before)', () => {
    for (const rel of P6_PAGES) {
      const route = rel.replace(/^src\/app/, '').replace(/\/page\.tsx$/, '');
      expect(Object.keys(SITE_DESIGN_COVERAGE), route).toContain(route);
    }
  });

  it('the boundary files not-found.tsx and error.tsx (re-pinned by ISSUE-399/401, superseding P6-I-1): SHA-256 pinned, no branch, resolver or design import', () => {
    expect(Object.keys(P6_BOUNDARY_SHA256).sort()).toEqual(['src/app/error.tsx', 'src/app/not-found.tsx']);
    for (const [rel, sha] of Object.entries(P6_BOUNDARY_SHA256)) {
      const raw = sdRead(rel);
      const src = p2Strip(raw);
      expect(src, rel).not.toContain('getEffectiveSiteDesign');
      expect(src, rel).not.toContain('@/components/site-design');
      expect(src, rel).not.toContain('@/lib/site-design');
      expect(src, rel).not.toContain('draftMode(');
      // LF-normalised so a Windows autocrlf checkout hashes like the Linux one. both files pinned from the ISSUE-399/401 versions (recorded supersession, see P6_BOUNDARY_SHA256).
      expect(createHash('sha256').update(raw.replace(/\r\n/g, '\n')).digest('hex'), rel).toBe(sha);
    }
  });

  /** The twelve P6 routes' modules: types-p6, the dispatchers, the presentations and any helper named `*p6*`. */
  function p6Modules(): string[] {
    const explicit = [
      'src/components/site-design/pages/types-p6.ts',
      ...P6_DESIGN_ROUTES.map((name) => `src/components/site-design/pages/${name}Design.tsx`),
      ...P6_DESIGN_ROUTES.flatMap((name) => P5_DESIGNS.map((design) => `src/components/site-design/${design}/pages/${name}.tsx`)),
    ];
    const helpers = p2WalkSources('src/components/site-design')
      .filter((rel) => /(?:^|-)p6(?:-|\.)/.test(rel.split('/').at(-1) ?? ''));
    return [...new Set([...explicit, ...helpers])];
  }

  /** The AFLW subset: the ten `Aflw*` dispatchers and presentations plus any helper whose name carries `aflw` or `p6`. */
  function p6AflwModules(): string[] {
    const aflw = P6_DESIGN_ROUTES.filter((name) => name.startsWith('Aflw'));
    const explicit = [
      ...aflw.map((name) => `src/components/site-design/pages/${name}Design.tsx`),
      ...aflw.flatMap((name) => P5_DESIGNS.map((design) => `src/components/site-design/${design}/pages/${name}.tsx`)),
    ];
    const helpers = p2WalkSources('src/components/site-design')
      .filter((rel) => /(?:^|-)(?:p6|aflw)(?:-|\.)/i.test(rel.split('/').at(-1) ?? ''))
      .filter((rel) => !rel.endsWith('/types-p6.ts'));
    return [...new Set([...explicit, ...helpers])];
  }

  it('every P6 module exists: types-p6, 12 dispatchers and 36 presentations (plus any `p6` helper)', () => {
    const modules = p6Modules();
    expect(modules).toHaveLength(1 + 12 + 36 + modules.filter((rel) => /(?:^|-)p6-/.test(rel.split('/').at(-1) ?? '')).length);
    for (const rel of modules) expect(sfs.existsSync(spath.join(SD_ROOT, rel)), rel).toBe(true);
    expect([...P6_PAGE_IDS].sort()).toEqual(P6_DESIGN_ROUTES.map((name) => P6_ROUTE_META[name].id).sort());
  });

  it('no P6 AFLW module imports an AFL identity, path, colour or Brownlow helper, or anything from @/db/ (P6-I-4, R22-388-02)', () => {
    const modules = p6AflwModules();
    expect(modules.length).toBeGreaterThanOrEqual(10 + 30);
    const bannedNames = /\b(?:ClubIdentity|formatClubIdentity|RoundLabel|formatBrownlow|playerPath|clubPath|seasonPath|matchPath|venuePath|coachPath)\b/;
    const bannedColour = /club.?colou?r|colou?r.?map/i;
    for (const rel of modules) {
      expect(sfs.existsSync(spath.join(SD_ROOT, rel)), rel).toBe(true);
      const src = p2Strip(sdRead(rel));
      for (const { spec } of moduleSpecifiers(src)) {
        expect(spec.startsWith('@/db/'), `${rel} imports ${spec}`).toBe(false);
        expect(spec, `${rel} imports ${spec}`).not.toMatch(/^@\/lib\/club-lineage|primitives\/(?:ClubIdentity|RoundLabel)\b|brownlow/i);
        expect(spec, `${rel} imports ${spec}`).not.toMatch(bannedColour);
      }
      expect(src, `${rel} names an AFL identity or path helper`).not.toMatch(bannedNames);
      expect(src, `${rel} names a Brownlow helper`).not.toMatch(/brownlow/i);
      expect(src, `${rel} names an AFL club colour map`).not.toMatch(bannedColour);
    }
  });

  it('the P6 prop contract names the AFLW query module for TYPES only and no AFL query module', () => {
    const src = p2Strip(sdRead('src/components/site-design/pages/types-p6.ts'));
    const db = moduleSpecifiers(src).filter(({ spec }) => spec.startsWith('@/db/'));
    expect(db.length).toBeGreaterThan(0);
    for (const { spec, typeOnly } of db) {
      expect(spec).toBe('@/db/queries/aflw');
      expect(typeOnly, `${spec} imported as a value`).toBe(true);
    }
  });

  it('every P6 presentation keeps its root: the ds-page, its page id (never `.empty`), and a Club Archive shell trail only where Classic has no Breadcrumbs (R7-388-11, R22-388-13)', () => {
    for (const name of P6_DESIGN_ROUTES) {
      const { id, page } = P6_ROUTE_META[name];
      const classicHasTrail = p2Strip(sdRead(page)).includes('<Breadcrumbs');
      for (const design of P5_DESIGNS) {
        const src = p2Strip(sdRead(`src/components/site-design/${design}/pages/${name}.tsx`));
        expect(src, `${design} ${name}`).toMatch(/className="ds-page(?: [^"]*)?"/);
        expect(src, `${design} ${name}`).toContain(`data-ds-page="${id}"`);
        // R7-388-11: at most one visible trail. A Club Archive root without a trail of its own keeps the shell's.
        // `/privacy` follows the rule although the shell renders no trail there (declared exception, P6-I-6).
        expect(src.includes('data-ds-shell-trail'), `${design} ${name} shell trail`).toBe(design === 'club-archive' && !classicHasTrail);
        // A design stub carries Classic's `Breadcrumbs` exactly where Classic does, so the JSON-LD is identical.
        expect(src.includes('<Breadcrumbs'), `${design} ${name} Breadcrumbs`).toBe(classicHasTrail);
      }
    }
  });

  it('no design page root is itself `.empty` (R22-388-01): the boundary `div.empty` is the direct child of main#main', () => {
    let roots = 0;
    for (const rel of p2WalkSources('src/components/site-design')) {
      for (const tag of p2Strip(sdRead(rel)).matchAll(/<[A-Za-z][\w.]*\s[^>]*\bdata-ds-page=[^>]*>/g)) {
        roots += 1;
        const classes = /className="([^"]*)"/.exec(tag[0])?.[1].split(/\s+/) ?? [];
        expect(classes, `${rel}: ${tag[0]}`).not.toContain('empty');
      }
    }
    expect(roots).toBeGreaterThanOrEqual(36);
  });

  it('the `ds-p6-` class prefix appears in no pre-P6 module (R22-388-12)', () => {
    const p6 = new Set(p6Modules());
    const pre = p2WalkSources('src/components/site-design').filter((rel) => !p6.has(rel));
    expect(pre.length).toBeGreaterThan(100);
    for (const rel of pre) expect(sdRead(rel), rel).not.toContain('ds-p6-');
  });
});
// ---- END page branch invariants ----

// ---- P6 boundary files render (P6-I-3 (a)): no DOM environment, so renderToStaticMarkup on the real components ----
import { createElement } from 'react';
import { renderToStaticMarkup as sdRenderToStaticMarkup } from 'react-dom/server';

import SdErrorBoundary from '@/app/error';
import SdGlobalError from '@/app/global-error';
import SdNotFound from '@/app/not-found';
import * as SdReact from 'react';
import { ThemeToggle as SdThemeToggle } from '@/components/ThemeToggle';
import { applyStoredTheme as sdApplyStoredTheme, readStoredTheme as sdReadStoredTheme, THEME_STORAGE_KEY as SD_THEME_KEY } from '@/lib/theme';

describe('P6 boundary files render (P6-I-3 (a), R22-388-06)', () => {
  const SECRET_MESSAGE = 'relation "aflw.secret_table" does not exist at 10.0.0.7';
  const withDigest = Object.assign(new Error(SECRET_MESSAGE), { digest: 'dg-4821' });
  const noDigest = new Error(SECRET_MESSAGE);
  // ISSUE-399: Next 16.3 supplies both; the boundary must use `retry` (re-fetch), never `reset` (re-render only).
  const render = (error: Error & { digest?: string }) => sdRenderToStaticMarkup(
    createElement(SdErrorBoundary, { error, retry: () => undefined, reset: () => undefined }),
  );

  it('error.tsx renders its h1, both actions and the boundary wrapper', () => {
    const html = render(withDigest);
    expect(html).toContain('<div class="empty">');
    expect(html).toContain('<h1>Something went wrong</h1>');
    expect(html).toContain('This page could not be loaded. The problem has been logged.');
    expect(html).toContain('<p class="empty-actions">');
    expect(html).toContain('<button class="btn" type="button">Try again</button>');
    expect(html).toMatch(/<a [^>]*class="btn btn-secondary"[^>]*>Search AFLDB<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Search AFLDB<\/a>/);
  });

  it('error.tsx prints the digest line when error.digest is set, and not otherwise', () => {
    expect(render(withDigest)).toContain('<p class="empty-reference mono">Reference: dg-4821</p>');
    const absent = render(noDigest);
    expect(absent).not.toContain('empty-reference');
    expect(absent).not.toContain('Reference:');
    expect(absent).toContain('<h1>Something went wrong</h1>');
  });

  it('error.tsx never puts error.message (or the stack) in the markup', () => {
    for (const error of [withDigest, noDigest]) {
      const html = render(error);
      expect(html).not.toContain(SECRET_MESSAGE);
      expect(html).not.toContain('secret_table');
      expect(html).not.toContain('10.0.0.7');
    }
  });

  it('not-found.tsx renders its h1, its text and the .empty-actions link', () => {
    const html = sdRenderToStaticMarkup(createElement(SdNotFound));
    expect(html).toContain('<div class="empty">');
    expect(html).toContain('<h1>Page not found</h1>');
    expect(html).toContain('That player, club, season or match isn’t in AFLDB');
    expect(html).toContain('<p class="empty-actions">');
    expect(html).toMatch(/<a [^>]*class="btn"[^>]*>Search AFLDB<\/a>/);
    expect(html).not.toContain('btn-secondary');
    // ISSUE-401: the AFLW island renders nothing on the server, so the server markup is unchanged (no hydration mismatch).
    expect(html).not.toContain('AFLW home');
  });
});

// ---- ISSUE-399 / ISSUE-401 (shared-fixes 19 Dec 2026): retry, focus, beacon, global-error, theme re-application ----
// No DOM environment: the components are called once with a stub hook dispatcher that records effects and refs, then the
// recorded effects run against stubbed globals. React 19's `H` slot is the only seam; this is test-local by design.
type SdNode = { type?: unknown; props?: { children?: unknown; onClick?: () => void; ref?: unknown; className?: string } } | null | undefined;
type SdHooked = { tree: SdNode; effects: Array<() => void | (() => void)>; refs: Array<{ current: unknown }> };
function sdRenderHooked(component: (props: never) => unknown, props: Record<string, unknown>): SdHooked {
  const react = ((SdReact as unknown as { default?: unknown }).default ?? SdReact) as Record<string, { H: unknown }>;
  const internals = react.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const previous = internals.H;
  const effects: SdHooked['effects'] = [];
  const refs: SdHooked['refs'] = [];
  internals.H = {
    useRef: (initial: unknown) => { const ref = { current: initial }; refs.push(ref); return ref; },
    useEffect: (fn: () => void) => { effects.push(fn); },
    useLayoutEffect: (fn: () => void) => { effects.push(fn); },
  };
  try {
    return { tree: (component as (p: unknown) => SdNode)(props), effects, refs };
  } finally {
    internals.H = previous;
  }
}
function sdFind(node: unknown, match: (el: NonNullable<SdNode>) => boolean): NonNullable<SdNode>[] {
  if (Array.isArray(node)) return node.flatMap((child) => sdFind(child, match));
  if (!node || typeof node !== 'object') return [];
  const el = node as NonNullable<SdNode>;
  return [...(match(el) ? [el] : []), ...sdFind(el.props?.children, match)];
}
const sdIsType = (type: string) => (el: NonNullable<SdNode>) => el.type === type;

describe('ISSUE-399 retry, focus and beacon contract; ISSUE-401 global-error and theme re-application', () => {
  const SECRET = 'relation "aflw.secret_table" does not exist at 10.0.0.7';
  const withDigest = Object.assign(new Error(SECRET), { digest: 'dg-4821' });
  const noDigest = new Error(SECRET);
  const SUITES = [
    ['error.tsx', SdErrorBoundary as (props: never) => unknown],
    ['global-error.tsx', SdGlobalError as (props: never) => unknown],
  ] as const;
  let sendBeacon: ReturnType<typeof vi.fn>;
  let active: unknown;
  let fakeBody: object;
  let fakeHtml: object;

  beforeEach(() => {
    sendBeacon = vi.fn();
    fakeBody = {};
    fakeHtml = {};
    active = fakeBody;
    vi.stubGlobal('window', { location: { pathname: '/aflw/clubs' }, localStorage: { getItem: () => null } });
    vi.stubGlobal('navigator', { sendBeacon });
    vi.stubGlobal('document', {
      get activeElement() { return active; },
      body: fakeBody,
      documentElement: fakeHtml,
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // The focus mark is module-level state: spend any mark a previous test left behind, then forget the beacons.
    for (const [, Component] of SUITES) {
      sdRenderHooked(Component, { error: noDigest, retry: () => undefined }).effects.forEach((effect) => effect());
    }
    sendBeacon.mockClear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  for (const [name, Component] of SUITES) {
    it(`${name}: "Try again" calls retry (re-fetch), never reset`, () => {
      const retry = vi.fn();
      const reset = vi.fn();
      const { tree } = sdRenderHooked(Component, { error: withDigest, retry, reset });
      const buttons = sdFind(tree, sdIsType('button'));
      expect(buttons).toHaveLength(1);
      buttons[0].props?.onClick?.();
      expect(retry).toHaveBeenCalledTimes(1);
      expect(reset).not.toHaveBeenCalled();
    });

    it(`${name}: one PAGE_CRASH beacon per render of an error, digest only for a server error`, () => {
      const props = { retry: vi.fn(), reset: vi.fn() };
      const a = sdRenderHooked(Component, { ...props, error: withDigest });
      a.effects.forEach((effect) => effect());
      expect(sendBeacon).toHaveBeenCalledTimes(1);
      const [url, blob] = sendBeacon.mock.calls[0] as [string, Blob];
      expect(url).toBe('/api/health-event');
      return blob.text().then((text) => {
        const body = JSON.parse(text) as { eventType: string; route: string; detail: string };
        expect(body).toEqual({ eventType: 'PAGE_CRASH', route: '/aflw/clubs', detail: 'digest: dg-4821' });
        expect(text).not.toContain('secret_table');
      });
    });

    it(`${name}: focus moves to the heading after a failed retry only when focus was lost, and never on a first render`, () => {
      const retry = vi.fn();
      const mount = (error: Error) => {
        const hooked = sdRenderHooked(Component, { error, retry, reset: vi.fn() });
        const heading = { tabIndex: 0, focus: vi.fn() };
        hooked.refs[0].current = heading;
        return { hooked, heading };
      };

      // First render, no click: never steals focus.
      const first = mount(withDigest);
      first.hooked.effects.forEach((effect) => effect());
      expect(first.heading.focus).not.toHaveBeenCalled();

      // Click, then the boundary re-renders with focus on <body>: the heading takes focus, as a programmatic-only stop.
      sdFind(first.hooked.tree, sdIsType('button'))[0].props?.onClick?.();
      const failed = mount(new Error('again'));
      failed.hooked.effects.forEach((effect) => effect());
      expect(failed.heading.focus).toHaveBeenCalledTimes(1);
      expect(failed.heading.tabIndex).toBe(-1);

      // The mark is spent: a later unrelated error does not steal focus.
      const later = mount(new Error('later'));
      later.hooked.effects.forEach((effect) => effect());
      expect(later.heading.focus).not.toHaveBeenCalled();

      // Click, but focus survived on a real element (the same button): leave it.
      sdFind(later.hooked.tree, sdIsType('button'))[0].props?.onClick?.();
      active = { id: 'the-button' };
      const kept = mount(new Error('kept'));
      kept.hooked.effects.forEach((effect) => effect());
      expect(kept.heading.focus).not.toHaveBeenCalled();
    });
  }

  it('error.tsx keeps its markup after the retry change: no tabindex, no new class', () => {
    const html = sdRenderToStaticMarkup(createElement(SdErrorBoundary, { error: withDigest, retry: () => undefined }));
    expect(html).toBe(
      '<div class="empty"><h1>Something went wrong</h1>'
      + '<p>This page could not be loaded. The problem has been logged.</p>'
      + '<p class="empty-actions"><button class="btn" type="button">Try again</button> '
      + '<a class="btn btn-secondary" href="/">Search AFLDB</a></p>'
      + '<p class="empty-reference mono">Reference: dg-4821</p></div>',
    );
  });

  it('global-error.tsx renders its own html and body, the h1, both actions and the digest only', () => {
    const render = (error: Error & { digest?: string }) => sdRenderToStaticMarkup(
      createElement(SdGlobalError, { error, retry: () => undefined, reset: () => undefined }),
    );
    const html = render(withDigest);
    expect(html).toContain('<html lang="en-AU">');
    expect(html).toContain('<body>');
    expect(html).toContain('<title>Something went wrong | AFLDB</title>');
    expect(html).toContain('<h1>Something went wrong</h1>');
    expect(html).toContain('>Try again</button>');
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Search AFLDB<\/a>/);
    expect(html).toContain('Reference: dg-4821');
    expect(html).toContain('[data-theme=\'dark\']');
    expect(html).toContain('prefers-color-scheme:dark');
    expect(html).toContain(':focus-visible');
    expect(html).toContain('prefers-reduced-motion:reduce');
    // No error.message, stack or fragment of it, with or without a digest.
    for (const error of [withDigest, noDigest]) {
      const out = render(error);
      expect(out).not.toContain(SECRET);
      expect(out).not.toContain('secret_table');
      expect(out).not.toContain('10.0.0.7');
    }
    const absent = render(noDigest);
    expect(absent).not.toContain('Reference:');
    expect(absent).toContain('<h1>Something went wrong</h1>');
  });

  it('global-error.tsx re-applies the stored theme in its layout effect and imports no site module', () => {
    const stored = { value: 'dark' as string | null };
    vi.stubGlobal('window', { location: { pathname: '/' }, localStorage: { getItem: () => stored.value } });
    const root: { dataset: Record<string, string> } = { dataset: {} };
    vi.stubGlobal('document', { activeElement: fakeBody, body: fakeBody, documentElement: root });
    const { effects } = sdRenderHooked(SdGlobalError as (props: never) => unknown, { error: withDigest, retry: vi.fn() });
    effects.forEach((effect) => effect());
    expect(root.dataset.theme).toBe('dark');
    const src = sdRead('src/app/global-error.tsx');
    expect(p2Strip(src)).not.toMatch(/from '@\/(components|lib\/site|db|app)/);
    expect(p2Strip(src)).not.toContain('next/link');
  });

  describe('theme re-application (ISSUE-401): ThemeToggle layout effect and lib/theme helpers', () => {
    const withStorage = (getItem: (key: string) => string | null) => {
      const root: { dataset: Record<string, string> } = { dataset: {} };
      vi.stubGlobal('window', { localStorage: { getItem } });
      vi.stubGlobal('document', { documentElement: root });
      return root;
    };

    it('ThemeToggle registers one layout effect that re-applies a stored dark theme', () => {
      const keys: string[] = [];
      const root = withStorage((key) => { keys.push(key); return 'dark'; });
      const { effects } = sdRenderHooked(SdThemeToggle as (props: never) => unknown, {});
      expect(effects).toHaveLength(1);
      expect(root.dataset.theme).toBeUndefined();
      effects[0]();
      expect(root.dataset.theme).toBe('dark');
      expect(keys).toEqual([SD_THEME_KEY]);
    });

    it('a stored light theme replaces a stale dark attribute; nothing stored leaves the attribute absent', () => {
      const light = withStorage(() => 'light');
      light.dataset.theme = 'dark';
      sdApplyStoredTheme();
      expect(light.dataset.theme).toBe('light');

      const none = withStorage(() => null);
      sdApplyStoredTheme();
      expect(Object.prototype.hasOwnProperty.call(none.dataset, 'theme')).toBe(false);

      const junk = withStorage(() => 'sepia');
      sdApplyStoredTheme();
      expect(junk.dataset.theme).toBeUndefined();
      expect(sdReadStoredTheme()).toBeNull();
    });

    it('a throwing localStorage (SecurityError) never throws and changes nothing', () => {
      const root = withStorage(() => { throw new DOMException('denied', 'SecurityError'); });
      expect(sdReadStoredTheme()).toBeNull();
      expect(() => sdApplyStoredTheme()).not.toThrow();
      const { effects } = sdRenderHooked(SdThemeToggle as (props: never) => unknown, {});
      expect(() => effects[0]()).not.toThrow();
      expect(root.dataset.theme).toBeUndefined();
      // `window.localStorage` itself can throw on access in some browsers.
      vi.stubGlobal('window', { get localStorage(): never { throw new DOMException('denied', 'SecurityError'); } });
      expect(() => sdApplyStoredTheme()).not.toThrow();
    });

    it('ThemeToggle markup is unchanged: both faces, no extra node', () => {
      const html = sdRenderToStaticMarkup(createElement(SdThemeToggle));
      expect(html.startsWith('<button type="button" class="theme-toggle"><span class="when-light">')).toBe(true);
      expect(html).toContain('Switch to dark mode');
      expect(html).toContain('Switch to light mode');
      expect(html.match(/<span class="when-/g)).toHaveLength(2);
    });
  });
});

// ---- Club Archive section trail (ISSUE-388 P4, R7-388-11) ----
describe('Club Archive section trail', () => {
  it('files /brownlow under Awards and leaves nav-claimed and unclaimed paths as before', async () => {
    const { sectionTrail } = await import('@/components/site-design/club-archive/nav');
    const { toolNavFor } = await import('@/lib/site-nav-model');
    const labels = (p: string) => sectionTrail(p, toolNavFor('public')).map((t) => `${t.href}${t.current ? '*' : ''}`);
    expect(labels('/brownlow')).toEqual(['/', '/awards']);
    expect(labels('/brownlow/2003')).toEqual(['/', '/awards']);
    expect(labels('/awards')).toEqual(['/', '/awards*']);
    expect(labels('/records/coaches')).toEqual(['/', '/records']);
    expect(labels('/brownlowx')).toEqual([]);
    expect(labels('/hall-of-fame')).toEqual([]);
    expect(labels('/')).toEqual([]);
  });

  it('P5 (F-S4a-02): files /match-search under Search and gives every P5 shell-trail root exactly one section', async () => {
    const { sectionTrail } = await import('@/components/site-design/club-archive/nav');
    const { toolNavFor } = await import('@/lib/site-nav-model');
    const labels = (p: string) => sectionTrail(p, toolNavFor('public')).map((t) => `${t.href}${t.current ? '*' : ''}`);
    expect(labels('/match-search')).toEqual(['/', '/search']);
    expect(labels('/match-searchx')).toEqual([]);
    expect(labels('/search')).toEqual(['/', '/search*']);
    expect(labels('/search/qualifying-matches')).toEqual(['/', '/search']);
    expect(labels('/players')).toEqual(['/', '/players*']);
    expect(labels('/players/compare')).toEqual(['/', '/players/compare*']);
    expect(labels('/grid-solver')).toEqual(['/', '/grid-solver*']);
  });

  it('AFLDB-ISSUE-420 (B3-001): never names the Grid Solver when its audience is not public', async () => {
    const { sectionTrail } = await import('@/components/site-design/club-archive/nav');
    const { toolNavFor } = await import('@/lib/site-nav-model');
    const omit = (p: string) => sectionTrail(p, toolNavFor('omit'));
    // A not-found page under /grid-solver/ (or a staff user below the role, which calls notFound()).
    expect(omit('/grid-solver')).toEqual([]);
    expect(omit('/grid-solver/no-such-page')).toEqual([]);
    expect(JSON.stringify(omit('/grid-solver/x'))).not.toMatch(/grid/i);
    // The other tools and the primary sections are unchanged under 'omit'.
    expect(omit('/search').map((t) => t.href)).toEqual(['/', '/search']);
    expect(omit('/players/compare').map((t) => t.href)).toEqual(['/', '/players/compare']);
    expect(omit('/players').map((t) => t.href)).toEqual(['/', '/players']);
    // The shell gives the header and the trail the same filtered list, and the trail no longer reads TOOL_NAV.
    const shell = cfs.readFileSync('src/components/site-design/club-archive/Shell.tsx', 'utf8');
    expect(shell).toContain('const tools = toolNavFor(input.gridAudience);');
    expect(shell).toContain('<ClubArchiveTrail tools={tools} />');
    expect(cfs.readFileSync('src/components/site-design/club-archive/nav.ts', 'utf8')).not.toMatch(/import \{[^}]*\bTOOL_NAV\b[^}]*\}/);
  });
});

// ---- Design menus close when keyboard focus leaves them (AFLDB-ISSUE-420, B3-002) ----
describe('design menus: focus-away and outside-press dismissal (AFLDB-ISSUE-420, B3-002)', () => {
  it('focusMovedAway: away only when a real target lies outside the toggle and the panel', async () => {
    const { focusMovedAway } = await import('@/components/site-design/menu-dismiss');
    const toggle = { id: 'toggle' } as unknown as Node;
    const link = { id: 'panel-link' } as unknown as Node;
    const behind = { id: 'page-link-behind-the-panel' } as unknown as Node;
    const box = (...members: Node[]) => ({ contains: (node: Node | null) => members.includes(node as Node) });
    const inside = [box(toggle), box(link)];
    expect(focusMovedAway(inside, behind)).toBe(true); // Tab past the panel's last link: the B3-002 step
    expect(focusMovedAway(inside, link)).toBe(false);
    expect(focusMovedAway(inside, toggle)).toBe(false); // Shift+Tab from the first link back to the toggle
    expect(focusMovedAway(inside, null)).toBe(false); // focus left the window: the menu stays as it was
    expect(focusMovedAway([null, undefined], behind)).toBe(true); // nothing mounted claims it
  });

  it('wires the close into all three menus with the toggle and the panel as the inside set', () => {
    const read = (p: string) => cfs.readFileSync(p, 'utf8');
    const sd = read('src/components/site-design/stats-desk/BottomChrome.tsx');
    expect(sd).toContain('useCloseOnFocusAway(open, inside, closeOnFocusAway);');
    expect(sd).toMatch(/const inside = useMemo\(\(\) => \[panelRef, toggleRef\], \[\]\);/);
    expect(sd).toContain('useOutsideToClose(open, inside, close);'); // unchanged
    const ca = read('src/components/site-design/club-archive/Header.tsx');
    expect(ca).toContain('const inside = useMemo(() => [toggleRef, panelRef], []);');
    expect(ca).toContain('useCloseOnFocusAway(open, inside, closeDrawer);');
    expect(ca).toContain('useCloseOnOutsidePress(open, inside, closeDrawer);');
    expect(ca).toMatch(/<div ref=\{panelRef\} id=\{PANEL_ID\}[^>]*data-ds-panel="tools"/);
    const fr = read('src/components/site-design/footy-record/FootyRecordHeader.tsx');
    expect(fr).toContain('const menuInside = useMemo(() => [menuButtonRef, menuPanelRef], []);');
    expect(fr).toContain('useCloseOnFocusAway(menuOpen, menuInside, closeMenu);');
    expect(fr).toContain('useCloseOnOutsidePress(menuOpen, menuInside, closeMenu);');
    expect(fr).toMatch(/ref=\{menuPanelRef\}\s+id=\{menuId\}\s+className="ds-fr-menu"/);
    // Escape still closes each one and returns focus to its toggle (unchanged).
    expect(sd).toContain('useEscapeToClose(open, close);');
    expect(ca).toMatch(/event\.key !== 'Escape'\) return;\s*setOpenAt\(null\);\s*toggleRef\.current\?\.focus\(\);/);
    expect(fr).toMatch(/setMenuOpen\(false\);\s*menuButtonRef\.current\?\.focus\(\);/);
  });

  // CAND-M review RF C-1: the outside close listens on `click`, not `pointerdown`, so a press on a link below an open
  // in-flow menu (Club Archive drawer, Footy Record phone menu) is not lost to the collapse moving the page mid-click.
  it('the hooks listen on focusin and click (never pointerdown) only while open, and remove the listener', () => {
    const src = cfs.readFileSync('src/components/site-design/menu-dismiss.ts', 'utf8');
    expect(src).toMatch(/if \(!open\) return undefined;[\s\S]*?const onFocusIn[\s\S]*?addEventListener\('focusin', onFocusIn\);\s*return \(\) => \{[\s\S]*?document\.removeEventListener\('focusin', onFocusIn\);\s*\};/);
    expect(src).toMatch(/if \(!open\) return undefined;\s*const onClick = \(event: MouseEvent\)[\s\S]*?addEventListener\('click', onClick\);\s*return \(\) => document\.removeEventListener\('click', onClick\);/);
    // No close is ever bound to a press: pointerdown only marks a press in progress (capture), so focus it moves is
    // left to the click; the press ends at that click, at pointercancel, or at any key press.
    expect(src).not.toMatch(/addEventListener\('(mousedown|touchstart)'/);
    expect(src.match(/addEventListener\('pointerdown', ([A-Za-z]+)/g)).toEqual(["addEventListener('pointerdown', onPress"]);
    expect(src).toMatch(/const onPress = \(\) => \{ pressing = true; \};/);
    expect(src).toMatch(/if \(pressing \|\| !focusMovedAway\(/);
    expect(src).toMatch(/const onKey = \(\) => \{ pressing = false; \};/);
  });

  // Measured on a loopback build (Club Archive, 390px, Chromium): Tab out of the in-flow Tools drawer closed it, and its
  // collapse lifted the newly focused control 152-200px above the viewport. The close must reveal that control again.
  it('reveals the element focus moved to once the closed menu is laid out (Club Archive drawer collapse)', async () => {
    const { shouldRevealAfterClose } = await import('@/components/site-design/menu-dismiss');
    const target = { isConnected: true };
    expect(shouldRevealAfterClose(target, target)).toBe(true);
    expect(shouldRevealAfterClose(target, { isConnected: true })).toBe(false); // focus moved on again: leave it
    expect(shouldRevealAfterClose({ isConnected: false }, null)).toBe(false); // unmounted (navigation)
    expect(shouldRevealAfterClose(null, null)).toBe(false);
    const src = cfs.readFileSync('src/components/site-design/menu-dismiss.ts', 'utf8');
    expect(src).toMatch(/revealRef\.current = event\.target instanceof HTMLElement \? event\.target : null;\s*close\(\);/);
    expect(src).toMatch(/useLayoutEffect\(\(\) => \{\s*if \(open\) return;[\s\S]*?shouldRevealAfterClose\(element, document\.activeElement\)[\s\S]*?scrollIntoView\(\{ block: 'nearest', inline: 'nearest' \}\);[\s\S]*?\}, \[open\]\);/);
  });
});

// ---- P4 stylesheet scoping (ISSUE-388 P4, R10-388-01) ----
// Every selector in a design stylesheet's P4 block must be scoped to a page id (`[data-ds-page`) or use a class token
// that the stylesheet does not use before that block, so a P4 rule cannot restyle the shell or a P2/P3 page.
const P4_BANNERS: Record<string, RegExp> = {
  'club-archive': /P4 pages \(AFLDB-ISSUE-388\)/,
  'stats-desk': /P4 page presentations \(AFLDB-ISSUE-388/,
  'footy-record': /P4 page presentations \(AFLDB-ISSUE-388/,
};

/** Split a selector list on the commas outside parentheses (`:is(a, b)` stays one selector). */
function splitTopLevel(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of list) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}

function p4UnscopedSelectors(css: string, banner: RegExp): string[] {
  const at = css.search(banner);
  if (at < 0) return ['<P4 banner not found>'];
  const start = css.lastIndexOf('/*', at);
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '');
  const before = strip(css.slice(0, start));
  const after = strip(css.slice(start));
  const earlier = new Set(Array.from(before.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g), (m) => m[1]));
  const bad: string[] = [];
  let prelude = '';
  for (const ch of after) {
    if (ch === '{') {
      const p = prelude.trim();
      prelude = '';
      if (p.startsWith('@') || /^(from|to|\d+(\.\d+)?%)(\s*,\s*(from|to|\d+(\.\d+)?%))*$/.test(p)) continue;
      for (const sel of splitTopLevel(p)) {
        const tokens = Array.from(sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g), (m) => m[1]);
        if (!sel.includes('[data-ds-page') && !tokens.some((t) => !earlier.has(t))) bad.push(sel);
      }
    } else if (ch === '}' || ch === ';') {
      prelude = '';
    } else {
      prelude += ch;
    }
  }
  return bad;
}

describe('P4 stylesheet scoping', () => {
  for (const [design, banner] of Object.entries(P4_BANNERS)) {
    it(`${design}: every P4 selector is page-scoped or uses a P4-only class`, () => {
      const css = cfs.readFileSync(cpath.join(process.cwd(), 'src', 'styles', 'designs', `${design}.css`), 'utf8');
      expect(p4UnscopedSelectors(css, banner)).toEqual([]);
    });
  }
});

// ---- P5 stylesheet scoping (ISSUE-388 P5, R12-388-01) ----
// The same rule at the P5 banner: a P5 selector must be page-scoped or use a class the stylesheet does not use before
// the P5 block, so a P5 rule cannot restyle the shell or a P2-P4 page (the P4 check alone lets P4 classes through).
const P5_BANNERS: Record<string, RegExp> = {
  'club-archive': /P5 pages \(AFLDB-ISSUE-388\)/,
  'stats-desk': /P5 page presentations \(AFLDB-ISSUE-388/,
  'footy-record': /P5 page presentations \(AFLDB-ISSUE-388/,
};

describe('P5 stylesheet scoping', () => {
  for (const [design, banner] of Object.entries(P5_BANNERS)) {
    it(`${design}: every P5 selector is page-scoped or uses a P5-only class`, () => {
      const css = cfs.readFileSync(cpath.join(process.cwd(), 'src', 'styles', 'designs', `${design}.css`), 'utf8');
      expect(p4UnscopedSelectors(css, banner)).toEqual([]);
    });
  }
});

// ---- P6 stylesheet scoping (ISSUE-388 P6, R22-388-12) ----
// A P6 rule is page-scoped (`[data-ds-page="<p6 id>"]`), uses a `ds-p6-` class, or is the boundary form `.ds-main > .empty`.
// No pre-P6 rule names a P6 page id or the prefix, and no P6 page id sits inside `:has()` (it would restyle the shell).
// The banner is added with the first P6 rule (S2); until then the stylesheets carry no P6 rule at all.
const P6_BANNERS: Record<string, RegExp> = {
  'club-archive': /P6 pages \(AFLDB-ISSUE-388\)/,
  'stats-desk': /P6 page presentations \(AFLDB-ISSUE-388/,
  'footy-record': /P6 page presentations \(AFLDB-ISSUE-388/,
};
const P6_PAGE_IDS: readonly string[] = [
  'aflw-home', 'aflw-clubs', 'aflw-club', 'aflw-match-search', 'aflw-match', 'aflw-players', 'aflw-player', 'aflw-seasons',
  'aflw-season', 'aflw-venues', 'about', 'privacy',
];
const P6_ID_ATTRIBUTE = new RegExp(`\\[\\s*data-ds-page\\s*[~|^$*]?=\\s*["']?(?:${P6_PAGE_IDS.join('|')})["']?\\s*\\]`);

/**
 * The banner of the AFLDB-ISSUE-411 fixture block, which follows the P6 block in each design stylesheet. Its rules are
 * held to their own scoping test below, so the P6 `after` bucket ends where it begins.
 */
const ISSUE411_BANNER = /AFLDB-ISSUE-411 fixture pages/;

/**
 * The rule selectors of a stylesheet before and after the first comment matching `banner`, in document order. `after`
 * stops at the ISSUE-411 banner (`later` holds what follows it), so a later block is never judged as P6.
 */
function p6SplitRules(css: string, banner: RegExp): { seen: boolean; before: string[]; after: string[]; later: string[] } {
  let seen = false;
  let ended = false;
  const before: string[] = [];
  const after: string[] = [];
  const later: string[] = [];
  parseCss(css).walk((node) => {
    if (node.type === 'comment' && banner.test(node.text)) seen = true;
    if (node.type === 'comment' && seen && ISSUE411_BANNER.test(node.text)) ended = true;
    if (node.type === 'rule') for (const selector of node.selectors) (ended ? later : seen ? after : before).push(sdNorm(selector));
  });
  return { seen, before, after, later };
}

/** The text inside every `:has( ... )` of a stylesheet (balanced parentheses). */
function hasArguments(css: string): string[] {
  const out: string[] = [];
  let at = css.indexOf(':has(');
  while (at >= 0) {
    let depth = 1;
    let i = at + ':has('.length;
    while (i < css.length && depth > 0) {
      if (css[i] === '(') depth += 1;
      if (css[i] === ')') depth -= 1;
      i += 1;
    }
    out.push(css.slice(at + ':has('.length, i - 1));
    at = css.indexOf(':has(', at + 1);
  }
  return out;
}

describe('no design rule asks every table about its rows with :has() (AFLDB-ISSUE-435)', () => {
  // Such rules held Firefox for 65 to 89 s on a club page of 2,000 rows (measured). Inferred from that: it re-tests them as it parses
  // rows, reading the whole table each time.
  // The mark on the <table> (`dsTableMarks`) says the same. Allowed: a rule limited to one named table, and the one listed
  // rule, limited to the short tables with no `data-ds-table` (captains, honours), which cost nothing measurable there.
  const ALLOWED = new Set(['.ds-table:not([data-ds-table] .ds-table):has(tbody tr > :nth-child(3):last-child)']);
  const offenders = (css: string): string[] => sdSelectors(css).flatMap(({ selector }) => (
    [...selector.matchAll(/\.ds-(?:pinned-)?table(?![\w-])[^\s>]*?(?:\[[^\]]*\]|:not\((?:[^()]|\([^()]*\))*\)|:has\((?:[^()]|\([^()]*\))*\))+/g)]
      .map((m) => m[0])
      .filter((compound) => compound.includes(':has(') && !ALLOWED.has(compound)
        && !/\[data-ds-table[~|^$*]?="[^"]+"\] /.test(selector.slice(0, selector.indexOf(compound))))
  ));

  it.each(SD_DESIGNS)('%s', (design) => {
    expect(offenders(sdCss(design))).toEqual([]);
  });

  // Club Hub's premiership players on Stats Desk lost a pinned heading when a mark weighed less than the `:has()` it replaced.
  it.each(SD_DESIGNS)('%s: a mark weighs what the :has() it replaced weighed', (design) => {
    const weights: Record<string, [number, number, number]> = {
      '[data-ds-row-header][data-ds-row-header~="N"]:not(tr td)': sdSpecificity('table:has(tbody th[scope="row"]:nth-child(1))'),
      ':not([data-ds-row-header]):not(tr td)': sdSpecificity('table:not(:has(tbody th[scope="row"]))'),
      '[data-ds-date-home][data-ds-date-home][data-ds-date-home]:not(tr td)':
        sdSpecificity('table:has(tbody tr > [data-ds-col="date"]:first-child ~ [data-ds-col="home"])'),
      '[data-ds-date-home][data-ds-date-home][data-ds-date-home][data-ds-date-home="N"]:not(tr td)':
        sdSpecificity('table:has(tbody tr > [data-ds-col="date"]:first-child ~ [data-ds-col="home"]:nth-child(3))'),
    };
    const used = new Set<string>();
    for (const { selector } of sdSelectors(sdCss(design))) {
      if (!/data-ds-(?:row-header|date-home)/.test(selector)) continue;
      const [, mark] = /table((?:\[data-ds-(?:row-header|date-home)[^\]]*\]|:not\(\[data-ds-row-header\]\)|:not\(tr td\))+)/.exec(selector) ?? [];
      const form = (mark ?? selector).replace(/="\d"/, '="N"');
      expect(Object.keys(weights), selector).toContain(form);
      expect(sdSpecificity(`table${mark}`), mark).toEqual(weights[form]);
      used.add(form);
    }
    expect([...used].sort()).toEqual(Object.keys(weights).sort());
  });

  it('the checker finds the rules that froze Firefox, and spares a named table and a mark', () => {
    const rule = (table: string) => `${sdPrefix('stats-desk')} .ds-page[data-ds-page] ${table} tr > * { left: 0; }`;
    for (const bad of [
      '[data-ds-scroll] .ds-table:has(tbody tr > [data-ds-col="date"]:first-child ~ [data-ds-col="home"])',
      '.ds-table:not(:has(tbody th[scope="row"]))',
      '.ds-table:not(:has([data-ds-pin]))',
      '.ds-pinned-table:has(tbody th[scope="row"]:nth-child(2))',
    ]) expect(offenders(rule(bad)), bad).toHaveLength(1);
    for (const good of [
      '.ds-table[data-ds-date-home]',
      '.ds-table:not([data-ds-row-header])',
      '[data-ds-table="scoring-progression"] .ds-table:has(tbody tr > [data-ds-col="clock"]:nth-child(2))',
    ]) expect(offenders(rule(good)), good).toEqual([]);
  });
});

describe('P6 stylesheet scoping (R22-388-12)', () => {
  for (const [design, banner] of Object.entries(P6_BANNERS)) {
    it(`${design}: P6 rules are page-scoped, ds-p6- or the boundary form; no pre-P6 rule names a P6 page id or the prefix`, () => {
      const css = sdCss(design as SdFile);
      const { seen, before, after } = p6SplitRules(css, banner);
      for (const selector of before) {
        expect(selector, `pre-P6 rule names a P6 page id: ${selector}`).not.toMatch(P6_ID_ATTRIBUTE);
        expect(selector, `pre-P6 rule uses the ds-p6- prefix: ${selector}`).not.toContain('ds-p6-');
      }
      if (!seen) {
        expect(css, 'no P6 banner, so no P6 prefix anywhere').not.toContain('ds-p6-');
        expect(after).toEqual([]);
        return;
      }
      for (const selector of after) {
        const ok = P6_ID_ATTRIBUTE.test(selector) || selector.includes('ds-p6-') || selector.includes('.ds-main > .empty');
        expect(ok, `P6 rule is not page-scoped, ds-p6- or the boundary form: ${selector}`).toBe(true);
        // A page-scoped selector may name only P6 ids.
        for (const m of selector.matchAll(/\[\s*data-ds-page\s*[~|^$*]?=\s*["']?([\w-]+)["']?\s*\]/g)) {
          expect(P6_PAGE_IDS, `${selector} names a non-P6 page id`).toContain(m[1]);
        }
      }
    });
  }

  it('no P6 page id appears inside :has() in any design stylesheet or frame.css (it would restyle the shell)', () => {
    for (const file of ['frame', ...SD_DESIGNS] as SdFile[]) {
      for (const argument of hasArguments(sdCss(file))) {
        expect(argument, `${file}: :has(${argument})`).not.toMatch(P6_ID_ATTRIBUTE);
        expect(argument, `${file}: :has(${argument})`).not.toContain('ds-p6-');
      }
    }
    // The checker itself: a P6 id inside :has() is found, the body form is not.
    expect(hasArguments('.a:has(> [data-ds-page="aflw-home"]) { }').join('|')).toMatch(P6_ID_ATTRIBUTE);
    expect(hasArguments(`body:has(> ${sdPrefix('stats-desk')}) { }`).join('|')).not.toMatch(P6_ID_ATTRIBUTE);
  });

  it('every design stylesheet carries the ISSUE-411 block after its P6 block, and only ds-fx- rules follow it', () => {
    for (const [design, banner] of Object.entries(P6_BANNERS)) {
      const { seen, before, after, later } = p6SplitRules(sdCss(design as SdFile), banner);
      expect(seen, design).toBe(true);
      expect(later.length, `${design}: ISSUE-411 rules`).toBeGreaterThan(0);
      for (const selector of later) expect(selector, `${design}: ${selector}`).toContain('ds-fx-');
      for (const selector of [...before, ...after]) expect(selector, `${design}: pre-411 rule uses ds-fx-`).not.toContain('ds-fx-');
    }
    for (const file of ['frame', ...SD_DESIGNS] as SdFile[]) {
      for (const argument of hasArguments(sdCss(file))) expect(argument, `${file}: :has(${argument})`).not.toContain('ds-fx-');
    }
  });

  it('the checker refuses a pre-P6 rule that names a P6 page id', () => {
    const css = '.x [data-ds-page="privacy"] { color: red; }\n/* P6 page presentations (AFLDB-ISSUE-388) */\n.y [data-ds-page="privacy"] { }';
    const split = p6SplitRules(css, P6_BANNERS['stats-desk']);
    expect(split.seen).toBe(true);
    expect(split.before.some((selector) => P6_ID_ATTRIBUTE.test(selector))).toBe(true);
    expect(split.after).toHaveLength(1);
  });
});

// ---- Header search scope (AFLDB-ISSUE-398; execution plan 16.2, R23-388-01 to -03) ----
import { PathnameContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';

import { ClubArchiveHeader } from '@/components/site-design/club-archive/Header';
import { FootyRecordHeader } from '@/components/site-design/footy-record/FootyRecordHeader';
import { TopChrome } from '@/components/site-design/stats-desk/TopChrome';

describe('design header search scope (AFLDB-ISSUE-398)', () => {
  const HEADERS = {
    'footy-record': () => createElement(FootyRecordHeader, {
      primary: [{ href: '/clubs', label: 'Clubs' }], barCount: 1, aflw: [{ href: '/aflw/clubs', label: 'Clubs' }], tools: [], puzzleHrefs: [],
    }),
    'stats-desk': () => createElement(TopChrome, { tools: [] }),
    'club-archive': () => createElement(ClubArchiveHeader, { tools: [] }),
  } as const;
  type HeaderDesign = keyof typeof HEADERS;
  const DESIGNS = Object.keys(HEADERS) as HeaderDesign[];

  /** The form markup of commit 220a5859 (before ISSUE-398), rendered by this renderer; generated ids replaced by ID. */
  const AFL_FORM: Record<HeaderDesign, string> = {
    'footy-record': '<form class="ds-fr-search" role="search" data-ds-search="true" action="/search" method="get"><label class="ds-fr-search-label" for="ID"><span class="ds-fr-label-long">Search players, clubs, seasons or ask a question</span><span class="ds-fr-label-short">Find a player or ask a question</span></label><div class="ds-fr-search-row"><input id="ID" type="search" autoComplete="off" placeholder="Find a player or ask a question" name="q"/><button type="submit" class="ds-fr-search-go">Search</button></div></form>',
    'stats-desk': '<form class="ds-sd-search" role="search" data-ds-search="true" action="/search" method="get"><label for="ds-sd-q" class="visually-hidden">Search players, clubs, seasons or ask a question</label><input id="ds-sd-q" type="search" autoComplete="off" placeholder="Search or ask a question" name="q"/><button type="submit" class="ds-sd-search-submit">Search</button></form>',
    'club-archive': '<form class="ds-ca-search" role="search" aria-label="Site search" data-ds-search="true" action="/search" method="get"><label class="ds-ca-search-label" for="ds-ca-q">Find a club, person or season</label><div class="ds-ca-search-field"><input id="ds-ca-q" class="ds-ca-search-input" type="search" autoComplete="off" placeholder="Find a club, person or season" name="q"/><button type="submit" class="ds-ca-search-submit">Search</button></div></form>',
  };
  const AFL_WORDING = /Search players, clubs, seasons or ask a question|Find a player or ask a question|Search or ask a question|Find a club, person or season/;
  const HIDDEN = '<input type="hidden" name="scope" value="aflw"/>';

  const html = (design: HeaderDesign, pathname: string, query = '') => sdRenderToStaticMarkup(createElement(
    PathnameContext.Provider, { value: pathname },
    createElement(SearchParamsContext.Provider, { value: new URLSearchParams(query) as never }, HEADERS[design]()),
  ));
  const form = (design: HeaderDesign, pathname: string, query = '') => {
    const found = html(design, pathname, query).match(/<form[\s\S]*?<\/form>/g) ?? [];
    expect(found, `${design} ${pathname}: one header search form`).toHaveLength(1);
    return (found[0] ?? '').replace(/(id|for)="_R_[^"]*"/g, '$1="ID"');
  };
  /** Field and wording move together: both, or neither (never AFLW wording over an AFL search). */
  const scoped = (markup: string): boolean => {
    const field = markup.includes(HIDDEN);
    expect(markup.includes('AFLW'), 'AFLW wording and the scope field together').toBe(field);
    expect(AFL_WORDING.test(markup), 'AFL wording only without the scope field').toBe(!field);
    expect(markup.split('name="scope"').length - 1).toBe(field ? 1 : 0);
    return field;
  };

  it.each(DESIGNS)('%s: the form outside AFLW routes is the one of before ISSUE-398, byte for byte', (design) => {
    for (const path of ['/', '/players/x', '/clubs', '/aflwomen', '/search']) expect(form(design, path), path).toBe(AFL_FORM[design]);
    // A scope on any other page is not a search scope.
    expect(form(design, '/players/x', 'scope=aflw')).toBe(AFL_FORM[design]);
  });

  it.each(DESIGNS)('%s: every AFLW route submits scope=aflw, and the AFLW nav is there with it', (design) => {
    for (const path of ['/aflw', '/aflw/players', '/aflw/players/x', '/aflw/matches/1', '/aflw/seasons/2024']) {
      expect(scoped(form(design, path)), path).toBe(true);
      expect(html(design, path), path).toContain('href="/aflw/clubs"');
    }
    const markup = form(design, '/aflw');
    expect(markup).toContain('action="/search" method="get"');
    expect(markup).toContain('name="q"');
  });

  it.each(DESIGNS)('%s: on /search the scope of the results is kept, by the rule of the page', (design) => {
    expect(scoped(form(design, '/search', 'q=smith&scope=aflw'))).toBe(true);
    expect(form(design, '/search', 'q=smith&scope=aflw')).toBe(form(design, '/aflw'));
    for (const query of ['q=smith', 'q=smith&scope=', 'q=smith&scope=afl', 'q=smith&scope=AFLW']) {
      expect(form(design, '/search', query), query).toBe(AFL_FORM[design]);
    }
  });

  it('the scope module reads the query string once, without a Suspense boundary, and reaches nothing else', () => {
    const src = p2Strip(sdRead(HEADER_SCOPE_FILE));
    expect(src.match(/useSearchParams\(/g)).toHaveLength(1);
    // A boundary would stream the AFL form first on a large result page (React outlines it), so none, and /search stays dynamic.
    expect(src).not.toContain('Suspense');
    expect(sdRead('src/app/search/page.tsx')).toContain("export const dynamic = 'force-dynamic'");
    expect([...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]).sort()).toEqual(['next/navigation', 'react']);
    expect(src).not.toMatch(/fetch\(|@\/db\/|@\/search\//);
  });

  it('each header mounts it only when the pathname is /search', () => {
    for (const rel of ['footy-record/FootyRecordHeader.tsx', 'stats-desk/TopChrome.tsx', 'club-archive/Header.tsx']) {
      const src = p2Strip(sdRead(`src/components/site-design/${rel}`));
      expect(src.match(/<SearchPageHeaderSearch/g), rel).toHaveLength(1);
      expect(src, rel).toContain("{pathname === '/search' ? <SearchPageHeaderSearch form={searchForm} /> : searchForm(");
    }
  });
});

describe('P6 remediation of P1-P5 pages (execution plan 16.1, R23-388-04 (3))', () => {
  const START = /P6 remediation of P1-P5 pages \(AFLDB-ISSUE-388/;
  const CONSOLIDATED = /P6 consolidated remediation, P1 to P6 pages \(AFLDB-ISSUE-388/;
  const APPROVED: Record<(typeof SD_DESIGNS)[number], string[]> = {
    // coaches-index left on 17 Dec 2026 (second approval): one rule for every row-header link replaces it (R-5)
    'footy-record': ['draft-year', 'home', 'coach-compare'],
    'stats-desk': ['draft-year', 'home'],
    'club-archive': ['draft-year', 'venue', 'venues-index', 'hall-of-fame'],
  };

  it.each([...SD_DESIGNS])('%s: the remediation rules name exactly the approved page ids and stand before the P6 pages', (design) => {
    const css = sdCss(design);
    const rest = p6SplitRules(css, START);
    expect(rest.seen).toBe(true);
    const pages = p6SplitRules(css, CONSOLIDATED);
    const block = rest.after.slice(0, rest.after.length - pages.after.length);
    expect(block.length).toBeGreaterThan(0);
    expect(rest.before.length + block.length).toBe(pages.before.length);
    expect(css.search(CONSOLIDATED), 'the consolidated block stands before the P6 pages').toBeLessThan(css.search(P6_BANNERS[design]));
    const ids = new Set<string>();
    for (const selector of block) {
      const named = [...selector.matchAll(/\[data-ds-page="([\w-]+)"\]/g)].map((m) => m[1]);
      expect(named, selector).toHaveLength(1);
      expect(selector, selector).toContain(`${sdPrefix(design)} .ds-page[data-ds-page="`);
      ids.add(named[0]);
    }
    expect([...ids].sort()).toEqual([...APPROVED[design]].sort());
  });
});

describe('P6 consolidated remediation, P1 to P6 pages (owner, 17 Dec 2026, second approval)', () => {
  type Hit = { selectors: string[]; media: string | null; decls: [string, string][] };
  const rules = (design: (typeof SD_DESIGNS)[number]): Hit[] => {
    const hits: Hit[] = [];
    parseCss(sdRemediationSplit(design).block).walkRules((rule) => {
      const parent = rule.parent as { type?: string; params?: string } | undefined;
      const decls: [string, string][] = [];
      rule.walkDecls((d) => { decls.push([d.prop, d.value.replace(/\s+/g, ' ').trim()]); });
      hits.push({ selectors: rule.selectors.map(sdNorm), media: parent?.type === 'atrule' ? (parent.params ?? null) : null, decls });
    });
    return hits;
  };
  const value = (hit: Hit, prop: string): string | undefined => [...hit.decls].reverse().find(([p]) => p === prop)?.[1];

  it.each([...SD_DESIGNS])('R-1 %s: every selector starts at a design page root, names no P6 id, and the block stands before the P6 pages', (design) => {
    const root = new RegExp(`^${SD_PAGE_ROOT_SOURCE} `);
    const hits = rules(design);
    expect(hits.length).toBeGreaterThan(8);
    for (const selector of hits.flatMap((h) => h.selectors)) {
      expect(selector.startsWith(`${sdPrefix(design)} `), selector).toBe(true);
      expect(selector.slice(sdPrefix(design).length + 1), selector).toMatch(root);
      expect(P6_ID_ATTRIBUTE.test(selector), selector).toBe(false);
    }
    const { before, after } = sdRemediationSplit(design);
    expect(P6_BANNERS[design].test(before)).toBe(false);
    expect(P6_BANNERS[design].test(after)).toBe(true);
  });

  it.each([...SD_DESIGNS])('R-2 %s: nothing is hidden, cut or shrunk to pass: no type size under 14px, and none in em', (design) => {
    for (const hit of rules(design)) {
      for (const [prop, v] of hit.decls) {
        expect(['display', 'visibility', 'opacity', 'text-overflow', 'clip', 'clip-path', 'height', 'max-height', 'line-clamp'], `${hit.selectors[0]} ${prop}`).not.toContain(prop);
        if (prop.startsWith('overflow')) expect(v, `${hit.selectors[0]} ${prop}`).not.toMatch(/hidden|clip/);
        if (prop === 'font-size') {
          expect(v, hit.selectors[0]).toMatch(/^[\d.]+(?:px|rem)$/);
          expect(Number.parseFloat(v) * (v.endsWith('rem') ? 16 : 1), hit.selectors[0]).toBeGreaterThanOrEqual(14);
        }
      }
    }
  });

  it.each([...SD_DESIGNS])('R-3 %s: every scrolling region of a design page carries the cue: two covers that move, two shades that stay', (design) => {
    const cue = rules(design).filter((h) => value(h, 'background')?.includes('linear-gradient') && !h.selectors[0].includes('data-not-recorded'));
    const page = `${sdPrefix(design)} .ds-page[data-ds-page]`;
    expect(cue.flatMap((h) => h.selectors).sort()).toEqual([`${page} .ds-table-scroll`, `${page} .table-wrap`].sort());
    for (const hit of cue) {
      expect(hit.media).toBeNull();
      const bg = value(hit, 'background') as string;
      expect(bg.match(/no-repeat local/g)).toHaveLength(2);
      expect(bg.match(/no-repeat scroll/g)).toHaveLength(2);
      expect(bg).toMatch(/var\(--bg(?:-raised)?\)$/);
      const paper = /(var\(--bg(?:-raised)?\))$/.exec(bg)?.[1] as string;
      {
        // C1 (Stats Desk, owner 18 Dec 2026) and RA-01 (Footy Record, Club Archive, owner 19 Dec 2026): a cover wider than its
        // shade, or one that fades, hides the shade while a few pixels are hidden
        const layers: string[] = [];
        let depth = 0;
        let start = 0;
        for (let i = 0; i < bg.length; i += 1) {
          if (bg[i] === '(') depth += 1;
          else if (bg[i] === ')') depth -= 1;
          else if (bg[i] === ',' && depth === 0) { layers.push(bg.slice(start, i).trim()); start = i + 1; }
        }
        layers.push(bg.slice(start).trim());
        const covers = layers.filter((l) => l.endsWith('no-repeat local'));
        const shades = layers.filter((l) => l.endsWith('no-repeat scroll'));
        expect(covers).toEqual(['left', 'right'].map((side) => `linear-gradient(${paper}, ${paper}) ${side} / calc(0.5rem + 2px) 100% no-repeat local`));
        for (const cover of covers) expect(cover, 'a cover is solid: no transparent stop').not.toMatch(/transparent|rgba\(/);
        expect(shades.map((s) => /\/ (\S+) 100% no-repeat scroll$/.exec(s)?.[1])).toEqual(['0.5rem', '0.5rem']);
        expect(shades.map((s) => / (left|right) 1px top 0 \//.exec(s)?.[1])).toEqual(['left', 'right']);
      }
    }
  });

  it.each([...SD_DESIGNS])('R-4 %s: a pinned cell has an offset, a z-index, an opaque background and an edge that paints', (design) => {
    const hits = rules(design);
    const sticky = hits.filter((h) => value(h, 'position') === 'sticky');
    expect(sticky.length).toBeGreaterThanOrEqual(3);
    for (const hit of sticky) {
      expect(value(hit, 'left'), hit.selectors[0]).toMatch(/^(?:0|5rem)$/);
      expect(value(hit, 'z-index'), hit.selectors[0]).toMatch(/^[12]$/);
      expect(value(hit, 'background'), hit.selectors[0]).toMatch(design === 'footy-record' ? /^var\(--bg\)$/ : /^var\(--bg(?:-raised|-subtle)?\) padding-box$/);
      // Footy Record tables are `border-collapse: separate`, so an outer line paints there; the other two collapse (ISSUE-394)
      const collapsed = design !== 'footy-record' || hit.selectors.every((s) => s.includes('.table-wrap'));
      expect(value(hit, 'box-shadow'), hit.selectors[0]).toBe(collapsed ? 'inset -1px 0 0 var(--text-faint)' : '1px 0 0 var(--text-faint)');
    }
    // the second pinned column (the home team of a match table, the clock of a scoring table) starts where the first one ends
    const first = hits.filter((h) => value(h, 'max-width') !== undefined && !/ caption$|\[data-ds-col="home"\]$/.test(h.selectors[0]));
    const second = sticky.filter((h) => value(h, 'left') !== '0');
    expect(first.map((h) => h.media)).toEqual([design === 'stats-desk' ? '(max-width: 1599.98px)' : '(max-width: 999.98px)', design === 'stats-desk' ? '(max-width: 1599.98px)' : '(max-width: 899.98px)']);
    expect(second.map((h) => h.media)).toEqual(first.map((h) => h.media));
    first.forEach((h, i) => {
      const left = value(second[i], 'left');
      expect([value(h, 'width'), value(h, 'min-width'), value(h, 'max-width')], h.selectors[0]).toEqual([left, left, left]);
    });
  });

  it('R-5: a link in a row header is underlined in Footy Record and Club Archive (Stats Desk underlines every table link already)', () => {
    for (const design of ['footy-record', 'club-archive'] as const) {
      const link = rules(design).filter((h) => value(h, 'text-decoration') !== undefined);
      expect(link).toHaveLength(1);
      // Footy Record underlines the links of a search answer through its plain link rule (`.ds-main a:not([class])`); Club Archive needs it named
      // RECORDED SUPERSESSION (cycle 23 Dec 2026 (b), amendment A3): Club Archive's rule also names a cell link followed by
      // an era label (axe link-in-text-block on the club page); no other selector joins it
      expect(link[0].selectors).toEqual([`${sdPrefix(design)} .ds-page[data-ds-page] .ds-table tbody th a`, ...(design === 'club-archive' ? [`${sdPrefix(design)} .ds-page[data-ds-page="search"] .table-wrap tbody td.wide a`, `${sdPrefix(design)} .ds-page[data-ds-page] .ds-table td > a:has(+ .ds-ca-era)`] : [])]);
      expect(value(link[0], 'text-decoration')).toBe('underline');
      expect(link[0].media).toBeNull();
    }
  });

  it('R-6 (ISSUE-394): no pinned cell of Club Archive is left with an outer line, which a collapsed table does not paint', () => {
    const wide = rules('club-archive').filter((h) => h.media === '(max-width: 899.98px)' && !/scoring-progression|data-ds-col="date"/.test(h.selectors[0]));
    expect(wide).toHaveLength(1);
    const old = new Set<string>();
    parseCss(sdRemediationSplit('club-archive').before).walkRules((rule) => {
      rule.walkDecls('box-shadow', (d) => {
        if (/^1px 0 0 /.test(d.value)) for (const m of rule.selector.matchAll(/\[data-ds-page="([\w-]+)"\]/g)) old.add(m[1]);
      });
    });
    expect(old.size).toBeGreaterThan(5);
    const now = new Set([...wide[0].selectors.join(' ').matchAll(/\[data-ds-page="([\w-]+)"\]/g)].map((m) => m[1]));
    for (const id of old) expect(now.has(id), id).toBe(true);
  });

  it.each([...SD_DESIGNS])('R-7 %s: the name in the answer to a search question stays at every width, with the head over it, as the first or the third cell', (design) => {
    const wrap = `${sdPrefix(design)} .ds-page[data-ds-page="search"] .table-wrap`;
    const head = (k: number) => `${wrap} table:has(> tbody > tr > td.wide:nth-child(${k})) > thead > tr > th:nth-child(${k})`;
    const pin = rules(design).filter((h) => value(h, 'position') === 'sticky' && h.selectors.some((s) => s.startsWith(wrap)));
    expect(pin).toHaveLength(1);
    expect(pin[0].media).toBeNull();
    expect(pin[0].selectors).toEqual([`${wrap} tbody td.wide`, head(1), head(3)]);
  });
});

// ---- P6 F-002 (owner 19 Dec 2026): keyboard focus in a design table is kept clear of its pinned cells ----
import {
  ADMIN_FOCUS_SCOPE,
  CLASSIC_FOCUS_SCOPE,
  DESIGN_FOCUS_SCOPE,
  FIXED_BAR_EDGE_PASSES,
  PINNED_FOCUS_GAP,
  PINNED_FOCUS_REGION,
  PLAYERS_PIN_FOCUS_SCOPE,
  POINTER_FOCUS_WINDOW_MS,
  PinnedFocusReveal,
  fixedBarDelta,
  inFocusScope,
  isKeyboardFocus,
  pinnedBandEnd,
  pinnedFocusDelta,
  viewportEdgeDelta,
  revealEdgesPastFixedBars,
  revealInStrip,
  revealInViewport,
  revealPastFixedBars,
  revealPinnedFocus,
} from '@/components/site-design/primitives/PinnedFocusReveal';
import { PlayersPinFocusReveal } from '@/components/PlayersPinFocusReveal';
import { AdminFocusReveal } from '@/components/AdminFocusReveal';
import { ImageField as ContentImageField } from '@/app/admin/content/ImageField';
import { SortableHeader as SdSortableHeader } from '@/components/SortableHeader';
import { SortableTable as SdSortableTable } from '@/components/SortableTable';

describe('P6 F-002: keyboard focus clears pinned cells (WCAG 2.2 2.4.11)', () => {
  const G = PINNED_FOCUS_GAP;

  it('pinnedFocusDelta scrolls back from under a pinned cell, forward past the right edge, and not at all when clear', () => {
    // pinned cells end at 200, the region's inner right edge is 500
    expect(pinnedFocusDelta({ left: 150, right: 230 }, 200, 500)).toBe(150 - 200 - G);
    expect(pinnedFocusDelta({ left: 120, right: 180 }, 200, 500)).toBe(120 - 200 - G);
    expect(pinnedFocusDelta({ left: 450, right: 540 }, 200, 500)).toBe(540 - 500 + G);
    expect(pinnedFocusDelta({ left: 260, right: 400 }, 200, 500)).toBe(0);
    expect(pinnedFocusDelta({ left: 200 + G, right: 500 - G }, 200, 500)).toBe(0);
  });

  it('pinnedBandEnd: adjacent pinned cells form one band from the region start; a gap or a later cell ends it', () => {
    // /seasons/1911 round table: two pinned cells 16-96 and 96-208 in a region starting at 16 (worker trace, 19 Dec)
    expect(pinnedBandEnd(16, [{ left: 96, right: 208 }, { left: 16, right: 96 }])).toBe(208);
    // /clubs/footscray Brownlow table: one pinned cell 16-74; a control partly off the left edge at x=20 is still under it
    expect(pinnedBandEnd(16, [{ left: 16, right: 74 }])).toBe(74);
    expect(pinnedFocusDelta({ left: 20, right: 90 }, pinnedBandEnd(16, [{ left: 16, right: 74 }]), 380)).toBe(20 - 74 - G);
    // nothing pinned, or a sticky cell that does not touch the band, leaves the region start
    expect(pinnedBandEnd(16, [])).toBe(16);
    expect(pinnedBandEnd(16, [{ left: 120, right: 200 }])).toBe(16);
    expect(pinnedBandEnd(16, [{ left: 16, right: 74 }, { left: 90, right: 150 }])).toBe(74);
  });

  it('fixedBarDelta clears a bottom bar (Stats Desk tab bar) or a top bar, and leaves a clear control alone', () => {
    const vh = 800;
    expect(fixedBarDelta({ top: 740, bottom: 770 }, { top: 744, bottom: 800 }, vh)).toBe(770 - 744 + G);
    expect(fixedBarDelta({ top: 600, bottom: 630 }, { top: 744, bottom: 800 }, vh)).toBe(0);
    expect(fixedBarDelta({ top: 20, bottom: 50 }, { top: 0, bottom: 60 }, vh)).toBe(20 - 60 - G);
    expect(fixedBarDelta({ top: 100, bottom: 130 }, { top: 0, bottom: 60 }, vh)).toBe(0);
    // an open panel taller than half the viewport (Stats Desk More) is not a bar: no jump (code review F-001)
    expect(fixedBarDelta({ top: 300, bottom: 330 }, { top: 0, bottom: 744 }, vh)).toBe(0);
  });

  it('isKeyboardFocus: never within the pointer window; otherwise :focus-visible decides; an engine without it falls back to true', () => {
    const el = (matches: boolean | 'throw') => ({
      matches: () => { if (matches === 'throw') throw new SyntaxError('unknown pseudo-class'); return matches; },
    }) as never;
    expect(isKeyboardFocus(el(true), 10)).toBe(false);
    expect(isKeyboardFocus(el(true), POINTER_FOCUS_WINDOW_MS - 1)).toBe(false);
    expect(isKeyboardFocus(el(true), POINTER_FOCUS_WINDOW_MS)).toBe(true);
    expect(isKeyboardFocus(el(false), Number.POSITIVE_INFINITY)).toBe(false);
    expect(isKeyboardFocus(el('throw'), Number.POSITIVE_INFINITY)).toBe(true);
    expect(isKeyboardFocus(el('throw'), 5)).toBe(false);
  });

  it('revealPastFixedBars scrolls past a covering fixed bar only: not when the hit is inside the target or the bar holds it', () => {
    type Node = { fixed?: boolean; parentElement: Node | null; inside?: Node[]; box?: { top: number; bottom: number } };
    const g = globalThis as Record<string, unknown>;
    const saved = { window: g.window, document: g.document, getComputedStyle: g.getComputedStyle };
    const scrolls: number[] = [];
    let hit: Node | null = null;
    g.window = { innerWidth: 390, innerHeight: 800, scrollBy: (_x: number, y: number) => scrolls.push(y) };
    g.document = { elementFromPoint: () => hit };
    g.getComputedStyle = ((n: Node) => ({ position: n.fixed ? 'fixed' : 'static' })) as never;
    const contains = (n: Node) => (other: Node) => other === n || (n.inside ?? []).includes(other);
    try {
      const bar: Node = { fixed: true, parentElement: null, box: { top: 744, bottom: 800 } };
      const barLink: Node = { parentElement: bar };
      const target = { getBoundingClientRect: () => ({ left: 100, right: 200, top: 740, bottom: 770 }), contains: (o: unknown) => o === target };
      Object.assign(bar, { getBoundingClientRect: () => bar.box, contains: contains(bar) });
      hit = barLink;
      revealPastFixedBars(target as never);
      expect(scrolls).toEqual([770 - 744 + G]);
      hit = target as never;
      revealPastFixedBars(target as never);
      bar.inside = [target as never];
      hit = barLink;
      revealPastFixedBars(target as never);
      hit = null;
      revealPastFixedBars(target as never);
      expect(scrolls).toHaveLength(1);
    } finally {
      g.window = saved.window;
      g.document = saved.document;
      g.getComputedStyle = saved.getComputedStyle;
    }
  });

  it('a box wider than the room keeps its start in view, and is never scrolled backwards for the right edge', () => {
    expect(pinnedFocusDelta({ left: 300, right: 900 }, 200, 500)).toBe(300 - 200 - G);
    expect(pinnedFocusDelta({ left: 200 + G, right: 900 }, 200, 500)).toBe(0);
  });

  type Box = { left: number; right: number };
  const fakeRegion = (view: Box, scroll: { width: number; client: number }) => {
    const region = {
      scrollLeft: 100, scrollWidth: scroll.width, clientWidth: scroll.client, clientLeft: 0,
      getBoundingClientRect: () => view, contains: () => true,
    };
    return region;
  };
  const fakeCell = (box: Box, sticky: boolean, row: { children: unknown[] }) =>
    ({ sticky, getBoundingClientRect: () => box, parentElement: row });
  const withSticky = (fn: () => void) => {
    const was = globalThis.getComputedStyle;
    globalThis.getComputedStyle = ((el: { sticky?: boolean }) => ({ position: el.sticky ? 'sticky' : 'static' })) as never;
    try { fn(); } finally { globalThis.getComputedStyle = was; }
  };

  it('revealPinnedFocus scrolls the region so a link under the pinned name cell clears it', () => {
    withSticky(() => {
      const region = fakeRegion({ left: 0, right: 400 }, { width: 900, client: 400 });
      const row = { children: [] as unknown[] };
      const pinned = fakeCell({ left: 0, right: 160 }, true, row);
      const cell = fakeCell({ left: 120, right: 220 }, false, row);
      row.children.push(pinned, cell);
      const link = {
        getBoundingClientRect: () => ({ left: 130, right: 210 }),
        closest: (sel: string) => (sel === PINNED_FOCUS_REGION ? region : sel === 'td, th' ? cell : null),
      };
      revealPinnedFocus(link as never);
      expect(region.scrollLeft).toBe(100 + (130 - 160 - G));
    });
  });

  it('revealPinnedFocus leaves a table that fits, a pinned cell and a clear link alone', () => {
    withSticky(() => {
      const fits = fakeRegion({ left: 0, right: 400 }, { width: 400, client: 400 });
      const row = { children: [] as unknown[] };
      const pinned = fakeCell({ left: 0, right: 160 }, true, row);
      const cell = fakeCell({ left: 200, right: 300 }, false, row);
      row.children.push(pinned, cell);
      const linkIn = (region: unknown, c: unknown) => ({
        getBoundingClientRect: () => ({ left: 210, right: 290 }),
        closest: (sel: string) => (sel === PINNED_FOCUS_REGION ? region : sel === 'td, th' ? c : null),
      });
      revealPinnedFocus(linkIn(fits, cell) as never);
      expect(fits.scrollLeft).toBe(100);
      const scrolls = fakeRegion({ left: 0, right: 400 }, { width: 900, client: 400 });
      revealPinnedFocus(linkIn(scrolls, pinned) as never);
      revealPinnedFocus(linkIn(scrolls, cell) as never);
      expect(scrolls.scrollLeft).toBe(100);
    });
  });

  it('renders nothing, and is mounted once, inside the design root only (never on Classic or staff pages)', () => {
    expect(sdRenderToStaticMarkup(createElement(PinnedFocusReveal))).toBe('');
    const frame = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/SiteFrame.tsx'), 'utf8');
    expect(frame.match(/<PinnedFocusReveal \/>/g)).toHaveLength(1);
    const designBranch = frame.slice(frame.indexOf('className={`site-design ds-root'));
    expect(designBranch).toContain('<PinnedFocusReveal />');
    expect(frame.slice(0, frame.indexOf('className={`site-design ds-root'))).not.toContain('<PinnedFocusReveal');
    const source = bfs.readFileSync(
      bpath.resolve(__dirname, '..', 'src/components/site-design/primitives/PinnedFocusReveal.tsx'), 'utf8',
    );
    expect(source).toContain(":focus-visible");
    expect(source).toContain("addEventListener('pointerdown', onPointerDown, true)");
    expect(source).toContain('requestAnimationFrame');
    // RECORDED SUPERSESSION (AFLDB-ISSUE-396, shared-fixes 19 Dec 2026, F-501/F-502): the listener is now one shared hook
    // (`usePinnedFocusReveal(scope)`) used by the design component with DESIGN_FOCUS_SCOPE (same `.ds-root` guard, same
    // region selector, same reveal-then-fixed-bars order) and by Classic's `/players` island. The two source pins that
    // named the literal `closest('.ds-root')` and the unconditional call pair now pin the same behaviour through the scope.
    expect(source).toMatch(/revealPinnedFocus\(target, region\);\s*if \(pastFixedBars\) revealPastFixedBars\(target\);/);
    expect(source).toContain('target.closest(within)');
    expect(source).toContain("within: '.ds-root', region: PINNED_FOCUS_REGION, pastFixedBars: true");
    expect(source).toMatch(/export function PinnedFocusReveal\(\) \{\s*usePinnedFocusReveal\(DESIGN_FOCUS_SCOPE\);/);
    // RECORDED SUPERSESSION (review RA-04, amendment A4, cycle 23 Dec 2026 (b)): plus the edge rule (fixedBarEdges)
    // RECORDED SUPERSESSION (AFLDB-ISSUE-406, cycle 24 Dec 2026, amendment C3): plus the viewport-edge rule (viewportEdges)
    expect(DESIGN_FOCUS_SCOPE).toEqual({ within: '.ds-root', region: PINNED_FOCUS_REGION, pastFixedBars: true, fixedBarEdges: true, viewportEdges: true });
  });

  // ---- ISSUE-396 F-501 (shared-fixes 19 Dec 2026): Classic /players pin, keyboard focus never under the pinned column ----
  it('F-501: the same reveal serves a `.players-pin` region (Classic), and stays a no-op for the design selector and for pinned or clear links', () => {
    withSticky(() => {
      const region = fakeRegion({ left: 0, right: 400 }, { width: 900, client: 400 });
      const row = { children: [] as unknown[] };
      const pinned = fakeCell({ left: 0, right: 144 }, true, row);
      const cell = fakeCell({ left: 100, right: 180 }, false, row);
      row.children.push(pinned, cell);
      const link = (box: Box, c: unknown) => ({
        getBoundingClientRect: () => box,
        // only the Classic wrapper selector resolves to a region: the design selector finds nothing on a Classic page
        closest: (sel: string) => (sel === PLAYERS_PIN_FOCUS_SCOPE.region ? region : sel === 'td, th' ? c : null),
      });
      // Shift+Tab to "Span": the browser leaves it under the 144 px pin (box.left 110 < 144), so it is scrolled back out
      revealPinnedFocus(link({ left: 110, right: 170 }, cell) as never);
      expect(region.scrollLeft, 'default (design) selector: nothing found, no scroll').toBe(100);
      revealPinnedFocus(link({ left: 110, right: 170 }, cell) as never, PLAYERS_PIN_FOCUS_SCOPE.region);
      expect(region.scrollLeft).toBe(100 + (110 - 144 - G));
      // a link already clear of the pin, and the pinned column's own link, do not move the table
      revealPinnedFocus(link({ left: 200, right: 260 }, cell) as never, PLAYERS_PIN_FOCUS_SCOPE.region);
      revealPinnedFocus(link({ left: 10, right: 70 }, pinned) as never, PLAYERS_PIN_FOCUS_SCOPE.region);
      expect(region.scrollLeft).toBe(100 + (110 - 144 - G));
    });
  });

  it('F-501: the Classic island is scoped to `.players-pin`, ignores fixed bars, renders nothing and is mounted only by the Classic /players branch', () => {
    expect(PLAYERS_PIN_FOCUS_SCOPE).toEqual({ within: '.players-pin', region: '.players-pin', pastFixedBars: false });
    expect(sdRenderToStaticMarkup(createElement(PlayersPinFocusReveal))).toBe('');
    const page = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/app/players/page.tsx'), 'utf8');
    expect(page.match(/<PlayersPinFocusReveal \/>/g)).toHaveLength(1);
    // after the design branch's return, so a design never mounts it, and inside the Classic table markup's fragment
    expect(page.indexOf('<PlayersPinFocusReveal />')).toBeGreaterThan(page.indexOf("if (design !== 'classic')"));
    expect(page.indexOf('<PlayersPinFocusReveal />')).toBeLessThan(page.indexOf('<div className="table-wrap players-pin">'));
    // never in the root frame (it would run on every route) nor in a design page
    const frame = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/SiteFrame.tsx'), 'utf8');
    expect(frame).not.toContain('PlayersPinFocusReveal');
    // the island lives outside `site-design/` (the page-branch invariant keeps design components inside the design branch)
    const island = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/PlayersPinFocusReveal.tsx'), 'utf8');
    expect(island).toContain("'use client'");
    expect(island).toMatch(/export function PlayersPinFocusReveal\(\) \{\s*usePinnedFocusReveal\(PLAYERS_PIN_FOCUS_SCOPE\);/);
    const source = bfs.readFileSync(
      bpath.resolve(__dirname, '..', 'src/components/site-design/primitives/PinnedFocusReveal.tsx'), 'utf8',
    );
    expect(source).not.toContain('PlayersPinFocusReveal');
    // pointer focus never moves the table: the keyboard test precedes the scheduled reveal
    expect(source.indexOf('isKeyboardFocus(target, performance.now() - lastPointer)')).toBeLessThan(source.indexOf('requestAnimationFrame(() =>'));
  });

  // ---- ISSUE-406 G-2 (cycle 23 Dec 2026): admin tables, keyboard focus never left scrolled out of its `.table-wrap` ----
  it('ISSUE-406 G-2: the admin scope scrolls a `.table-wrap` back so a link left scrolled out to its left is in view, and leaves a clear link alone', () => {
    withSticky(() => {
      // `/admin/nl-search` at 390 px (Chromium 151, measured): Tab from the right-hand "Review" sort header onto the first
      // row's question link left the wrap scrolled to its end and the link at x -107 (a sliver inside the 16 px inset).
      const region = fakeRegion({ left: 16, right: 374 }, { width: 700, client: 358 });
      const row = { children: [] as unknown[] };
      const when = fakeCell({ left: -260, right: -130 }, false, row);
      const question = fakeCell({ left: -130, right: 60 }, false, row);
      row.children.push(when, question);
      const link = (box: Box, c: unknown) => ({
        getBoundingClientRect: () => box,
        closest: (sel: string) => (sel === ADMIN_FOCUS_SCOPE.region ? region : sel === 'td, th' ? c : null),
      });
      revealPinnedFocus(link({ left: -107, right: 23 }, question) as never);
      expect(region.scrollLeft, 'default (design) selector: nothing found on an admin page, no scroll').toBe(100);
      revealPinnedFocus(link({ left: -107, right: 23 }, question) as never, ADMIN_FOCUS_SCOPE.region);
      // no pinned cell: the limit is the region's inner start (16), so the link's start lands G px inside it
      expect(region.scrollLeft).toBe(100 + (-107 - 16 - G));
      revealPinnedFocus(link({ left: 40, right: 170 }, question) as never, ADMIN_FOCUS_SCOPE.region);
      expect(region.scrollLeft, 'a link already in view does not move the table').toBe(100 + (-107 - 16 - G));
    });
  });

  it('ISSUE-406 G-1: revealEdgesPastFixedBars clears a fixed bar over the top or bottom edge although the centre shows; not a tall region, a clear box or a box inside the bar', () => {
    type Node = { fixed?: boolean; sticky?: boolean; parentElement: Node | null; inside?: Node[]; box?: { top: number; bottom: number } };
    const g = globalThis as Record<string, unknown>;
    const saved = { window: g.window, document: g.document, getComputedStyle: g.getComputedStyle };
    const scrolls: number[] = [];
    const bottomBar: Node = { fixed: true, parentElement: null, box: { top: 744, bottom: 800 } };
    const topBar: Node = { fixed: true, parentElement: null, box: { top: 0, bottom: 60 } };
    const inBottom: Node = { parentElement: bottomBar };
    const inTop: Node = { parentElement: topBar };
    let bars: Node[] = [bottomBar];
    const page: Node = { parentElement: null };
    g.window = { innerWidth: 390, innerHeight: 800, scrollBy: (_x: number, y: number) => scrolls.push(y) };
    g.getComputedStyle = ((n: Node) => ({ position: n.fixed ? 'fixed' : n.sticky ? 'sticky' : 'static' })) as never;
    const contains = (n: Node) => (other: Node) => other === n || (n.inside ?? []).includes(other);
    for (const bar of [bottomBar, topBar]) Object.assign(bar, { getBoundingClientRect: () => bar.box, contains: contains(bar) });
    const targetAt = (top: number, bottom: number) => {
      const t = { getBoundingClientRect: () => ({ left: 280, right: 370, top, bottom }), contains: (o: unknown) => o === t || o === page };
      return t;
    };
    // what lies at a viewport point: a bar over its band, otherwise the target's own content
    g.document = { elementFromPoint: (_x: number, y: number) => {
      if (bars.includes(bottomBar) && y >= 744) return inBottom;
      if (bars.includes(topBar) && y < 60) return inTop;
      return page;
    } };
    try {
      // "Send test" on /admin/settings at 390 (Firefox 153, measured): top 712, bottom 758, the tab bar from 744 (here)
      const sendTest = targetAt(712, 758);
      revealPastFixedBars(sendTest as never);
      expect(scrolls, 'the centre (735) shows, so the centre rule does nothing').toEqual([]);
      revealEdgesPastFixedBars(sendTest as never);
      expect(scrolls).toEqual([758 - 744 + G]);
      // a top bar over the top edge scrolls up
      bars = [topBar];
      revealEdgesPastFixedBars(targetAt(40, 90) as never);
      expect(scrolls).toEqual([758 - 744 + G, 40 - 60 - G]);
      // no scroll: a clear box, a region taller than half the viewport, a box the bar itself holds
      bars = [bottomBar];
      revealEdgesPastFixedBars(targetAt(600, 640) as never);
      revealEdgesPastFixedBars(targetAt(300, 760) as never);
      const inBar = targetAt(750, 790);
      bottomBar.inside = [inBar as never];
      revealEdgesPastFixedBars(inBar as never);
      expect(scrolls).toHaveLength(2);
      bottomBar.inside = [];
      // a short control running past the viewport bottom: its edge is checked inside the viewport, so the bar is found
      revealEdgesPastFixedBars(targetAt(730, 830) as never);
      expect(scrolls).toEqual([758 - 744 + G, 40 - 60 - G, 830 - 744 + G]);
      // and one running above the viewport top under a top bar
      bars = [topBar];
      revealEdgesPastFixedBars(targetAt(-30, 40) as never);
      expect(scrolls).toEqual([758 - 744 + G, 40 - 60 - G, 830 - 744 + G, -30 - 60 - G]);
      // amendment A1: Firefox's tab stop on /admin/audit's table region at 390 (measured top 417.7, bottom 1954.9).
      // The edge rule leaves it to the browser; the centre rule would clamp its centre to the bar and jump past the table,
      // which is why the admin scope does not use it.
      bars = [bottomBar];
      const auditTable = targetAt(417.7, 1954.9);
      revealEdgesPastFixedBars(auditTable as never);
      expect(scrolls).toHaveLength(4);
      revealPastFixedBars(auditTable as never);
      expect(scrolls[4]).toBeCloseTo(1954.9 - 744 + G, 5);
      // RO-02: an overlap under 1 px, or of the focus ring alone (G past the box), still counts
      scrolls.length = 0;
      revealEdgesPastFixedBars(targetAt(700.8, 744.8) as never);
      revealEdgesPastFixedBars(targetAt(700, 742) as never);
      // RECORDED SUPERSESSION (amendment A2, cycle 23 Dec 2026 (b)): the scroll is the delta rounded away from zero to
      // whole pixels (Chromium applied 4.15 as 4 and left the ring 0.15 px under the tab bar); the delta is unchanged
      expect(744.8 - 744 + G).toBeCloseTo(4.8, 5);
      expect(scrolls[0]).toBe(Math.ceil(744.8 - 744 + G));
      expect(scrolls[1]).toBe(742 - 744 + G);
      // a fractional upward delta is floored (moves at least as far as asked)
      scrolls.length = 0;
      bars = [topBar];
      revealEdgesPastFixedBars(targetAt(60.5, 90) as never);
      expect(scrolls).toEqual([Math.floor(60.5 - 60 - G)]);
      bars = [bottomBar];
      // RO-01: a control inside a sticky or fixed element (the admin rail at desktop width under the unanswered consent
      // banner) is not carried past the bar by page scroll, so the page is left alone
      scrolls.length = 0;
      const rail: Node = { sticky: true, parentElement: page };
      const railLink = Object.assign(targetAt(712, 758), { parentElement: rail });
      revealEdgesPastFixedBars(railLink as never);
      const tray: Node = { fixed: true, parentElement: null };
      const trayButton = Object.assign(targetAt(712, 758), { parentElement: tray });
      revealEdgesPastFixedBars(trayButton as never);
      expect(scrolls).toEqual([]);
      // the same link outside the rail is moved
      revealEdgesPastFixedBars(Object.assign(targetAt(712, 758), { parentElement: page }) as never);
      expect(scrolls).toEqual([758 - 744 + G]);
    } finally {
      g.window = saved.window;
      g.document = saved.document;
      g.getComputedStyle = saved.getComputedStyle;
    }
  });

  it('ISSUE-406 G-1/G-2: the admin island is scoped to `.admin-shell` (tables and fixed bars), renders nothing and is mounted only by the signed-in admin layout', () => {
    // edge rule only: the centre rule would scroll past a tall admin table region (amendment A1)
    expect(ADMIN_FOCUS_SCOPE).toEqual({ within: '.admin-shell', region: '.admin-shell .table-wrap', pastFixedBars: false, fixedBarEdges: true });
    // Classic /players keeps its island scope: no edge test there (the Classic page scope covers the page)
    // RECORDED SUPERSESSION (review RA-04, amendment A4, cycle 23 Dec 2026 (b)): the design scope now also runs the edge
    // rule (Stats Desk's fixed tab bar), keeping its centre rule, with no sticky bars
    // RECORDED SUPERSESSION (AFLDB-ISSUE-406, cycle 24 Dec 2026, amendment C3): plus the viewport-edge rule (viewportEdges)
    expect(DESIGN_FOCUS_SCOPE).toEqual({ within: '.ds-root', region: PINNED_FOCUS_REGION, pastFixedBars: true, fixedBarEdges: true, viewportEdges: true });
    expect(PLAYERS_PIN_FOCUS_SCOPE).not.toHaveProperty('fixedBarEdges');
    const hook = bfs.readFileSync(
      bpath.resolve(__dirname, '..', 'src/components/site-design/primitives/PinnedFocusReveal.tsx'), 'utf8',
    );
    // RECORDED SUPERSESSION (AFLDB-ISSUE-406 residual 2, cycle 23 Dec 2026 (b)): the edge rule now also receives the
    // scope's optional `stickyBars`. The admin scope sets none (asserted above), so the admin call is unchanged in effect.
    // RECORDED SUPERSESSION (AFLDB-ISSUE-406, cycle 24 Dec 2026): the Classic-only strip rule (`strips`, unset in this
    // scope) now sits between the two page rules; their order is unchanged
    expect(hook).toMatch(/if \(pastFixedBars\) revealPastFixedBars\(target\);\s*if \(strips\) revealInStrip\(target, strips\);\s*if \(viewportEdges\) revealInViewport\(target\);\s*if \(fixedBarEdges\) revealEdgesPastFixedBars\(target, stickyBars\);/);
    expect(sdRenderToStaticMarkup(createElement(AdminFocusReveal))).toBe('');
    const layout = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/app/admin/layout.tsx'), 'utf8');
    expect(layout.match(/<AdminFocusReveal \/>/g)).toHaveLength(1);
    // inside the signed-in shell: after the signed-out / temporary-password early return and the shell's opening tag
    expect(layout.indexOf('<AdminFocusReveal />')).toBeGreaterThan(layout.indexOf('if (!admin || admin.mustChangePassword) return <>{children}</>;'));
    expect(layout.indexOf('<AdminFocusReveal />')).toBeGreaterThan(layout.indexOf('<div className="admin-shell">'));
    const island = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/AdminFocusReveal.tsx'), 'utf8');
    expect(island).toContain("'use client'");
    expect(island).toMatch(/export function AdminFocusReveal\(\) \{\s*usePinnedFocusReveal\(ADMIN_FOCUS_SCOPE\);/);
    // never mounted anywhere else: not in the root frame, not on a public page, not in a design
    const mounts: string[] = [];
    const walk = (dir: string) => {
      for (const entry of bfs.readdirSync(dir, { withFileTypes: true })) {
        const full = bpath.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx$/.test(entry.name) && bfs.readFileSync(full, 'utf8').includes('<AdminFocusReveal')) {
          mounts.push(bpath.relative(bpath.resolve(__dirname, '..'), full).split(bpath.sep).join('/'));
        }
      }
    };
    walk(bpath.resolve(__dirname, '..', 'src'));
    expect(mounts).toEqual(['src/app/admin/layout.tsx']);
  });

  // ---- ISSUE-406 residual 2 and public sideways tables (owner-approved, cycle 23 Dec 2026 (b)): Classic public pages ----
  it('ISSUE-406 residual 2: the edge rule treats sticky chrome named by `stickyBars` as a bar (Shift+Tab under the sticky header), and no other sticky element', () => {
    type Node = { fixed?: boolean; sticky?: boolean; header?: boolean; parentElement: Node | null; inside?: Node[]; box?: { top: number; bottom: number } };
    const g = globalThis as Record<string, unknown>;
    const saved = { window: g.window, document: g.document, getComputedStyle: g.getComputedStyle };
    const scrolls: number[] = [];
    const page: Node = { parentElement: null };
    // Classic `.site-header`: sticky, top 0, 59 px high at 390 (measured 55-59 px)
    const header: Node = { sticky: true, header: true, parentElement: page, box: { top: 0, bottom: 59 } };
    const inHeader: Node = { parentElement: header };
    // a sticky element that is not page chrome: a pinned table cell, or the expanded table's sticky toolbar
    const pinnedCell: Node = { sticky: true, parentElement: page, box: { top: 0, bottom: 40 } };
    const inPinned: Node = { parentElement: pinnedCell };
    let over: Node = inHeader;
    const contains = (n: Node) => (other: Node) => other === n || (n.inside ?? []).includes(other);
    for (const n of [header, pinnedCell]) Object.assign(n, { getBoundingClientRect: () => n.box, contains: contains(n) });
    for (const n of [page, header, inHeader, pinnedCell, inPinned]) {
      Object.assign(n, { matches: (sel: string) => sel === CLASSIC_FOCUS_SCOPE.stickyBars && n.header === true });
    }
    g.window = { innerWidth: 390, innerHeight: 800, scrollBy: (_x: number, y: number) => scrolls.push(y) };
    g.getComputedStyle = ((n: Node) => ({ position: n.fixed ? 'fixed' : n.sticky ? 'sticky' : 'static' })) as never;
    g.document = { elementFromPoint: (_x: number, y: number) => (y < 59 ? over : page) };
    const targetAt = (top: number, bottom: number) => {
      const t = { getBoundingClientRect: () => ({ left: 40, right: 200, top, bottom }), contains: (o: unknown) => o === t, parentElement: page };
      return t;
    };
    try {
      // Firefox 153, Shift+Tab: a link left with its top 25 px under the header, its centre (52) showing below it (59)
      const link = targetAt(34, 70);
      revealEdgesPastFixedBars(link as never);
      expect(scrolls, 'no stickyBars (the admin scope): a sticky element is never a bar').toEqual([]);
      revealEdgesPastFixedBars(link as never, CLASSIC_FOCUS_SCOPE.stickyBars);
      expect(scrolls).toEqual([34 - 59 - G]);
      // a sticky element that does not match is still not a bar, even with stickyBars set
      over = inPinned;
      revealEdgesPastFixedBars(targetAt(20, 60) as never, CLASSIC_FOCUS_SCOPE.stickyBars);
      expect(scrolls).toHaveLength(1);
      // a control inside the header itself (its nav links, the theme toggle) is never moved: the A2 sticky-ancestor skip
      over = inHeader;
      const navLink = Object.assign(targetAt(10, 40), { parentElement: header });
      revealEdgesPastFixedBars(navLink as never, CLASSIC_FOCUS_SCOPE.stickyBars);
      // a link clear of the header (its ring 4 px above its box is still below 59) is left alone
      revealEdgesPastFixedBars(targetAt(64, 90) as never, CLASSIC_FOCUS_SCOPE.stickyBars);
      expect(scrolls).toHaveLength(1);
    } finally {
      g.window = saved.window;
      g.document = saved.document;
      g.getComputedStyle = saved.getComputedStyle;
    }
  });

  // ---- Amendment A4 (review RA round 1, cycle 23 Dec 2026 (b)) ----
  it('A4 RA-02: stacked bottom bars (the unanswered consent banner on the 390 px tab bar): the box is re-checked after each scroll and ends above both; bounded, never twice for one bar, never back', () => {
    type Node = { fixed?: boolean; parentElement: Node | null; box?: { top: number; bottom: number } };
    const g = globalThis as Record<string, unknown>;
    const saved = { window: g.window, document: g.document, getComputedStyle: g.getComputedStyle };
    const page: Node = { parentElement: null };
    // measured shapes at 390x800: the tab bar 744-800, the banner directly above it (200 px), the sticky header 0-59
    const tabBar: Node = { fixed: true, parentElement: null, box: { top: 744, bottom: 800 } };
    const banner: Node = { fixed: true, parentElement: null, box: { top: 544, bottom: 744 } };
    const topBar: Node = { fixed: true, parentElement: null, box: { top: 0, bottom: 59 } };
    const inTab: Node = { parentElement: tabBar };
    const inBanner: Node = { parentElement: banner };
    const inTop: Node = { parentElement: topBar };
    for (const bar of [tabBar, banner, topBar]) {
      Object.assign(bar, { getBoundingClientRect: () => bar.box, contains: (o: unknown) => o === bar });
    }
    let scrollY = 0;
    const scrolls: number[] = [];
    let bars: Node[] = [tabBar, banner];
    g.window = { innerWidth: 390, innerHeight: 800, scrollBy: (_x: number, y: number) => { scrolls.push(y); scrollY += y; } };
    g.getComputedStyle = ((n: Node) => ({ position: n.fixed ? 'fixed' : 'static', top: 'auto', bottom: 'auto' })) as never;
    const inner = new Map<Node, Node>([[tabBar, inTab], [banner, inBanner], [topBar, inTop]]);
    g.document = { elementFromPoint: (_x: number, y: number) => {
      const bar = bars.find((b) => y >= b.box!.top && y < b.box!.bottom);
      return bar ? inner.get(bar) : page;
    } };
    // a target that moves with page scroll (document position minus scrollY)
    const targetAt = (top: number, bottom: number) => {
      const t = {
        getBoundingClientRect: () => ({ left: 40, right: 350, top: top - scrollY, bottom: bottom - scrollY }),
        contains: (o: unknown) => o === t, parentElement: page,
      };
      return t;
    };
    try {
      expect(FIXED_BAR_EDGE_PASSES).toBe(3);
      // Chromium `/` forward step 18 on the fix build (review RA): the "Players" card, top 666, bottom 743 (wholly under
      // the banner) after the browser's own focus scroll; its ring's lower edge (747) touches the tab bar
      const card = targetAt(666, 743);
      revealEdgesPastFixedBars(card as never);
      // first the tab bar (743 + G - 744), then, re-read, the banner over the moved box: two scrolls, the box above both
      expect(scrolls).toEqual([743 - 744 + G, Math.ceil(743 - (743 - 744 + G) - 544 + G)]);
      const box = card.getBoundingClientRect();
      expect(box.bottom + G).toBeLessThanOrEqual(544);
      expect(box.top).toBeGreaterThanOrEqual(0);
      // the single-bar case is unchanged: one scroll
      scrolls.length = 0; scrollY = 0; bars = [tabBar];
      revealEdgesPastFixedBars(targetAt(712, 758) as never);
      expect(scrolls).toEqual([758 - 744 + G]);
      // a page that cannot scroll further (scrollBy has no effect): the same bar is never probed twice, so one call
      scrolls.length = 0; scrollY = 0; bars = [tabBar, banner];
      const stuck = { getBoundingClientRect: () => ({ left: 40, right: 350, top: 750, bottom: 790 }), contains: (o: unknown) => o === stuck, parentElement: page };
      revealEdgesPastFixedBars(stuck as never);
      expect(scrolls).toHaveLength(1);
      // 390x600: the room between the header (0-59) and the stacked bars (from 344) is 285 px, less than a 290 px box
      // (under half the viewport). After clearing both bottom bars its top is under the header; the rule does not scroll
      // back the other way (that would put it under the banner again)
      scrolls.length = 0; scrollY = 0; bars = [tabBar, banner, topBar];
      (g.window as { innerHeight: number }).innerHeight = 600;
      tabBar.box = { top: 544, bottom: 600 };
      banner.box = { top: 344, bottom: 544 };
      const tall = targetAt(300, 590);
      revealEdgesPastFixedBars(tall as never);
      expect(scrolls).toEqual([590 - 544 + G, 540 - 344 + G]);
      expect(tall.getBoundingClientRect().top).toBe(50);
    } finally {
      g.window = saved.window;
      g.document = saved.document;
      g.getComputedStyle = saved.getComputedStyle;
    }
  });

  it('A5: the edge rule also probes the centre, so a box under the unanswered banner is cleared when both edge probes miss it (the 3 px gap above the tab bar)', () => {
    type Node = { fixed?: boolean; parentElement: Node | null; box?: { top: number; bottom: number } };
    const g = globalThis as Record<string, unknown>;
    const saved = { window: g.window, document: g.document, getComputedStyle: g.getComputedStyle };
    const page: Node = { parentElement: null };
    // measured on build f5 at 390x800 (Chromium): the banner 543-744, the tab bar from 747
    const banner: Node = { fixed: true, parentElement: null, box: { top: 543, bottom: 744 } };
    const tabBar: Node = { fixed: true, parentElement: null, box: { top: 747, bottom: 800 } };
    for (const bar of [banner, tabBar]) Object.assign(bar, { getBoundingClientRect: () => bar.box, contains: (o: unknown) => o === bar });
    const inBanner: Node = { parentElement: banner };
    const inTab: Node = { parentElement: tabBar };
    let scrollY = 0;
    const scrolls: number[] = [];
    g.window = { innerWidth: 390, innerHeight: 800, scrollBy: (_x: number, y: number) => { scrolls.push(y); scrollY += y; } };
    g.getComputedStyle = ((n: Node) => ({ position: n.fixed ? 'fixed' : 'static', top: 'auto', bottom: 'auto' })) as never;
    // the profile's Career region after the browser's own focus scroll: top 522, bottom 742 (220 px), wholly under the banner
    const region = {
      getBoundingClientRect: () => ({ left: 16, right: 374, top: 522 - scrollY, bottom: 742 - scrollY }),
      contains: (o: unknown) => o === region, parentElement: page,
    };
    g.document = { elementFromPoint: (_x: number, y: number) => {
      if (y >= 747) return inTab;
      if (y >= 543 && y < 744) return inBanner;
      const r = region.getBoundingClientRect();
      return y >= r.top && y < r.bottom ? region : page; // the gap 744-747 shows the region itself
    } };
    try {
      revealEdgesPastFixedBars(region as never);
      // lower probe (745) finds the region in the gap, upper (519) the page; the centre (632) finds the banner
      expect(scrolls).toEqual([742 - 543 + G]);
      expect(region.getBoundingClientRect().bottom + G).toBeLessThanOrEqual(543);
      // a box already clear of both is still left alone
      scrolls.length = 0;
      revealEdgesPastFixedBars(region as never);
      expect(scrolls).toEqual([]);
    } finally {
      g.window = saved.window;
      g.document = saved.document;
      g.getComputedStyle = saved.getComputedStyle;
    }
  });

  it('A4 RA-03: a link in a cell pinned only sideways (left) moves with the page and is cleared past a fixed bar; a block-axis sticky ancestor (the admin rail, the header) still stops the rule', () => {
    type Node = { fixed?: boolean; sticky?: { top: string; bottom: string }; parentElement: Node | null; box?: { top: number; bottom: number } };
    const g = globalThis as Record<string, unknown>;
    const saved = { window: g.window, document: g.document, getComputedStyle: g.getComputedStyle };
    const scrolls: number[] = [];
    const page: Node = { parentElement: null };
    const tabBar: Node = { fixed: true, parentElement: null, box: { top: 744, bottom: 800 } };
    Object.assign(tabBar, { getBoundingClientRect: () => tabBar.box, contains: (o: unknown) => o === tabBar });
    const inTab: Node = { parentElement: tabBar };
    g.window = { innerWidth: 390, innerHeight: 800, scrollBy: (_x: number, y: number) => scrolls.push(y) };
    g.getComputedStyle = ((n: Node) => (n.fixed ? { position: 'fixed', top: '0px', bottom: '0px' }
      : n.sticky ? { position: 'sticky', ...n.sticky } : { position: 'static', top: 'auto', bottom: 'auto' })) as never;
    g.document = { elementFromPoint: (_x: number, y: number) => (y >= 744 ? inTab : page) };
    const linkIn = (parent: Node) => {
      const t = { getBoundingClientRect: () => ({ left: 10, right: 130, top: 712, bottom: 748 }), contains: (o: unknown) => o === t, parentElement: parent };
      return t;
    };
    try {
      // `/players` name cell: `position: sticky; left: 0` only (globals.css), so top and bottom compute to auto
      const nameCell: Node = { sticky: { top: 'auto', bottom: 'auto' }, parentElement: page };
      revealEdgesPastFixedBars(linkIn(nameCell) as never);
      expect(scrolls).toEqual([748 - 744 + G]);
      // RO-01 kept: the admin rail (`top: var(--header-h)`) and a sticky header or table head (`top: 0`), and a bottom-stuck bar
      for (const sticky of [{ top: '57px', bottom: 'auto' }, { top: '0px', bottom: 'auto' }, { top: 'auto', bottom: '0px' }]) {
        revealEdgesPastFixedBars(linkIn({ sticky, parentElement: page }) as never);
      }
      expect(scrolls).toHaveLength(1);
    } finally {
      g.window = saved.window;
      g.document = saved.document;
      g.getComputedStyle = saved.getComputedStyle;
    }
  });

  it('A4 RA-10: a scope\'s `exclude` drops focus inside it (the Classic scope and the admin shell or a design root), by behaviour', () => {
    const el = (inside: string[]) => ({
      closest: (sel: string) => (sel.split(',').map((s) => s.trim()).some((s) => inside.includes(s)) ? {} : null),
    });
    const { within, exclude } = CLASSIC_FOCUS_SCOPE;
    expect(inFocusScope(el(['body']) as never, within, exclude)).toBe(true);
    expect(inFocusScope(el(['body', '.admin-shell']) as never, within, exclude)).toBe(false);
    expect(inFocusScope(el(['body', '.ds-root']) as never, within, exclude)).toBe(false);
    // no exclude: only `within` decides
    expect(inFocusScope(el(['.ds-root']) as never, DESIGN_FOCUS_SCOPE.within, DESIGN_FOCUS_SCOPE.exclude)).toBe(true);
    expect(inFocusScope(el([]) as never, DESIGN_FOCUS_SCOPE.within)).toBe(false);
    expect(inFocusScope(el(['.admin-shell']) as never, ADMIN_FOCUS_SCOPE.within, ADMIN_FOCUS_SCOPE.exclude)).toBe(true);
  });

  it('ISSUE-406 public sideways tables: the Classic scope scrolls a public `.table-wrap` so a cell link left partly scrolled out is in view, and leaves /players to its own island', () => {
    withSticky(() => {
      // Chromium 151 at 390: Tab along a season round table leaves the next cell link partly past the wrap's right edge
      const region = fakeRegion({ left: 16, right: 374 }, { width: 760, client: 358 });
      const row = { children: [] as unknown[] };
      const cell = fakeCell({ left: 330, right: 420 }, false, row);
      row.children.push(cell);
      const link = (box: Box, c: unknown, wrap: unknown) => ({
        getBoundingClientRect: () => box,
        closest: (sel: string) => (sel === CLASSIC_FOCUS_SCOPE.region ? wrap : sel === 'td, th' ? c : null),
      });
      revealPinnedFocus(link({ left: 336, right: 410 }, cell, region) as never, CLASSIC_FOCUS_SCOPE.region);
      expect(region.scrollLeft).toBe(100 + (410 - 374 + G));
      revealPinnedFocus(link({ left: 100, right: 170 }, cell, region) as never, CLASSIC_FOCUS_SCOPE.region);
      expect(region.scrollLeft, 'a link already in view does not move the table').toBe(100 + (410 - 374 + G));
    });
    // /players: `.table-wrap players-pin` is left to PLAYERS_PIN_FOCUS_SCOPE, so its table is moved by one listener only
    expect(CLASSIC_FOCUS_SCOPE.region).toBe('.table-wrap:not(.players-pin)');
    expect(PLAYERS_PIN_FOCUS_SCOPE.region).toBe('.players-pin');
  });

  it('ISSUE-406 (cycle 24 Dec 2026, amendment C3): a focused control left partly past the viewport edge is scrolled wholly into it, ring included; tall boxes, boxes wholly outside and fixed or block-sticky ones are left alone', () => {
    // pure delta: Firefox 153, Footy Record /draft at 390x800, Tab: a card with its top at 750.9 and 100 px tall
    expect(viewportEdgeDelta({ top: 750.9, bottom: 850.9 }, 800)).toBeCloseTo(850.9 - 800 + G);
    // Shift+Tab: a link 53.9 px above the top
    expect(viewportEdgeDelta({ top: -53.9, bottom: -30 }, 800)).toBeCloseTo(-53.9 - G);
    expect(viewportEdgeDelta({ top: 100, bottom: 140 }, 800)).toBe(0);
    expect(viewportEdgeDelta({ top: G, bottom: 800 - G }, 2000)).toBe(0);
    expect(viewportEdgeDelta({ top: 300, bottom: 841 }, 800), 'taller than half the viewport').toBe(0);
    // the ring counts: a box 2 px above the bottom edge still has its ring cut, so it moves by the rest of the gap
    expect(viewportEdgeDelta({ top: 700, bottom: 798 }, 800)).toBe(798 - 800 + G);
    // by behaviour: whole pixels away from zero; no scroll for a box outside the viewport or inside fixed chrome
    const g = globalThis as unknown as Record<string, unknown>;
    const saved = { window: g.window, getComputedStyle: g.getComputedStyle };
    const scrolls: number[] = [];
    g.window = { innerHeight: 800, innerWidth: 390, scrollBy: (_x: number, y: number) => scrolls.push(y) };
    g.getComputedStyle = ((el: { pos?: string }) => ({ position: el.pos ?? 'static', top: 'auto', bottom: 'auto' })) as never;
    try {
      const at = (top: number, bottom: number, parent: unknown = null, pos?: string) => ({ pos, parentElement: parent, getBoundingClientRect: () => ({ top, bottom }) });
      revealInViewport(at(750.9, 850.9) as never);
      expect(scrolls).toEqual([Math.ceil(850.9 - 800 + G)]);
      revealInViewport(at(-53.9, 20) as never); // partly above
      expect(scrolls[1]).toBe(Math.floor(-53.9 - G));
      revealInViewport(at(900, 960) as never); // wholly below: the browser's own scroll
      revealInViewport(at(-90, -10) as never); // wholly above
      revealInViewport(at(780, 820, { pos: 'fixed', parentElement: null }) as never); // in a fixed bar
      revealInViewport(at(780, 820, null, 'fixed') as never);
      revealInViewport(at(200, 240) as never); // inside
      expect(scrolls).toHaveLength(2);
    } finally {
      g.window = saved.window;
      g.getComputedStyle = saved.getComputedStyle;
    }
    // ordered after the strip rule and before the bar edge rule, so a bar is still cleared after the viewport scroll
    const hook = bfs.readFileSync(
      bpath.resolve(__dirname, '..', 'src/components/site-design/primitives/PinnedFocusReveal.tsx'), 'utf8',
    );
    expect(hook.indexOf('if (viewportEdges) revealInViewport(target);')).toBeGreaterThan(hook.indexOf('if (strips) revealInStrip(target, strips);'));
    expect(hook.indexOf('if (viewportEdges) revealInViewport(target);')).toBeLessThan(hook.indexOf('if (fixedBarEdges) revealEdgesPastFixedBars(target, stickyBars);'));
  });

  it('ISSUE-406 (cycle 24 Dec 2026) home `.try-chips`: revealInStrip scrolls the strip so a clipped chip is wholly inside it, by behaviour; a strip that does not scroll, or a target outside one, is left alone', () => {
    // Chromium 151 at 390: Tab to the last chip left it 17 % visible past the strip's right edge
    const strip = { scrollLeft: 0, scrollWidth: 620, clientWidth: 358, clientLeft: 0, getBoundingClientRect: () => ({ left: 16, right: 374 }) };
    const chip = (box: Box, s: unknown) => ({ getBoundingClientRect: () => box, closest: (sel: string) => (sel === '.try-chips' ? s : null) });
    revealInStrip(chip({ left: 340, right: 500 }, strip) as never, CLASSIC_FOCUS_SCOPE.strips as string);
    expect(strip.scrollLeft).toBe(500 - 374 + G);
    // a chip partly scrolled out to the left (Shift+Tab back) comes back to the start
    strip.scrollLeft = 200;
    revealInStrip(chip({ left: 0, right: 90 }, strip) as never, '.try-chips');
    expect(strip.scrollLeft).toBe(200 + (0 - 16 - G));
    // already inside: unchanged
    revealInStrip(chip({ left: 100, right: 200 }, strip) as never, '.try-chips');
    expect(strip.scrollLeft).toBe(200 + (0 - 16 - G));
    // a wide screen, where the chips wrap and the strip does not scroll
    const still = { ...strip, scrollLeft: 0, scrollWidth: 358 };
    revealInStrip(chip({ left: 340, right: 500 }, still) as never, '.try-chips');
    expect(still.scrollLeft).toBe(0);
    // not in a strip
    expect(() => revealInStrip(chip({ left: 340, right: 500 }, null) as never, '.try-chips')).not.toThrow();
    // wired into the shared listener, after the table rule and before the edge rule
    const hook = bfs.readFileSync(
      bpath.resolve(__dirname, '..', 'src/components/site-design/primitives/PinnedFocusReveal.tsx'), 'utf8',
    );
    expect(hook).toContain('if (strips) revealInStrip(target, strips);');
    expect(hook.indexOf('revealPinnedFocus(target, region);')).toBeLessThan(hook.indexOf('if (strips) revealInStrip(target, strips);'));
    expect(hook.indexOf('if (strips) revealInStrip(target, strips);')).toBeLessThan(hook.indexOf('if (fixedBarEdges) revealEdgesPastFixedBars'));
  });

  it('ISSUE-406 (cycle 24 Dec 2026, review RA-11, SC 2.4.11): while the consent banner is unanswered the page ends with a spacer of its measured height and the root scroll-padding-bottom adds it, so the footer links can be scrolled and focused clear of it; nothing applies once it is answered', () => {
    const css = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/styles/globals.css'), 'utf8').replace(/\r\n/g, '\n');
    const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
    const flat = norm(css);
    expect(flat).toContain("body:has(> .consent-banner)::after { content: ''; display: block; height: var(--consent-banner-h, 0px); }");
    expect(flat).toContain('html:has(body > .consent-banner) { scroll-padding-bottom: var(--consent-banner-h, 0px); }');
    // the bars below the banner keep their own clearance: the banner's height is added to it, never replaces it
    expect(flat).toContain('@media (max-width: 640px) { html:has(.tab-bar):has(body > .consent-banner) { scroll-padding-bottom: calc(3.3125rem + env(safe-area-inset-bottom, 0px) + var(--consent-banner-h, 0px)); } }');
    expect(flat).toContain('@media (max-width: 760px) { html:has(.ds-sd-tabs):has(body > .consent-banner) { scroll-padding-bottom: calc(3.5rem + env(safe-area-inset-bottom, 0px) + var(--consent-banner-h, 0px)); } }');
    // the tab-bar-only rules are unchanged (an answered visitor's page is as before)
    expect(flat).toContain('html:has(.tab-bar) { scroll-padding-bottom: calc(3.3125rem + env(safe-area-inset-bottom, 0px)); }');
    expect(flat).toContain('html:has(.ds-sd-tabs) { scroll-padding-bottom: calc(3.5rem + env(safe-area-inset-bottom, 0px)); }');
    // the combined rules come after the banner-only rule and out-rank it, so on a phone the bar's clearance stays in
    expect(flat.indexOf('html:has(body > .consent-banner) {')).toBeLessThan(flat.indexOf('html:has(.tab-bar):has(body > .consent-banner)'));
    // no design stylesheet sets the property or the spacer (one owner, globals.css)
    for (const d of ['footy-record', 'stats-desk', 'club-archive', 'frame']) {
      const dcss = bfs.readFileSync(bpath.resolve(__dirname, '..', `src/styles/designs/${d}.css`), 'utf8');
      expect(dcss).not.toContain('--consent-banner-h');
    }
    // the banner publishes its height while shown, follows resizes, and removes the property when it goes
    const banner = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/ConsentBanner.tsx'), 'utf8');
    expect(banner).toContain("root.style.setProperty('--consent-banner-h', `${Math.ceil(el.getBoundingClientRect().height)}px`)");
    expect(banner).toContain('new ResizeObserver(publish)');
    expect(banner).toContain("root.style.removeProperty('--consent-banner-h');");
    expect(banner).toContain('if (answered || !el) return undefined;');
    expect(banner).toContain('}, [answered]);');
    expect(banner).toContain('<aside ref={ref} className="consent-banner" role="region" aria-label="Cookies">');
  });

  it('ISSUE-406 (cycle 24 Dec 2026, amendment C4): Classic light accent, win and draw meet 4.5:1 on all four surfaces; Classic fields get a 3:1 border and a 4.5:1 placeholder; no new root token', () => {
    const css = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/styles/globals.css'), 'utf8').replace(/\r\n/g, '\n');
    const lightRoot = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
    const tok = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6});`).exec(lightRoot)?.[1];
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (h: string) => { const [r, g, b] = hex(h).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a: string, b: string) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const surfaces = ['--bg', '--bg-subtle', '--bg-raised', '--bg-hover'].map((n) => tok(n) as string);
    expect(tok('--accent')).toBe('#715511');
    expect(tok('--focus')).toBe('#715511');
    expect(tok('--win')).toBe('#3a6331');
    expect(tok('--draw')).toBe('#6e5616');
    expect(tok('--loss')).toBe('#9a3a2d');
    for (const name of ['--accent', '--win', '--loss', '--draw']) {
      for (const bg of surfaces) expect(ratio(tok(name) as string, bg), `${name} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio(tok('--accent') as string, tok('--accent-subtle') as string), 'badge').toBeGreaterThanOrEqual(4.5);
    // the field border: --border-strong mixed 35 % towards --text, at least 3:1 on every light surface (light is the tighter theme)
    const mix = (a: string, b: string, p: number) => `#${hex(a).map((x, i) => Math.round(x * (1 - p) + hex(b)[i] * p).toString(16).padStart(2, '0')).join('')}`;
    const edge = mix(tok('--border-strong') as string, tok('--text') as string, 0.35);
    for (const bg of surfaces) expect(ratio(edge, bg), `field border on ${bg}`).toBeGreaterThanOrEqual(3);
    const flat = css.replace(/\s+/g, ' ');
    expect(flat).toContain("input:is([type='text'], [type='search'], [type='number']), select { border-color: color-mix(in srgb, var(--border-strong), var(--text) var(--ds-field-edge-mix, 35%)); }");
    // RECORDED SUPERSESSION (AFLDB-ISSUE-406, cycle 24 Dec 2026 (b)): E2 adds date inputs, E3 the 24 px minimum height
    expect(flat).toContain(":where(input:not([type]), input[type='email'], input[type='password'], input[type='date'], textarea):where(:not(.ds-root *)) { min-height: 24px; color: var(--text); background-color: var(--bg-raised); border: 1px solid color-mix(in srgb, var(--border-strong), var(--text) 35%); }");
    expect(flat).toContain(':where(input, textarea)::placeholder { color: var(--text-faint); opacity: 1; }');
    // the focused field border still wins: it comes after the new rules at the same or higher specificity
    expect(flat.indexOf('input:focus-visible, select:focus-visible { border-color: var(--focus); }')).toBeGreaterThan(flat.indexOf(':where(input, textarea)::placeholder { color: var(--text-faint); opacity: 1; }'));
    // the edge rule sits after the Classic field rule it overrides (same specificity, later wins)
    expect(flat.indexOf("input:is([type='text'], [type='search'], [type='number']), select { border-color")).toBeGreaterThan(flat.indexOf("input[type='text'], input[type='search'], input[type='number'], select {"));
    // C4g: the two staff fields the edge rule could not reach
    expect(flat).toMatch(/\.audit-filters input\[type='date'\] \{[^}]*border: 1px solid color-mix\(in srgb, var\(--border-strong\), var\(--text\) 35%\);/);
    const links = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/app/admin/player-links/page.tsx'), 'utf8');
    const search = links.slice(links.indexOf('type="search"'), links.indexOf('/>', links.indexOf('type="search"')));
    expect(search).toContain('placeholder=');
    expect(search).not.toMatch(/\bborder:/);
    // C4h: the admin settings placeholder preview takes the same edge
    const settings = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/app/admin/settings/SearchPlaceholderSettings.tsx'), 'utf8');
    const preview = settings.slice(settings.indexOf('readOnly'), settings.indexOf('/>', settings.indexOf('readOnly')));
    expect(preview).toContain('placeholder=');
    expect(preview).not.toMatch(/\bborder:/);
    // E1 (cycle 24 Dec 2026 (b)): the two AFL API adjudication note boxes take it too
    const adjudication = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/app/admin/player-links/afl-api/AflApiAdjudicationForm.tsx'), 'utf8');
    const notes = adjudication.split('<textarea').slice(1).map((part) => part.slice(0, part.indexOf('/>')));
    expect(notes).toHaveLength(2);
    for (const note of notes) {
      expect(note).toContain('name="note"');
      expect(note).not.toMatch(/\bborder:/);
    }
    // no new root token (the designs' token-completeness contract is unchanged)
    expect(css).not.toContain('--field-border');
  });

  it('ISSUE-406 (cycle 24 Dec 2026, amendment D): Footy Record draw and the reused Classic fields inside Footy Record and Stats Desk meet their ratios; only one design token added', () => {
    const read = (f: string) => bfs.readFileSync(bpath.resolve(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (h: string) => { const [r, g, b] = hex(h).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a: string, b: string) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const mix = (a: string, b: string, p: number) => `#${hex(a).map((x, i) => Math.round(x * (1 - p) + hex(b)[i] * p).toString(16).padStart(2, '0')).join('')}`;
    // the first block of each file is the light wrapper; the system-dark block is the first inside the prefers-color-scheme media rule
    const block = (css: string, at: number) => css.slice(at, css.indexOf('}', at));
    const tok = (b: string, name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6})`).exec(b)?.[1] as string;
    const fr = read('src/styles/designs/footy-record.css');
    const frLight = block(fr, fr.indexOf('{'));
    expect(fr.match(/--draw:\s+#805e0f;/g)?.length, 'both Footy Record light blocks').toBe(2);
    expect(fr).not.toMatch(/--draw:\s+#8a6410/);
    for (const bg of ['--bg', '--bg-subtle', '--bg-hover']) expect(ratio(tok(frLight, '--draw'), tok(frLight, bg)), `FR draw on ${bg}`).toBeGreaterThanOrEqual(4.5);
    const sd = read('src/styles/designs/stats-desk.css');
    expect(sd.match(/--ds-field-edge-mix:\s*45%;/g)?.length, 'both Stats Desk light blocks').toBe(2);
    for (const design of ['footy-record', 'club-archive', 'frame']) expect(read(`src/styles/designs/${design}.css`)).not.toContain('--ds-field-edge-mix');
    const sdLight = block(sd, sd.indexOf('{'));
    const sdDarkAt = sd.indexOf('{', sd.indexOf('@media (prefers-color-scheme: dark)') + 40);
    const sdDark = block(sd, sdDarkAt);
    const edgeLight = mix(tok(sdLight, '--border-strong'), tok(sdLight, '--text'), 0.45);
    const edgeDark = mix(tok(sdDark, '--border-strong'), tok(sdDark, '--text'), 0.45);
    for (const bg of ['--bg', '--bg-subtle', '--bg-raised']) {
      expect(ratio(edgeLight, tok(sdLight, bg)), `SD light edge on ${bg}`).toBeGreaterThanOrEqual(3);
      expect(ratio(edgeDark, tok(sdDark, bg)), `SD dark edge on ${bg}`).toBeGreaterThanOrEqual(3);
    }
    // D2c: the design's own rule for the reused selects takes the same edge (it outranks the globals.css rule)
    const reusedSelect = /\.ds-reused select \{([^}]*)\}/.exec(sd)?.[1] ?? '';
    expect(reusedSelect).toMatch(/border: 1px solid color-mix\(in srgb, var\(--border-strong\), var\(--text\) var\(--ds-field-edge-mix, 45%\)\);/);
    // the placeholder token each design's reused fields now read, on their fill (--bg-raised)
    for (const b of [frLight, sdLight, sdDark]) expect(ratio(tok(b, '--text-faint'), tok(b, '--bg-raised'))).toBeGreaterThanOrEqual(4.5);
  });

  it('ISSUE-406 J2 (owner, 24 Dec 2026): the focus ring of the Footy Record section bar controls is drawn wholly inside the bar, clear of the text, at 3:1 or more', () => {
    const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a: string, b: string) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    // the shared ring every design draws: 3px wide, outside the control unless a longer selector says otherwise
    const frame: Record<string, string> = {};
    parseCss(sdRead('src/styles/designs/frame.css')).walkRules((rule) => {
      if (rule.selector.trim() === '.site-design.ds-root[data-site-design] :focus-visible') rule.each((c) => { if (c.type === 'decl') frame[c.prop] = c.value; });
    });
    const ringWidth = Number(/^(\d+)px solid var\(--focus\)$/.exec(frame.outline)?.[1]);
    expect(ringWidth).toBe(3);
    const fr = sdRead('src/styles/designs/footy-record.css');
    const scope = '.site-design.ds-root.ds-footy-record[data-site-design="footy-record"] ';
    const declsOf = (selector: string) => {
      const decls: Record<string, string> = {};
      parseCss(fr).walkRules((rule) => {
        if (!rule.selectors.map((s) => s.trim().replace(/\s+/g, ' ')).includes(scope + selector)) return;
        rule.each((c) => { if (c.type === 'decl') decls[c.prop] = c.value; });
      });
      return decls;
    };
    // The controls are as tall as the bar, so any part of the ring outside them falls on the page (1.28:1 in light).
    for (const selector of ['.ds-fr-more-button', '.ds-fr-bar > ul > li > a']) {
      const d = declsOf(selector);
      const inset = -parseFloat(d['outline-offset'] ?? frame['outline-offset']);
      expect(inset, `${selector}: the ring's outer edge is inside the control`).toBeGreaterThanOrEqual(ringWidth);
      expect(parseFloat(d['padding-inline'] ?? '0'), `${selector}: the ring's sides clear the text`).toBeGreaterThan(inset);
      expect(parseFloat(d['margin-inline'] ?? '0'), `${selector}: the added padding moves nothing`).toBe(-parseFloat(d['padding-inline'] ?? '0'));
    }
    // the open panel's links have room for the shared ring and keep it
    expect(declsOf('.ds-fr-more-panel a')).not.toHaveProperty('outline-offset');
    const tokens = (name: string) => [...fr.matchAll(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'g'))].map((m) => m[1]);
    const ink = tokens('--ds-fr-bar-bg'); const ring = tokens('--ds-fr-bar-focus');
    expect([ink.length, ring.length]).toEqual([3, 3]); // light, system dark, chosen dark
    ink.forEach((bg, i) => expect(ratio(ring[i], bg), `ring on ${bg}`).toBeGreaterThanOrEqual(3));
  });

  it('ISSUE-406 (rev-406 MED-1): a .grid-panels item may shrink to its track, so a wide table scrolls in its own frame and not the page', () => {
    const css = sdRead('src/styles/globals.css');
    const hits: Rule[] = [];
    parseCss(css).walkRules((rule) => { if (rule.selectors.some((s) => s.trim() === '.grid-panels > *')) hits.push(rule); });
    expect(hits).toHaveLength(1);
    expect(hits[0].parent?.type, 'at every width, not inside a media query').toBe('root');
    expect(hits[0].nodes.map((n) => n.toString())).toEqual(['min-width: 0']);
    // no later Classic or design rule gives the items a minimum width back
    for (const f of ['globals.css', 'layouts.css', 'themes.css', ...['frame', 'footy-record', 'stats-desk', 'club-archive'].map((d) => `designs/${d}.css`)]) {
      parseCss(sdRead(`src/styles/${f}`)).walkRules(/\.grid-panels\s*>/, (rule) => {
        rule.walkDecls('min-width', (d) => { expect(d.value, `${f} ${rule.selector}`).toBe('0'); });
      });
    }
    // what depends on it: the season page's panels hold tables and do not carry the older opt-in class
    expect(sdRead('src/app/seasons/[year]/page.tsx')).toContain('<div className="grid grid-panels">');
  });

  it('ISSUE-406 (rev-406 LOW-1): a disabled Classic field looks disabled and stays readable, light and dark; design roots are left alone', () => {
    const css = sdRead('src/styles/globals.css');
    const root = parseCss(css);
    const rules: Rule[] = [];
    root.walkRules((rule) => { if (/(?:select|textarea|input\S*)\)?:disabled/.test(rule.selector)) rules.push(rule); });
    expect(rules).toHaveLength(1);
    const selector = rules[0].selector.replace(/\s+/g, ' ');
    // the whole group: every type the two enabled rules above it name, drop-down lists, text areas and untyped inputs
    for (const part of [':not([type])', "[type='text']", "[type='search']", "[type='number']", "[type='email']", "[type='password']", "[type='date']", ' select,', ' textarea)']) expect(selector).toContain(part);
    expect(selector).toMatch(/:disabled:where\(:not\(\.ds-root \*\)\)$/);
    const decls = Object.fromEntries(rules[0].nodes.flatMap((n) => (n.type === 'decl' ? [[n.prop, n.value]] : [])));
    expect(decls).toEqual({ color: 'var(--text-muted)', 'background-color': 'var(--bg-hover)', 'border-style': 'dashed', opacity: '1', cursor: 'not-allowed' });
    // readable: the text and any placeholder, on the disabled fill, in light, system dark and chosen dark
    const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a: string, b: string) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const tokens = (name: string) => [...css.matchAll(new RegExp(`^\\s*${name}:\\s*(#[0-9a-f]{6})`, 'gm'))].map((m) => m[1]);
    const fill = tokens('--bg-hover');
    expect(fill).toHaveLength(3);
    for (const name of ['--text-muted', '--text-faint']) {
      const text = tokens(name);
      expect(text).toHaveLength(3);
      fill.forEach((bg, i) => expect(ratio(text[i], bg), `${name} on ${bg}`).toBeGreaterThanOrEqual(4.5));
    }
  });

  it('ISSUE-406 (rev-406 LOW-2): an /admin/content image slot and the button rows fit a phone', () => {
    const slot = (value: { src: string; alt: string; width: number; height: number } | null) => sdRenderToStaticMarkup(createElement(ContentImageField, {
      label: 'Wide shot', value, options: [{ src: '/img/a-long-file-name-for-a-screenshot.webp', width: 2400, height: 1350, kind: 'shipped' as const }], optional: true, onChange: () => {}, onUploaded: () => {},
    }));
    const html = slot(null);
    const styleOf = (tag: RegExp) => /style="([^"]*)"/.exec(tag.exec(html)?.[0] ?? '')?.[1] ?? '';
    expect(styleOf(/<fieldset[^>]*>/), 'a fieldset is otherwise as wide as its content').toContain('min-width:0');
    expect(html, 'picture and fields wrap').toMatch(/<div style="display:flex;flex-wrap:wrap;[^"]*">/);
    expect(html).toContain('<div style="flex:1 1 10rem;min-width:0">');
    expect(styleOf(/<input[^>]*type="file"[^>]*>/)).toContain('max-width:100%');
    // RECORDED SUPERSESSION (AFLDB-ISSUE-406, cycle 26 Dec 2026): the id was the label ("Wide shot-alt"), which four "Card image"
    // slots shared; it is now unique, and the upload box has a name.
    expect(html).toMatch(/<label for="([^"]+-alt)">Alternative text<\/label><input id="\1"/);
    expect(html).toMatch(/<input type="file"[^>]* aria-label="Wide shot — upload a new image"/);
    expect(styleOf(/<input[^>]*id="[^"]+-alt"[^>]*>/)).toContain('max-width:100%');
    expect(html).toMatch(/<input[^>]*id="[^"]+-alt"[^>]* disabled=""/); // the empty slot's box: the LOW-1 look at rest
    // no column of the editor asks for more than a 320 px phone gives (288 px inside the gutters) unless capped at 100%
    for (const m of sdRead('src/app/admin/content/ContentEditor.tsx').matchAll(/minmax\((\d+)rem,/g)) expect(Number(m[1]) * 16).toBeLessThanOrEqual(256);
    for (const file of ['ContentEditor', 'PublishPanel']) {
      const row = /<div style=\{\{([^}]*)\}\}>\s*<button className="btn[^"]*" type="submit"/.exec(sdRead(`src/app/admin/content/${file}.tsx`))?.[1] ?? '';
      expect(row, `${file} button row`).toContain("flexWrap: 'wrap'");
    }
  });

  it('ISSUE-406 J1 (owner, 24 Dec 2026): the resting sort arrow is at least 3:1 on every surface of all four designs, and each sort state has its own glyph', () => {
    const head = (active: boolean, direction: 'asc' | 'desc') => sdRenderToStaticMarkup(createElement(SdSortableHeader, { label: 'Games', active, direction, onClick: () => {} }));
    const arrow = (html: string) => /<span class="sort-indicator" aria-hidden="true" style="opacity:([\d.]+)">([^<]+)<\/span>/.exec(html)!.slice(1);
    const resting = head(false, 'asc');
    expect(arrow(resting)[1]).toBe('\u2195');
    expect(arrow(head(true, 'asc'))).toEqual(['1', '\u2191']);
    expect(arrow(head(true, 'desc'))).toEqual(['1', '\u2193']);
    expect([resting, head(true, 'asc'), head(true, 'desc')].map((h) => /aria-sort="(\w+)"/.exec(h)?.[1])).toEqual(['none', 'ascending', 'descending']);
    // a column that does not sort has neither arrow nor control
    const table = sdRenderToStaticMarkup(createElement(SdSortableTable<'a' | 'b'>, { columns: [{ key: 'a', label: 'A', sortType: 'text' }, { key: 'b', label: 'B', sortType: 'text', sortable: false }], items: [] }));
    expect(table.match(/sort-indicator/g)).toHaveLength(1);
    expect(table).toContain('<th scope="col">B</th>');
    // contrast of the faded arrow: the heading's colour token over each surface token, in every token block of each design
    const opacity = Number(arrow(resting)[0]);
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (c: number[]) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    for (const [file, headingToken] of [['globals.css', '--text-faint'], ['designs/footy-record.css', '--text'], ['designs/stats-desk.css', '--text-muted'], ['designs/club-archive.css', '--text-muted']]) {
      const root = parseCss(sdRead(`src/styles/${file}`));
      const headings: string[] = [];
      let blocks = 0;
      root.walkRules((rule) => {
        const d = Object.fromEntries(rule.nodes.flatMap((n) => (n.type === 'decl' ? [[n.prop, n.value]] : [])));
        if (/(?:^|\s)thead th$/.test(rule.selector) && d.color) headings.push(d.color);
        if (!d['--bg'] || !d[headingToken]) return;
        blocks += 1;
        for (const surface of ['--bg', '--bg-subtle', '--bg-raised', '--bg-hover']) {
          const under = rgb(d[surface]);
          const seen = lum(rgb(d[headingToken]).map((v, i) => v * opacity + under[i] * (1 - opacity)));
          const bg = lum(under);
          expect((Math.max(seen, bg) + 0.05) / (Math.min(seen, bg) + 0.05), `${file} ${rule.selector} arrow on ${surface}`).toBeGreaterThanOrEqual(3);
        }
      });
      expect(blocks, `${file}: light, system dark and chosen dark`).toBeGreaterThanOrEqual(3);
      expect(new Set(headings), `${file}: the colour the headings use`).toEqual(new Set([`var(${headingToken})`]));
    }
  });

  const sdListFiles = (dir: string): string[] =>
    (sfs.readdirSync(spath.join(SD_ROOT, dir), { recursive: true }) as string[]).map((f) => `${dir}/${f.replace(/\\/g, '/')}`);

  it('ISSUE-406 (cycle 26 Dec 2026, G4d): an action column (`sortType: "none"`) has a plain, named heading, never an unnamed sort button', () => {
    const table = sdRenderToStaticMarkup(createElement(SdSortableTable<'a' | 'b'>, { columns: [{ key: 'a', label: 'A', sortType: 'text' }, { key: 'b', label: 'B', sortType: 'none' }], items: [] }));
    expect(table.match(/class="sort-control"/g)).toHaveLength(1);
    expect(table).toContain('<th scope="col">B</th>');
    // no caller gives a sortable heading an empty label, and no header cell is empty and unnamed
    const files = sdListFiles('src').filter((f) => f.endsWith('.tsx'));
    expect(files.length).toBeGreaterThan(300);
    for (const file of files) {
      const source = sdRead(file);
      expect(source, `${file}: empty column label`).not.toMatch(/\{ key: '[^']+', label: ''/);
      expect(source, `${file}: empty header cell with no name`).not.toMatch(/<th scope="col"\s*(?:\/>|><\/th>)/);
      expect(source, `${file}: header cell with no scope`).not.toMatch(/<th>/);
    }
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G4a, G4f): draft category tabs are links, so neither the current tab\'s count nor an empty tab is faded', () => {
    const rules: Record<string, Record<string, string>> = {};
    parseCss(sdRead('src/styles/globals.css')).walkRules((rule) => {
      if (rule.selector.startsWith('.draft-tab')) rules[rule.selector] = Object.fromEntries(rule.nodes.flatMap((n) => (n.type === 'decl' ? [[n.prop, n.value]] : [])));
    });
    expect(rules['.draft-tab.is-empty']).toEqual({ color: 'var(--text-faint)' });
    expect(rules[".draft-tab[aria-current='page'] .count"]).toEqual({ color: 'inherit' });
    for (const [selector, d] of Object.entries(rules)) expect(d.opacity, selector).toBeUndefined();
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G4b, SC 2.5.8): after-the-siren player names above linked notes are 24 px targets', () => {
    const page = sdRead('src/app/records/after-the-siren/page.tsx');
    expect(page).toMatch(/NAME_TARGET = \{ display: 'inline-block', lineHeight: '24px' \}/);
    expect(page.match(/<Link href=\{playerPath\(r\.slug, r\.playerId\)\} style=\{NAME_TARGET\}>/g)).toHaveLength(2);
    const desk = /\[data-ds-page="records-after-siren"\] \.ds-table th\[scope="row"\] > a \{([^}]*)\}/.exec(sdRead('src/styles/designs/stats-desk.css'))?.[1] ?? '';
    expect(desk).toMatch(/display: inline-block;\s*line-height: 24px;/);
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G6, SC 1.4.11): the Stats Desk form fields have the 3:1 field edge', () => {
    const fields = /\.ds-p5-form select \{([^}]*)\}/.exec(sdRead('src/styles/designs/stats-desk.css'))?.[1] ?? '';
    expect(fields).toMatch(/border: 1px solid color-mix\(in srgb, var\(--border-strong\), var\(--text\) var\(--ds-field-edge-mix, 45%\)\);/);
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G7, SC 1.4.10): long names in an admin key/value list wrap instead of widening the page', () => {
    expect(sdRead('src/styles/globals.css')).toMatch(/^\.audit-kv dd \{ overflow-wrap: anywhere; \}/m);
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G5, SC 1.4.10): the table scroller contains the hidden headings it holds', () => {
    const rule = (selector: string) => new RegExp(`^${selector.replace('.', '\\.')} \\{([^}]*)\\}`, 'm').exec(sdRead('src/styles/globals.css'))?.[1] ?? '';
    expect(rule('.visually-hidden')).toMatch(/position:\s*absolute/);
    expect(rule('.table-wrap')).toMatch(/overflow-x:\s*auto/);
    expect(rule('.table-wrap')).toMatch(/position:\s*relative/);
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G4e, SC 2.1.1): a table in a sideways scroller that holds no control is itself a named Tab stop', () => {
    // Not wide enough to scroll at 320 px, or repeated once per audit entry.
    const narrow = new Set(['src/components/CoachCareerRecord.tsx', 'src/components/CoachHeadToHead.tsx', 'src/app/admin/audit/ValueDiff.tsx']);
    const wrap = '<div className="table-wrap">';
    const missing: string[] = [];
    for (const file of [...sdListFiles('src/app'), ...sdListFiles('src/components').filter((f) => !f.includes('/site-design/'))].filter((f) => f.endsWith('.tsx') && !narrow.has(f))) {
      const source = sdRead(file);
      for (let at = source.indexOf(wrap); at >= 0; at = source.indexOf(wrap, at + 1)) {
        const table = source.slice(at + wrap.length, source.indexOf('</table>', at));
        if (table.includes('className="table-wrap"') || !table.includes('<table')) continue;
        // a component (a link, a form control, a sortable table) may take focus itself; only a table with none is certain not to
        if (!/<(?:a|button|input|select|textarea|summary|[A-Z]\w*)\b/.test(table.replace(/<Fragment\b/g, ''))) missing.push(`${file}:${source.slice(0, at).split('\n').length}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G2): the suggestion chosen with the arrow keys has a --focus outline, not a fill alone, in the search box and the player picker', () => {
    for (const file of ['src/components/SearchBox.tsx', 'src/components/PlayerPicker.tsx']) {
      expect(sdRead(file), file).toMatch(/outline: (?:active === i|i === active) \? '2px solid var\(--focus\)' : undefined,\s+outlineOffset: '-2px',/);
    }
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G3): no component colours text or a fill with a fixed fallback or white on an undefined token', () => {
    const tokens = new Set([...sdRead('src/styles/globals.css').matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((m) => m[1]));
    expect(tokens.has('--loss')).toBe(true);
    for (const file of sdListFiles('src/app/admin').filter((f) => f.endsWith('.tsx'))) {
      const source = sdRead(file);
      for (const m of source.matchAll(/(?:color|background): 'var\((--[a-z0-9-]+),[^']*'/g)) expect(tokens.has(m[1]), `${file}: ${m[0]}`).toBe(true);
      expect(source, `${file}: white text on an undefined fill`).not.toMatch(/background: 'var\(--color-warn\)'/);
    }
  });

  it('ISSUE-406 (cycle 26 Dec 2026, G1): the admin Resolve dialog moves focus in, keeps Tab inside, closes on Escape and gives focus back', () => {
    const source = sdRead('src/app/admin/player-links/ResolvePanel.tsx');
    expect(source).toContain('ref={panelRef}');
    expect(source).toMatch(/document\.addEventListener\('keydown', onKey\);\s+focusables\(\)\[0\]\?\.focus\(\);/);
    expect(source).toContain("event.key === 'Escape' && !event.defaultPrevented");
    expect(source).toMatch(/if \(event\.shiftKey && \(outside \|\| active === items\[0\]\)\)/);
    expect(source).toMatch(/openerRef\.current = trigger;/);
    expect(source).toMatch(/openerRef\.current\?\.isConnected \? openerRef\.current : null/);
    // the picker's Escape closes its own list first
    expect(sdRead('src/components/PlayerPicker.tsx')).toMatch(/'Escape'\) \{\s+event\.preventDefault\(\);/);
  });

  it('ISSUE-406 (cycle 26 Dec 2026): a form result shown after an action has a status or alert role (SC 4.1.3)', () => {
    const files = [...sdListFiles('src/app/admin'), ...sdListFiles('src/components'), ...sdListFiles('src/app/beta')].filter((f) => f.endsWith('.tsx'));
    let checked = 0;
    for (const file of files) {
      for (const m of sdRead(file).matchAll(/\{(\w*[sS]tate|feedback|revokeState)\.(message|error|warning) && \(?\s*(<(?:p|span|div)\b[^>]*>)/g)) {
        checked += 1;
        expect(m[3], `${file}: ${m[1]}.${m[2]}`).toMatch(m[2] === 'message' ? /role="(?:status|alert)"/ : /role="alert"/);
      }
    }
    expect(checked).toBeGreaterThan(60);
  });

  it('ISSUE-406 Classic scope: edge rule only, header as the one sticky bar, admin shell and design root excluded; run from TabBar (Classic chrome) without a new element', () => {
    expect(CLASSIC_FOCUS_SCOPE).toEqual({
      within: 'body',
      exclude: '.admin-shell, .ds-root',
      region: '.table-wrap:not(.players-pin)',
      pastFixedBars: false,
      fixedBarEdges: true,
      stickyBars: '.site-header',
      // RECORDED SUPERSESSION (AFLDB-ISSUE-406, cycle 24 Dec 2026): the Classic scope gains `strips`, the home
      // `.try-chips` scroller (see the revealInStrip case below); every other field is unchanged
      strips: '.try-chips',
      viewportEdges: true, // amendment C3, the same cycle
    });
    // the other scopes set none of the new fields: their behaviour is unchanged
    for (const scope of [DESIGN_FOCUS_SCOPE, PLAYERS_PIN_FOCUS_SCOPE, ADMIN_FOCUS_SCOPE]) {
      expect(scope).not.toHaveProperty('exclude');
      expect(scope).not.toHaveProperty('stickyBars');
      expect(scope).not.toHaveProperty('strips');
    }
    expect(PLAYERS_PIN_FOCUS_SCOPE).not.toHaveProperty('viewportEdges');
    expect(ADMIN_FOCUS_SCOPE).not.toHaveProperty('viewportEdges');
    // review RA24-04: a scope that leaves these fields out gets neither rule, so the hook must default both to off
    const hookDefaults = bfs.readFileSync(
      bpath.resolve(__dirname, '..', 'src/components/site-design/primitives/PinnedFocusReveal.tsx'), 'utf8',
    );
    expect(hookDefaults).toMatch(/const \{[^}]*\bfixedBarEdges = false\b[^}]*\} = scope;/);
    expect(hookDefaults).toMatch(/const \{[^}]*\bviewportEdges = false\b[^}]*\} = scope;/);
    const hook = bfs.readFileSync(
      bpath.resolve(__dirname, '..', 'src/components/site-design/primitives/PinnedFocusReveal.tsx'), 'utf8',
    );
    // the exclusion is tested before the keyboard test and the scheduled reveal. RECORDED SUPERSESSION (review RA-10,
    // amendment A4): the test is now the exported `inFocusScope`, pinned by behaviour in its own case below
    expect(hook).toContain('!inFocusScope(target, within, exclude)) return;');
    expect(hook.indexOf('!inFocusScope(target, within, exclude)) return;')).toBeLessThan(hook.indexOf('isKeyboardFocus(target, performance.now()'));
    expect(hook.indexOf('!inFocusScope(target, within, exclude)) return;')).toBeLessThan(hook.indexOf('requestAnimationFrame(() =>'));
    // used once, in the TabBar component (Classic chrome: the root layout's Classic body and the staff-path frame)
    const nav = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/SiteNav.tsx'), 'utf8');
    expect(nav.match(/usePinnedFocusReveal\(CLASSIC_FOCUS_SCOPE\);/g)).toHaveLength(1);
    const tabBar = nav.slice(nav.indexOf('export function TabBar()'));
    expect(tabBar).toContain('usePinnedFocusReveal(CLASSIC_FOCUS_SCOPE);');
    const users: string[] = [];
    const walk = (dir: string) => {
      for (const entry of bfs.readdirSync(dir, { withFileTypes: true })) {
        const full = bpath.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx?$/.test(entry.name) && /usePinnedFocusReveal\(CLASSIC_FOCUS_SCOPE\)/.test(bfs.readFileSync(full, 'utf8'))) {
          users.push(bpath.relative(bpath.resolve(__dirname, '..'), full).split(bpath.sep).join('/'));
        }
      }
    };
    walk(bpath.resolve(__dirname, '..', 'src'));
    expect(users).toEqual(['src/components/SiteNav.tsx']);
    // a design's public frame never renders TabBar (Classic's `after`, staff paths only; the design shell draws its own
    // bars), so the Classic scope cannot run on a design page
    const frame = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/SiteFrame.tsx'), 'utf8');
    const designBranch = frame.slice(frame.indexOf('className={`site-design ds-root'));
    expect(designBranch).not.toContain('{after}');
    expect(designBranch).not.toContain('TabBar');
    expect(frame.slice(0, frame.indexOf('className={`site-design ds-root'))).toContain('{after}');
  });

  // ---- automated accessibility (axe-core, cycle 23 Dec 2026 (b)): the three Classic WCAG findings fixed in place ----
  it('axe Classic fixes: faint text meets 4.5:1 on the page colour, inline links are underlined (Classic main and footer only), the Career table region takes focus', () => {
    const css = sdRead('src/styles/globals.css');
    const root: Record<string, string> = {};
    parseCss(css).walkRules((rule) => {
      if (rule.parent?.type !== 'root' || rule.selector.trim() !== ':root') return;
      rule.each((child) => { if (child.type === 'decl') root[child.prop] = child.value; });
    });
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    // axe measured #746c61 on #e8e3d8 at 4.04:1 on 20 of 20 light pages (466 nodes)
    expect(root['--bg']).toBe('#e8e3d8');
    // RECORDED SUPERSESSION (review RA-08, amendment A4, cycle 23 Dec 2026 (b)): A1's #6a6257 passed on --bg and
    // --bg-raised only (4.23:1 on --bg-subtle, 3.96:1 on --bg-hover, where faint text also sits); now all four surfaces
    expect(root['--text-faint']).toBe('#61594f');
    for (const surface of ['--bg', '--bg-raised', '--bg-subtle', '--bg-hover']) {
      expect(ratio(root['--text-faint'], root[surface]), `light faint on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
    // the dark theme's faint token, in both dark blocks (system preference and stored choice), on the same four surfaces
    const darkBlocks: Record<string, string>[] = [];
    parseCss(css).walkRules((rule) => {
      const decls: Record<string, string> = {};
      rule.each((child) => { if (child.type === 'decl') decls[child.prop] = child.value; });
      if (decls['--text-faint'] && decls['--bg'] && decls['--bg'] !== root['--bg']) darkBlocks.push(decls);
    });
    expect(darkBlocks).toHaveLength(2);
    for (const dark of darkBlocks) {
      expect(dark['--text-faint']).toBe('#8a8780');
      for (const surface of ['--bg', '--bg-raised', '--bg-subtle', '--bg-hover']) {
        expect(ratio(dark['--text-faint'], dark[surface]), `dark faint on ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(lum(dark['--text-faint'])).toBeLessThan(lum(dark['--text-muted']));
    }
    // still lighter than muted text: the hierarchy faint < muted < text is kept
    expect(lum(root['--text-faint'])).toBeGreaterThan(lum(root['--text-muted']));
    const underline: string[] = [];
    parseCss(css).walkRules((rule) => {
      let deco = '';
      rule.each((child) => { if (child.type === 'decl' && child.prop === 'text-decoration') deco = child.value; });
      if (deco === 'underline' && rule.parent?.type === 'root') underline.push(...rule.selectors.map((s) => s.trim()));
    });
    // the new rule's four selectors, in one rule, next to the global link rules (`.meter-more a` predates it)
    // RECORDED SUPERSESSION (review RA-01, amendment A4): the paragraph selector leaves link-buttons (`.btn`: "View all N
    // matches", the not-found and error pages, admin primary buttons) to their own look
    const at = underline.indexOf('main:not(.ds-main) p a:not(.btn)');
    expect(at).toBeGreaterThan(0);
    expect(underline).not.toContain('main:not(.ds-main) p a');
    expect(underline.filter((s) => /\bp a\b/.test(s) && !s.endsWith(':not(.btn)'))).toEqual([]);
    expect(underline.slice(at - 1, at + 4)).toEqual([
      'a:hover',
      'main:not(.ds-main) p a:not(.btn)',
      'main:not(.ds-main) .ruled-list li a',
      'main:not(.ds-main) .breadcrumbs a',
      'body > .site-footer a',
    ]);
    expect(underline.filter((s) => !s.startsWith('main:not(.ds-main)') && s !== 'body > .site-footer a')).toEqual(['a:hover', '.meter-more a']);
    // a design page's main is `.ds-main` and its footer sits inside `.ds-root`, so none of these reach a design
    const frame = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/SiteFrame.tsx'), 'utf8');
    expect(frame).toContain('<main id="main" className="ds-main">');
    const profile = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/app/players/[slug]/page.tsx'), 'utf8');
    expect(profile).toContain('<CollapsibleTable title="Career & Biography">');
    expect(profile.slice(profile.indexOf('<CollapsibleTable title="Career & Biography">'))).toMatch(
      /^<CollapsibleTable title="Career & Biography">[\s\S]*?<div className="table-wrap" tabIndex=\{0\} role="region" aria-label="Career and biography">/,
    );
  });

  it('ISSUE-406 C5 (c24): admin tables with nothing focusable inside are keyboard scroll regions (SC 2.1.1), as the player career table', () => {
    const read = (f: string) => bfs.readFileSync(bpath.resolve(__dirname, '..', f), 'utf8');
    const dash = read('src/app/admin/page.tsx');
    const recent = dash.slice(dash.indexOf('<CollapsibleTable title="Last 15 events">'));
    expect(recent).toMatch(/^<CollapsibleTable title="Last 15 events">[\s\S]*?<div className="table-wrap" tabIndex=\{0\} role="region" aria-label="Recent activity">\s*<table>/);
    const audit = read('src/app/admin/audit/page.tsx');
    for (const [label, firstCols] of [['Audit events', 'Action'], ['Audit edits', 'Entity']] as const) {
      const at = audit.indexOf(`aria-label="${label}"`);
      expect(at).toBeGreaterThan(0);
      expect(audit.slice(at - 60, at)).toContain('<div className="table-wrap" tabIndex={0} role="region" ');
      const table = audit.slice(at, audit.indexOf('</table>', at));
      expect(table).toContain(`<th scope="col">${firstCols}</th>`);
      // the reason for the wrapper's own focus: nothing inside the table takes focus
      expect(table).not.toMatch(/<Link\b|<a\b|<button\b|href=/);
    }
    expect(audit.match(/<div className="table-wrap">/g) ?? []).toEqual([]);
  });

  it('axe A3 (Club Archive): the dark rule token clears 4.5:1 under --bg text (search submit and the other token fills); one token, both dark blocks; light unchanged', () => {
    const css = sdRead('src/styles/designs/club-archive.css');
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    // the token blocks that define --ds-ca-rule: light, dark (system preference), dark (stored choice)
    const blocks: { media: string | null; tokens: Record<string, string> }[] = [];
    parseCss(css).walkRules((rule) => {
      const tokens: Record<string, string> = {};
      rule.each((child) => { if (child.type === 'decl' && child.prop.startsWith('--')) tokens[child.prop] = child.value; });
      if (tokens['--ds-ca-rule'] === undefined) return;
      blocks.push({ media: rule.parent?.type === 'atrule' ? (rule.parent as { params: string }).params : null, tokens });
    });
    expect(blocks.map((b) => b.tokens['--ds-ca-rule'])).toEqual(['#2a2622', '#8f7f60', '#8f7f60']);
    for (const b of blocks.slice(1)) {
      // axe measured #181510 on #8a7a5c at 4.35:1 (search submit, dark, 1440 and 390)
      expect(b.tokens['--bg']).toBe('#181510');
      expect(ratio(b.tokens['--bg'], b.tokens['--ds-ca-rule'])).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio(blocks[0].tokens['--bg'], blocks[0].tokens['--ds-ca-rule'])).toBeGreaterThanOrEqual(4.5);
    // every rule that fills with the token sets --bg as its text colour (never --text, which a lighter fill would weaken)
    parseCss(css).walkRules((rule) => {
      const decl: Record<string, string> = {};
      rule.each((child) => { if (child.type === 'decl') decl[child.prop] = child.value; });
      if (decl.background !== 'var(--ds-ca-rule)' || decl.color === undefined) return;
      expect(decl.color, rule.selector).toBe('var(--bg)');
    });
  });

  it('axe A3 (tab bar): the "More" button names the sheet in aria-controls only while it is open (the sheet is rendered only then)', () => {
    const nav = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/SiteNav.tsx'), 'utf8');
    const tabBar = nav.slice(nav.indexOf('export function TabBar()'));
    expect(tabBar).toContain('aria-expanded={open}');
    expect(tabBar).toContain('aria-controls={open ? panelId : undefined}');
    expect(tabBar).not.toContain('aria-controls={panelId}');
    expect(tabBar).toMatch(/\{open && \([\s\S]*?id=\{panelId\}/);
  });

  it('F-502: a sort control keeps a visible focus ring although its inline `all: unset` resets outline (only outline is !important)', () => {
    const rules: { decls: Record<string, string>; important: string[] }[] = [];
    parseCss(sdRead('src/styles/globals.css')).walkRules((rule) => {
      if (!rule.selectors.map((s) => s.trim()).includes('.sort-control:focus-visible')) return;
      const decls: Record<string, string> = {};
      const important: string[] = [];
      rule.each((child) => {
        if (child.type !== 'decl') return;
        decls[child.prop] = child.value;
        if (child.important) important.push(child.prop);
      });
      rules.push({ decls, important });
    });
    expect(rules, 'exactly one Classic rule').toHaveLength(1);
    // same values as the global `:focus-visible` ring (2px solid var(--focus), offset 2px), beating the inline reset
    expect(rules[0].decls).toEqual({ outline: '2px solid var(--focus)', 'outline-offset': '2px' });
    expect(rules[0].important.sort()).toEqual(['outline', 'outline-offset']);
    const global = parseCss(sdRead('src/styles/globals.css'));
    let ring: Record<string, string> | null = null;
    global.walkRules((rule) => {
      if (rule.parent?.type !== 'root' || rule.selector.trim() !== ':focus-visible') return;
      ring = {};
      rule.each((child) => { if (child.type === 'decl') ring![child.prop] = child.value; });
    });
    expect(ring).toMatchObject({ outline: rules[0].decls.outline, 'outline-offset': rules[0].decls['outline-offset'] });
    // the inline reset that makes the rule necessary is still in the component (unfocused rendering is unchanged)
    const header = bfs.readFileSync(bpath.resolve(__dirname, '..', 'src/components/SortableHeader.tsx'), 'utf8');
    expect(header.match(/style=\{\{ all: 'unset', cursor: 'pointer', display: 'inline-flex' \}\}/g)).toHaveLength(2);
  });

  it('ISSUE-406: Classic page chrome never covers keyboard focus: root block-axis scroll-padding, anchors reconciled, no container padding, no smooth scroll', () => {
    type Found = { selector: string; decls: Record<string, string>; media: string | null };
    const rulesOf = (css: string): Found[] => {
      const found: Found[] = [];
      parseCss(css).walkRules((rule) => {
        const decls: Record<string, string> = {};
        rule.each((child) => { if (child.type === 'decl') decls[child.prop] = child.value; });
        const parent = rule.parent;
        const media = parent?.type === 'atrule' && (parent as AtRule).name.toLowerCase() === 'media' ? (parent as AtRule).params.replace(/\s+/g, ' ') : null;
        for (const selector of rule.selectors.map((s) => s.trim().replace(/\s+/g, ' '))) found.push({ selector, decls, media });
      });
      return found;
    };
    const globals = rulesOf(sdRead('src/styles/globals.css'));
    const padded = globals.filter((r) => Object.keys(r.decls).some((p) => p.startsWith('scroll-padding')));
    // Top: the root only, scoped to a page that renders the sticky Classic header, reusing the one anchor-offset token.
    const top = padded.filter((r) => r.decls['scroll-padding-top']);
    expect(top.map((r) => [r.selector, r.media, r.decls['scroll-padding-top']])).toEqual([['html:has(.site-header)', null, 'var(--anchor-offset)']]);
    // Bottom: only inside the 640px band where `.tab-bar` is fixed, and it clears the home-indicator inset.
    const bottom = padded.filter((r) => r.decls['scroll-padding-bottom']);
    // RECORDED SUPERSESSION (AFLDB-ISSUE-406, cycle 24 Dec 2026, review RA-11): three rules for the unanswered consent banner
    // join the two bar rules; each adds the banner's measured height (`--consent-banner-h`) and the bar rules are unchanged.
    expect(bottom.map((r) => `${r.selector} @ ${r.media}`).sort()).toEqual([
      'html:has(.ds-sd-tabs) @ (max-width: 760px)', // Stats Desk's bottom tabs (its own band), the only design with fixed chrome
      'html:has(.ds-sd-tabs):has(body > .consent-banner) @ (max-width: 760px)', // the same, plus the banner above them
      'html:has(.tab-bar) @ (max-width: 640px)', // Classic's tab bar
      'html:has(.tab-bar):has(body > .consent-banner) @ (max-width: 640px)', // the same, plus the banner above it
      'html:has(body > .consent-banner) @ null', // the banner alone (wider screens, designs without fixed chrome)
    ]);
    for (const r of bottom.filter((x) => !x.selector.includes('consent-banner'))) expect(r.decls['scroll-padding-bottom']).toMatch(/^calc\((3\.3125rem|3\.5rem) \+ env\(safe-area-inset-bottom, 0px\)\)$/);
    for (const r of bottom.filter((x) => x.selector.includes('consent-banner'))) expect(r.decls['scroll-padding-bottom']).toMatch(/^(var\(--consent-banner-h, 0px\)|calc\((3\.3125rem|3\.5rem) \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--consent-banner-h, 0px\)\))$/);
    // No other scroll-padding anywhere (a container's padding re-scrolls every Tab inside a pinned column, globals.css pinned-table note);
    // the three designs and the frame carry none, and the block axis is the only one used. The one container exception is the
    // admin rail (ISSUE-406 admin residual, its own test below): a bounded vertical list with no pinned column, padded on the
    // block axis only, at the sticky widths only.
    const containers = padded.filter((r) => !r.selector.startsWith('html:has('));
    expect(containers.map((r) => [r.selector, r.media, Object.keys(r.decls).filter((p) => p.startsWith('scroll-padding'))]))
      .toEqual([['.admin-nav', '(min-width: 901px)', ['scroll-padding-block']]]);
    expect([...new Set(padded.filter((r) => r.selector.startsWith('html:has(')).flatMap((r) => Object.keys(r.decls)).filter((p) => p.startsWith('scroll-padding')))].sort())
      .toEqual(['scroll-padding-bottom', 'scroll-padding-top']);
    for (const file of ['frame', 'footy-record', 'stats-desk', 'club-archive']) {
      expect(sdRead(`src/styles/designs/${file}.css`), `${file}.css has no scroll-padding`).not.toMatch(/scroll-padding/);
    }
    // Anchors are reconciled: padding ADDS to scroll-margin-top, so every Classic rule that offsets a target by --anchor-offset
    // is zeroed under the same `:has(.site-header)` scope, leaving the landing position (--anchor-offset below the top) unchanged.
    const offsetRules = globals.filter((r) => r.decls['scroll-margin-top'] === 'var(--anchor-offset)').map((r) => r.selector).sort();
    expect(offsetRules).toEqual(['.anchor', 'details.table-details']);
    const zeroed = globals.filter((r) => r.decls['scroll-margin-top'] === '0');
    expect(zeroed.map((r) => r.selector)).toEqual(['html:has(.site-header) :is(details.table-details, .anchor)']);
    expect(zeroed[0].media).toBeNull();
    // Reduced motion stays respected because nothing opts in to smooth scrolling.
    for (const file of ['globals.css', 'themes.css', 'layouts.css', 'designs/frame.css', 'designs/footy-record.css', 'designs/stats-desk.css', 'designs/club-archive.css']) {
      expect(rulesOf(sdRead(`src/styles/${file}`)).filter((r) => 'scroll-behavior' in r.decls), `${file} declares no scroll-behavior`).toEqual([]);
    }
    // The pinned column's own convention is untouched (horizontal, per control, no container padding).
    expect(globals.some((r) => r.decls['scroll-margin-inline-start'] === '9.5rem')).toBe(true);
  });

  // Measured on a loopback build (1440x800, 8 admin routes, Tab and Shift+Tab): the 1,127px sticky rail put focus wholly
  // below the viewport on 41 steps per engine, and in Firefox under the sticky header on 10. Bounding it removed both.
  it('ISSUE-406 admin residual: the sticky admin rail is bounded under the header and scrolls itself, admin-scoped, sticky widths only', () => {
    type Found = { selector: string; decls: Record<string, string>; media: string | null };
    const rulesOf = (css: string): Found[] => {
      const found: Found[] = [];
      parseCss(css).walkRules((rule) => {
        const decls: Record<string, string> = {};
        rule.each((child) => { if (child.type === 'decl') decls[child.prop] = child.value; });
        const parent = rule.parent;
        const media = parent?.type === 'atrule' && (parent as AtRule).name.toLowerCase() === 'media' ? (parent as AtRule).params.replace(/\s+/g, ' ') : null;
        for (const selector of rule.selectors.map((s) => s.trim().replace(/\s+/g, ' '))) found.push({ selector, decls, media });
      });
      return found;
    };
    const globals = rulesOf(sdRead('src/styles/globals.css'));
    const rail = globals.filter((r) => r.selector === '.admin-nav');
    // The rail is sticky under the header above 900px; at 900px and narrower it is a static disclosure above the page.
    expect(rail.filter((r) => r.media === null).map((r) => [r.decls.position, r.decls.top])).toEqual([['sticky', 'var(--header-h)']]);
    expect(rail.filter((r) => r.media === '(max-width: 900px)').map((r) => r.decls.position)).toEqual(['static']);
    // The bound: one rule, exactly the complementary (sticky) band, so the static disclosure is never clipped; the space
    // under the header; scrolling itself; padded so Firefox (which leaves a partly visible focused element where it is)
    // scrolls a link straddling the rail's edge fully into the rail. A scroll container clips its padding box, so it also
    // carries room for what its links draw outside themselves (review R2-D1): inline, the links' 0.5rem overhang plus the
    // 4px focus ring, where the current page's accent bar sits; on the block axis, the ring. The negative margins give that
    // room back, so the rail's controls stay where they were.
    const bounded = globals.filter((r) => 'max-height' in r.decls && /admin/.test(r.selector));
    expect(bounded).toEqual([{
      selector: '.admin-nav',
      media: '(min-width: 901px)',
      decls: {
        'max-height': 'calc(100vh - var(--header-h))',
        'overflow-y': 'auto',
        'overscroll-behavior': 'contain',
        'scroll-padding-block': '3rem',
        'padding-left': '0.75rem',
        'margin-left': '-0.75rem',
        'padding-block': '0.25rem',
        'margin-top': '-0.25rem',
      },
    }]);
    // The links' overhang the inline room is sized for: if it changes, the room above has to change with it.
    expect(globals.filter((r) => r.selector === '.admin-nav-group a').map((r) => [r.decls['margin-left'], r.decls.padding])).toEqual([['-0.5rem', '0.3rem 0.5rem']]);
    // Admin-scoped: every globals selector naming the rail is an `.admin-*` selector, and no design, theme or layout
    // stylesheet mentions it, so public pages and the three designs' own chrome are untouched.
    const naming = globals.filter((r) => /admin-nav/.test(r.selector));
    expect(naming.length).toBeGreaterThan(0);
    for (const r of naming) expect(r.selector, r.selector).toMatch(/^\.admin-(nav|shell)\b/);
    for (const file of ['themes.css', 'layouts.css', 'designs/frame.css', 'designs/footy-record.css', 'designs/stats-desk.css', 'designs/club-archive.css']) {
      expect(sdRead(`src/styles/${file}`), `${file} does not mention admin-nav`).not.toMatch(/admin-nav/);
    }
    // ...and the class is rendered only under src/app/admin/.
    const renderers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of bfs.readdirSync(dir, { withFileTypes: true })) {
        const full = bpath.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(tsx?|jsx?)$/.test(entry.name) && /['"`]admin-nav\b/.test(bfs.readFileSync(full, 'utf8'))) {
          renderers.push(bpath.relative(SD_ROOT, full).split(bpath.sep).join('/'));
        }
      }
    };
    walk(bpath.join(SD_ROOT, 'src'));
    expect(renderers.length).toBeGreaterThan(0);
    for (const file of renderers) expect(file).toMatch(/^src\/app\/admin\//);
  });
});
