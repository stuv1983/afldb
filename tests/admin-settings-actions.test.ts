import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { revalidatePath } from 'next/cache';
import { saveSiteDesign, saveSiteSettings } from '@/app/admin/settings/actions';
import { startSiteDesignPreview } from '@/app/admin/settings/preview-actions';
import { PREVIEW_COOKIE, PREVIEW_INSECURE_ORIGIN_MESSAGE } from '@/lib/site-design';
import { audit, requireCapability } from '@/lib/auth/session';
import { SETTING_KEYS } from '@/lib/site-settings';

// Populated by the `authSql.begin` mock below with every `(key, value)` pair
// `saveSiteSettings` writes, so tests can assert what was actually persisted
// rather than only that the transaction ran. Declared via `vi.hoisted` because
// `vi.mock` factories are hoisted above ordinary top-level declarations.
const insertedRows: { key: unknown; value: unknown }[] = vi.hoisted(() => []);

// `saveSiteDesign` talks to the pool directly (a SELECT of the previous
// selection, then one upsert), so the pool mock is a tagged-template function
// as well as carrying `begin`. Every statement is recorded with its values.
const designPool = vi.hoisted(() => ({
  selects: [] as unknown[][],
  upserts: [] as unknown[][],
  previousRows: [] as { key: string; value: unknown }[],
}));

// The readiness gate of saveSiteDesign (actions.ts) reads SITE_DESIGN_READINESS. The cases below set it per case
// (RA-02, 19 Dec 2026) instead of reading the live constant, so a design's P6 readiness commit cannot remove the
// refusal's only test, and a ready non-Classic design's save path is tested too. Every other export is the real one.
const designReadiness = vi.hoisted(() => ({} as Record<string, boolean>));
const ONLY_CLASSIC_READY = { classic: true, 'footy-record': false, 'stats-desk': false, 'club-archive': false };
vi.mock('@/lib/site-settings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/site-settings')>();
  Object.assign(designReadiness, actual.SITE_DESIGN_READINESS);
  return { ...actual, SITE_DESIGN_READINESS: designReadiness };
});

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/db/authClient', () => {
  const tag = vi.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
    if (/^\s*SELECT/i.test(strings.join('?'))) {
      designPool.selects.push(values);
      return designPool.previousRows;
    }
    designPool.upserts.push(values);
    return [];
  });
  return {
    authSql: Object.assign(tag, {
      begin: vi.fn().mockImplementation(async (cb) => {
        const tx = vi.fn((_strings: TemplateStringsArray, key: unknown, value: unknown) => {
          insertedRows.push({ key, value: typeof value === 'string' ? JSON.parse(value) : value });
          return Promise.resolve([]);
        });
        return cb(tx);
      }),
    }),
  };
});

vi.mock('@/lib/auth/session', () => ({
  // site.settings (super-admin-only) since AFLDB-ISSUE-158.
  requireCapability: vi.fn().mockResolvedValue({ id: 1, email: 'admin@example.com' }),
  audit: vi.fn().mockResolvedValue(undefined),
  sessionSecret: () => 'preview-action-test-secret-0123456789abcdef',
}));

// startSiteDesignPreview (AFLDB-ISSUE-388, PR #41 review): the request headers it judges the origin by, and every
// cookie or Draft Mode write it makes.
const previewRequest = vi.hoisted(() => ({
  headers: {} as Record<string, string>,
  cookiesSet: [] as { name: string; options: Record<string, unknown> }[],
  draftEnabled: 0,
}));
vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers(previewRequest.headers)),
  cookies: vi.fn(async () => ({
    set: (name: string, _value: string, options: Record<string, unknown>) => {
      previewRequest.cookiesSet.push({ name, options });
    },
  })),
  draftMode: vi.fn(async () => ({
    isEnabled: false,
    enable: () => { previewRequest.draftEnabled += 1; },
  })),
}));

