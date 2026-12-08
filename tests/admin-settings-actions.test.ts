import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { revalidatePath } from 'next/cache';
import { saveSiteDesign, saveSiteSettings } from '@/app/admin/settings/actions';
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
  });

  afterEach(() => {
    delete process.env.AFLDB_SITE_DESIGN_BUILT;
  });

  it('saveSiteDesign refuses an unready design on a direct request and writes nothing', async () => {
    const formData = new FormData();
    formData.set('design', 'stats-desk');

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
