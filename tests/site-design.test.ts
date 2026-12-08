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

// ---- BEGIN build resolver cases (tools/build/resolve-site-design.ts) ----
import * as bfs from 'node:fs';
import * as bos from 'node:os';
import * as bpath from 'node:path';

import config, { builtSiteDesign, isNextTypegenProcess } from '../next.config';
import {
  SITE_DESIGN_BUILD_RECORD,
  SiteDesignResolutionError,
  redactSecret,
  resolveSiteDesign,
  runResolver,
} from '../tools/build/resolve-site-design';

const ALL_READY = { classic: true, 'footy-record': true, 'stats-desk': true, 'club-archive': true };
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
    })).resolves.toEqual({ design: 'club-archive', source: 'env-unready' });
  });

  it('an unready env design without the switch is refused (anything but "1" is not the switch)', async () => {
    await expect(resolveSiteDesign({ env: { AFLDB_SITE_DESIGN: 'club-archive' }, readStored: neverRead }))
      .rejects.toThrow(/not ready to publish/);
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN: 'club-archive', AFLDB_SITE_DESIGN_ALLOW_UNREADY: 'true' }, readStored: neverRead,
    })).rejects.toThrow(/not ready to publish/);
  });

  it('the unready switch does not make a ready design env-unready', async () => {
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN: 'classic', AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' }, readStored: neverRead,
    })).resolves.toEqual({ design: 'classic', source: 'env' });
  });

  it('an unready STORED selection is refused, with or without the switch', async () => {
    await expect(resolveSiteDesign({ env: {}, readStored: stored('stats-desk') }))
      .rejects.toThrow(/not ready to publish/);
    await expect(resolveSiteDesign({
      env: { AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' }, readStored: stored('stats-desk'),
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
        cwd: dir, readStored: neverRead, stdout: (l) => out.push(l),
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