describe('saveSiteSettings', () => {
  beforeEach(() => {
    insertedRows.length = 0;
    vi.mocked(revalidatePath).mockClear();
  });

  it('revalidates the entire site layout when settings are saved', async () => {
    const formData = new FormData();
    formData.set('frontendTheme', 'modern');

    await saveSiteSettings({}, formData);

    // The fix for AFLDB-ISSUE-077 requires that saving settings revalidates the entire app layout,
    // because frontendTheme affects the root layout which wraps every page on the site.
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it('persists a valid frontendLayout value and still revalidates exactly once', async () => {
    // AFLDB-ISSUE-173: frontendLayout goes through the same save transaction
    // and the same unconditional revalidation as every other setting — no
    // second cache-invalidation path is introduced for it.
    const formData = new FormData();
    formData.set('frontendLayout', 'sidebar');

    await saveSiteSettings({}, formData);

    expect(insertedRows).toContainEqual({ key: SETTING_KEYS.frontendLayout, value: 'sidebar' });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it('falls back an invalid submitted frontendLayout to classic rather than storing it', async () => {
    const formData = new FormData();
    formData.set('frontendLayout', 'not-a-real-layout');

    await saveSiteSettings({}, formData);

    expect(insertedRows).toContainEqual({ key: SETTING_KEYS.frontendLayout, value: 'classic' });
  });

  it('writes frontendTheme and frontendLayout independently in the same save', async () => {
    const formData = new FormData();
    formData.set('frontendTheme', 'modern');
    formData.set('frontendLayout', 'sidebar');

    await saveSiteSettings({}, formData);

    expect(insertedRows).toContainEqual({ key: SETTING_KEYS.frontendTheme, value: 'modern' });
    expect(insertedRows).toContainEqual({ key: SETTING_KEYS.frontendLayout, value: 'sidebar' });
  });

  it('saveSiteSettings never writes site.frontend_design', async () => {
    // AFLDB-ISSUE-388: the design selection has its own action on its own
    // form, so a stale Settings tab can never reset it. Even a payload that
    // names a design must not reach that key.
    const formData = new FormData();
    formData.set('frontendTheme', 'modern');
    formData.set('design', 'footy-record');
    formData.set('frontendDesign', 'stats-desk');

    await saveSiteSettings({}, formData);

    expect(insertedRows.map((row) => row.key)).not.toContain(SETTING_KEYS.frontendDesign);
    expect(insertedRows.map((row) => row.key)).not.toContain('site.frontend_design');
    expect(designPool.upserts).toEqual([]);
  });
});

describe('saveSiteDesign (AFLDB-ISSUE-388)', () => {
  beforeEach(() => {
    insertedRows.length = 0;
    designPool.selects.length = 0;
    designPool.upserts.length = 0;
    designPool.previousRows = [];
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(audit).mockClear();
    vi.mocked(requireCapability).mockClear();
    delete process.env.AFLDB_SITE_DESIGN_BUILT;
    Object.assign(designReadiness, ONLY_CLASSIC_READY);
  });

  afterEach(() => {
    delete process.env.AFLDB_SITE_DESIGN_BUILT;
  });

  it('the readiness fixture covers exactly the real designs', async () => {
    const actual = await vi.importActual<typeof import('@/lib/site-settings')>('@/lib/site-settings');
    expect(Object.keys(designReadiness).sort()).toEqual(Object.keys(actual.SITE_DESIGN_READINESS).sort());
    expect(actual.SITE_DESIGN_READINESS.classic).toBe(true);
  });

  it('saveSiteDesign refuses an unready design on a direct request and writes nothing', async () => {
    const formData = new FormData();
    formData.set('design', 'stats-desk');
    expect(designReadiness['stats-desk']).toBe(false);

    const result = await saveSiteDesign({}, formData);

    expect(result.error).toBeTruthy();
    expect(result.message).toBeUndefined();
    expect(designPool.upserts).toEqual([]);
    expect(designPool.selects).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('refuses design=garbage and an absent design, and writes nothing', async () => {
    const garbage = new FormData();
    garbage.set('design', 'garbage');
    const absent = new FormData();

    expect((await saveSiteDesign({}, garbage)).error).toBeTruthy();
    expect((await saveSiteDesign({}, absent)).error).toBeTruthy();

    expect(designPool.upserts).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
  });

  it('saves classic and audits { selected, previous, liveBuilt }', async () => {
    process.env.AFLDB_SITE_DESIGN_BUILT = 'footy-record';
    designPool.previousRows = [{ key: SETTING_KEYS.frontendDesign, value: '"stats-desk"' }];
    const formData = new FormData();
    formData.set('design', 'classic');

    const result = await saveSiteDesign({}, formData);

    expect(result.error).toBeUndefined();
    expect(result.message).toBe(
      'Saved as the design for the next release. The live site is unchanged until it is '
      + 'rebuilt and restarted through the release process.',
    );
    expect(designPool.selects).toEqual([[SETTING_KEYS.frontendDesign]]);
    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendDesign, '"classic"', 1]]);
    expect(audit).toHaveBeenCalledTimes(1);
    expect(audit).toHaveBeenCalledWith(
      'settings.design_selected',
      { selected: 'classic', previous: 'stats-desk', liveBuilt: 'footy-record' },
      { userId: 1, label: 'admin@example.com' },
    );
  });

  it('records previous as null when no selection was stored, and liveBuilt as classic when unset', async () => {
    const formData = new FormData();
    formData.set('design', 'classic');

    await saveSiteDesign({}, formData);

    expect(audit).toHaveBeenCalledWith(
      'settings.design_selected',
      { selected: 'classic', previous: null, liveBuilt: 'classic' },
      { userId: 1, label: 'admin@example.com' },
    );
  });

  it('saves a non-Classic design once it is marked ready, and audits it; nothing is revalidated (the live site is unchanged)', async () => {
    designReadiness['stats-desk'] = true;
    designPool.previousRows = [{ key: SETTING_KEYS.frontendDesign, value: '"classic"' }];
    const formData = new FormData();
    formData.set('design', 'stats-desk');

    const result = await saveSiteDesign({}, formData);

    expect(result.error).toBeUndefined();
    expect(requireCapability).toHaveBeenCalledWith('site.settings');
    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendDesign, '"stats-desk"', 1]]);
    expect(audit).toHaveBeenCalledWith(
      'settings.design_selected',
      { selected: 'stats-desk', previous: 'classic', liveBuilt: 'classic' },
      { userId: 1, label: 'admin@example.com' },
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('a ready design is still refused without the capability: nothing is read, written or audited', async () => {
    designReadiness['footy-record'] = true;
    vi.mocked(requireCapability).mockRejectedValueOnce(new Error('NEXT_REDIRECT'));
    const formData = new FormData();
    formData.set('design', 'footy-record');

    await expect(saveSiteDesign({}, formData)).rejects.toThrow('NEXT_REDIRECT');

    expect(designPool.selects).toEqual([]);
    expect(designPool.upserts).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
  });

  it('does not call revalidatePath: the live design is a build input', async () => {
    const formData = new FormData();
    formData.set('design', 'classic');

    await saveSiteDesign({}, formData);

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('checks the capability first: a rejection writes and audits nothing', async () => {
    vi.mocked(requireCapability).mockRejectedValueOnce(new Error('NEXT_REDIRECT'));
    const formData = new FormData();
    formData.set('design', 'classic');

    await expect(saveSiteDesign({}, formData)).rejects.toThrow('NEXT_REDIRECT');

    expect(requireCapability).toHaveBeenCalledWith('site.settings');
    expect(designPool.selects).toEqual([]);
    expect(designPool.upserts).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
  });
});

describe('startSiteDesignPreview needs a secure context (AFLDB-ISSUE-388, PR #41 review)', () => {
  const start = (design = 'stats-desk') => {
    const formData = new FormData();
    formData.set('design', design);
    return startSiteDesignPreview({}, formData);
  };

  beforeEach(() => {
    previewRequest.headers = {};
    previewRequest.cookiesSet.length = 0;
    previewRequest.draftEnabled = 0;
    vi.mocked(audit).mockClear();
    vi.mocked(requireCapability).mockClear();
  });

  it('refuses on a plain-HTTP LAN origin: no claim cookie, no Draft Mode, no audit row', async () => {
    previewRequest.headers = { 'x-forwarded-proto': 'http', 'x-forwarded-host': '10.0.40.100:8090', host: '10.0.40.100:8090' };

    const result = await start();

    expect(result).toEqual({ error: PREVIEW_INSECURE_ORIGIN_MESSAGE });
    expect(requireCapability).toHaveBeenCalledWith('site.settings');
    expect(previewRequest.cookiesSet).toEqual([]);
    expect(previewRequest.draftEnabled).toBe(0);
    expect(audit).not.toHaveBeenCalled();
  });

  it('starts as before on localhost over HTTP and behind an HTTPS proxy', async () => {
    for (const headers of <Record<string, string>[]>[
      { 'x-forwarded-proto': 'http', host: 'localhost:3100' },
      { 'x-forwarded-proto': 'https', 'x-forwarded-host': 'beta.afldb.com', host: 'beta.afldb.com' },
    ]) {
      previewRequest.headers = headers;
      previewRequest.cookiesSet.length = 0;
      previewRequest.draftEnabled = 0;
      vi.mocked(audit).mockClear();

      const result = await start();

      expect(result).toEqual({ message: 'Preview of stats-desk started.' });
      expect(previewRequest.cookiesSet.map((c) => c.name)).toEqual([PREVIEW_COOKIE]);
      expect(previewRequest.cookiesSet[0].options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' });
      expect(previewRequest.draftEnabled).toBe(1);
      expect(audit).toHaveBeenCalledTimes(1);
      expect(audit).toHaveBeenCalledWith('settings.design_preview_started', { design: 'stats-desk' }, { userId: 1, label: 'admin@example.com' });
    }
  });

  it('still checks the capability first: a rejection reads no origin and writes nothing', async () => {
    vi.mocked(requireCapability).mockRejectedValueOnce(new Error('NEXT_REDIRECT'));
    previewRequest.headers = { 'x-forwarded-proto': 'http', host: 'localhost:3100' };

    await expect(start()).rejects.toThrow('NEXT_REDIRECT');

    expect(previewRequest.cookiesSet).toEqual([]);
    expect(previewRequest.draftEnabled).toBe(0);
    expect(audit).not.toHaveBeenCalled();
  });
});
