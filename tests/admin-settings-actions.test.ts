import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { revalidatePath } from 'next/cache';
import { saveSiteDesign, saveSiteSettings, type SiteDesignState } from '@/app/admin/settings/actions';
import { startSiteDesignPreview } from '@/app/admin/settings/preview-actions';
import { SiteDesignSettings } from '@/app/admin/settings/SiteDesignSettings';
import { PREVIEW_COOKIE, PREVIEW_INSECURE_ORIGIN_MESSAGE } from '@/lib/site-design';
import { audit, auditInTransaction, requireCapability } from '@/lib/auth/session';
import { SETTING_KEYS } from '@/lib/site-settings';

// A small in-memory `site_settings` (AFLDB-ISSUE-417). Both actions run in `authSql.begin`; the transaction
// handle is the same tagged-template function as the pool. A SELECT returns the stored rows for the key (or the
// `= ANY(keys)` array) it names and is recorded in `selects`; any other statement is an upsert, recorded in
// `upserts` with its values `(key, JSON.stringify(value), adminId)` and applied to the store. The store keeps the
// bound text, which is what the real driver hands back for these rows (AFLDB-ISSUE-393: every admin write is
// stored double-encoded, read back as the JSON text). Declared via `vi.hoisted` because `vi.mock` factories are
// hoisted above ordinary top-level declarations.
const designPool = vi.hoisted(() => ({
  selects: [] as unknown[][],
  selectTexts: [] as string[],
  upserts: [] as unknown[][],
  locks: [] as unknown[][],
  /** Every statement in order: 'lock', 'select' or 'upsert'. */
  events: [] as string[],
  /** Runs when an advisory lock is granted: a concurrent transaction that committed while this one waited. */
  onLock: undefined as undefined | (() => void),
  store: new Map<string, unknown>(),
  transactions: 0,
}));

/** Every `(key, value)` pair written, the value decoded, in write order. */
function insertedRows(): { key: unknown; value: unknown }[] {
  return designPool.upserts.map(([key, value]) => ({
    key,
    value: typeof value === 'string' ? JSON.parse(value) : value,
  }));
}

function resetStore(rows: Record<string, unknown> = {}): void {
  designPool.selects.length = 0;
  designPool.selectTexts.length = 0;
  designPool.upserts.length = 0;
  designPool.locks.length = 0;
  designPool.events.length = 0;
  designPool.onLock = undefined;
  designPool.transactions = 0;
  designPool.store = new Map(Object.entries(rows));
}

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
    const text = strings.join('?');
    if (/pg_advisory_xact_lock/.test(text)) {
      designPool.locks.push(values);
      designPool.events.push('lock');
      designPool.onLock?.();
      return [{ pg_advisory_xact_lock: '' }];
    }
    if (/^\s*SELECT/i.test(text)) {
      designPool.selects.push(values);
      designPool.selectTexts.push(text);
      designPool.events.push('select');
      const keys = Array.isArray(values[0]) ? values[0] as unknown[] : [values[0]];
      return keys
        .filter((key) => designPool.store.has(String(key)))
        .map((key) => ({ key: String(key), value: designPool.store.get(String(key)) }));
    }
    designPool.upserts.push(values);
    designPool.events.push('upsert');
    designPool.store.set(String(values[0]), values[1]);
    return [];
  });
  return {
    authSql: Object.assign(tag, {
      begin: vi.fn().mockImplementation(async (cb: (tx: typeof tag) => unknown) => {
        designPool.transactions += 1;
        return cb(tag);
      }),
    }),
  };
});

vi.mock('@/lib/auth/session', () => ({
  // site.settings (super-admin-only) since AFLDB-ISSUE-158.
  requireCapability: vi.fn().mockResolvedValue({ id: 1, email: 'admin@example.com' }),
  audit: vi.fn().mockResolvedValue(undefined),
  auditInTransaction: vi.fn().mockResolvedValue(undefined),
  sessionSecret: () => 'preview-action-test-secret-0123456789abcdef',
}));

// AFLDB-ISSUE-417 component cases: no DOM, so the REAL `SiteDesignSettings` is rendered with
// `renderToStaticMarkup` while `useActionState` answers from this harness. The first call in a render is the
// design save form's hook (it gets `designState`); every later one is a Preview form's (initial state). Outside a
// harness case every hook is React's own.
const harness = vi.hoisted(() => ({ active: false, calls: 0, designState: {} as Record<string, unknown> }));
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useActionState: ((action: unknown, initial: unknown, permalink?: string) => {
      if (!harness.active) {
        return (actual.useActionState as (...args: unknown[]) => unknown)(action, initial, permalink);
      }
      harness.calls += 1;
      return [harness.calls === 1 ? harness.designState : initial, () => {}, false];
    }) as typeof actual.useActionState,
  };
});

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


/** A complete main settings form, as the page posts it. `overrides` replace single fields. */
function fullSettingsForm(overrides: Record<string, string> = {}): FormData {
  const fields: Record<string, string | string[]> = {
    order: 'stats,vault,record,browse',
    shown: ['stats', 'vault', 'record', 'browse'],
    homeRecord: 'goals',
    aflwLeaders: 'games',
    gridAudience: 'public',
    earlyAccessQuestions: '[]',
    earlyAccessIntro: 'An intro.',
    earlyAccessNotifyTo: 'notify@example.com',
    searchPlaceholdersAfl: 'most goals in 2024\nmost games',
    searchPlaceholdersAflw: 'most goals aflw',
    searchPlaceholderInterval: '5',
    searchPlaceholderAnimation: 'typewriter',
    frontendTheme: 'data-dense',
    frontendLayout: 'sidebar',
    ...overrides,
  };
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) formData.append(name, item);
  }
  return formData;
}

const FORM_KEYS = [
  SETTING_KEYS.homeLayout, SETTING_KEYS.homeRecord, SETTING_KEYS.aflwLeaders, SETTING_KEYS.gridAudience,
  SETTING_KEYS.earlyAccessOpen, SETTING_KEYS.earlyAccessIntro, SETTING_KEYS.earlyAccessQuestions,
  SETTING_KEYS.earlyAccessNotify, SETTING_KEYS.earlyAccessNotifyTo, SETTING_KEYS.searchPlaceholdersAfl,
  SETTING_KEYS.searchPlaceholdersAflw, SETTING_KEYS.searchPlaceholderInterval,
  SETTING_KEYS.searchPlaceholderAnimation, SETTING_KEYS.frontendTheme, SETTING_KEYS.frontendLayout,
];

describe('saveSiteSettings', () => {
  beforeEach(() => {
    resetStore();
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(audit).mockClear();
    vi.mocked(auditInTransaction).mockClear();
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

    expect(insertedRows()).toContainEqual({ key: SETTING_KEYS.frontendLayout, value: 'sidebar' });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it('falls back an invalid submitted frontendLayout to classic rather than storing it', async () => {
    const formData = new FormData();
    formData.set('frontendLayout', 'not-a-real-layout');

    await saveSiteSettings({}, formData);

    expect(insertedRows()).toContainEqual({ key: SETTING_KEYS.frontendLayout, value: 'classic' });
  });

  it('writes frontendTheme and frontendLayout independently in the same save', async () => {
    const formData = new FormData();
    formData.set('frontendTheme', 'modern');
    formData.set('frontendLayout', 'sidebar');

    await saveSiteSettings({}, formData);

    expect(insertedRows()).toContainEqual({ key: SETTING_KEYS.frontendTheme, value: 'modern' });
    expect(insertedRows()).toContainEqual({ key: SETTING_KEYS.frontendLayout, value: 'sidebar' });
  });

  it('saveSiteSettings never writes site.frontend_design', async () => {
    // AFLDB-ISSUE-388: the design selection has its own action on its own
    // form, so a stale Settings tab can never reset it. Even a payload that
    // names a design must not reach that key.
    resetStore({ [SETTING_KEYS.frontendDesign]: '"footy-record"' });
    const formData = new FormData();
    formData.set('frontendTheme', 'modern');
    formData.set('design', 'footy-record');
    formData.set('frontendDesign', 'stats-desk');

    await saveSiteSettings({}, formData);

    expect(insertedRows().map((row) => row.key)).not.toContain(SETTING_KEYS.frontendDesign);
    expect(insertedRows().map((row) => row.key)).not.toContain('site.frontend_design');
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"footy-record"');
  });

  // ---- AFLDB-ISSUE-417: write and audit only what changes ----

  it('a first save into an empty table writes and audits all 15 form keys, in one transaction', async () => {
    const result = await saveSiteSettings({}, fullSettingsForm());

    expect(designPool.transactions).toBe(1);
    expect(insertedRows().map((row) => row.key)).toEqual(FORM_KEYS);
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
    expect(vi.mocked(auditInTransaction).mock.calls[0][1]).toBe('settings.saved');
    expect((vi.mocked(auditInTransaction).mock.calls[0][2] as { changed: string[] }).changed).toEqual(FORM_KEYS);
    expect(audit).not.toHaveBeenCalled();
    expect(result).toEqual({ message: 'Saved. 15 settings were updated.' });
  });

  it('an unchanged second save writes nothing, audits nothing and revalidates nothing', async () => {
    await saveSiteSettings({}, fullSettingsForm());
    const before = new Map(designPool.store);
    designPool.upserts.length = 0;
    vi.mocked(auditInTransaction).mockClear();
    vi.mocked(revalidatePath).mockClear();

    const result = await saveSiteSettings({}, fullSettingsForm());

    expect(result).toEqual({ message: 'Nothing changed. No settings were written.' });
    expect(result.error).toBeUndefined();
    expect(designPool.upserts).toEqual([]);
    expect(auditInTransaction).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(designPool.store).toEqual(before);
    // The current values were read under a row lock, for exactly the form's keys.
    expect(designPool.selects).toContainEqual([FORM_KEYS]);
    // Locked in key order, so two concurrent saves cannot deadlock (review A-L3).
    expect(designPool.selectTexts.join('\n')).toMatch(/WHERE key = ANY\(\?\) ORDER BY key FOR UPDATE/);
  });

  it('changing one setting writes and audits only that key; every other row keeps its exact stored bytes', async () => {
    resetStore({
      [SETTING_KEYS.frontendDesign]: '"stats-desk"',
      [SETTING_KEYS.aflApiCurrentSeasonEnabled]: true,
    });
    await saveSiteSettings({}, fullSettingsForm());
    const before = new Map(designPool.store);
    designPool.upserts.length = 0;
    vi.mocked(auditInTransaction).mockClear();
    vi.mocked(revalidatePath).mockClear();

    const result = await saveSiteSettings({}, fullSettingsForm({ frontendTheme: 'modern' }));

    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendTheme, '"modern"', 1]]);
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
    expect(vi.mocked(auditInTransaction).mock.calls[0][2]).toMatchObject({
      changed: [SETTING_KEYS.frontendTheme],
      frontendTheme: 'modern',
    });
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ message: 'Saved. 1 setting was updated.' });
    for (const [key, value] of before) {
      if (key !== SETTING_KEYS.frontendTheme) expect(designPool.store.get(key)).toBe(value);
    }
  });

  it('judges equality on decoded values: single-encoded rows and objects in another key order are unchanged', async () => {
    await saveSiteSettings({}, fullSettingsForm());
    // Re-store every row as the DECODED value (the single-encoded shape), the layout object with its keys reversed.
    for (const [key, value] of [...designPool.store]) {
      designPool.store.set(key, JSON.parse(value as string));
    }
    const layout = designPool.store.get(SETTING_KEYS.homeLayout) as { order: string[]; hidden: string[] };
    designPool.store.set(SETTING_KEYS.homeLayout, { hidden: layout.hidden, order: layout.order });
    designPool.upserts.length = 0;
    vi.mocked(auditInTransaction).mockClear();

    const result = await saveSiteSettings({}, fullSettingsForm());

    expect(designPool.upserts).toEqual([]);
    expect(auditInTransaction).not.toHaveBeenCalled();
    expect(result.message).toBe('Nothing changed. No settings were written.');
  });

  it('a reordered home layout is a change (array order is the value)', async () => {
    await saveSiteSettings({}, fullSettingsForm());
    designPool.upserts.length = 0;

    await saveSiteSettings({}, fullSettingsForm({ order: 'vault,stats,record,browse' }));

    expect(insertedRows()).toEqual([
      { key: SETTING_KEYS.homeLayout, value: { order: ['vault', 'stats', 'record', 'browse'], hidden: [] } },
    ]);
  });

  it('a key with no stored row is written even when its value equals the read-path default', async () => {
    await saveSiteSettings({}, fullSettingsForm());
    designPool.store.delete(SETTING_KEYS.searchPlaceholderAnimation);
    designPool.upserts.length = 0;

    await saveSiteSettings({}, fullSettingsForm());

    expect(insertedRows()).toEqual([{ key: SETTING_KEYS.searchPlaceholderAnimation, value: 'typewriter' }]);
  });

  it('still checks the capability first: a rejection reads, writes and audits nothing', async () => {
    vi.mocked(requireCapability).mockRejectedValueOnce(new Error('NEXT_REDIRECT'));

    await expect(saveSiteSettings({}, fullSettingsForm())).rejects.toThrow('NEXT_REDIRECT');

    expect(designPool.transactions).toBe(0);
    expect(designPool.selects).toEqual([]);
    expect(designPool.upserts).toEqual([]);
    expect(auditInTransaction).not.toHaveBeenCalled();
  });
});

function designForm(design: string | null, expected: string | null): FormData {
  const formData = new FormData();
  if (design !== null) formData.set('design', design);
  if (expected !== null) formData.set('expected', expected);
  return formData;
}

const DESIGN_SAVED_MESSAGE = 'Saved as the design for the next release. The live site is unchanged until it is '
  + 'rebuilt and restarted through the release process.';

describe('saveSiteDesign (AFLDB-ISSUE-388)', () => {
  beforeEach(() => {
    resetStore();
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(audit).mockClear();
    vi.mocked(auditInTransaction).mockClear();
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
    expect(designReadiness['stats-desk']).toBe(false);

    const result = await saveSiteDesign({}, designForm('stats-desk', 'classic'));

    expect(result.error).toBeTruthy();
    expect(result.message).toBeUndefined();
    expect(result.selected).toBeUndefined();
    expect(designPool.upserts).toEqual([]);
    expect(designPool.selects).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
    expect(auditInTransaction).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('refuses design=garbage and an absent design, and writes nothing', async () => {
    expect((await saveSiteDesign({}, designForm('garbage', 'classic'))).error).toBeTruthy();
    expect((await saveSiteDesign({}, designForm(null, 'classic'))).error).toBeTruthy();

    expect(designPool.upserts).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
    expect(auditInTransaction).not.toHaveBeenCalled();
  });

  it('saves classic and audits { selected, previous, liveBuilt } in the same transaction', async () => {
    process.env.AFLDB_SITE_DESIGN_BUILT = 'footy-record';
    designReadiness['stats-desk'] = true;
    resetStore({ [SETTING_KEYS.frontendDesign]: '"stats-desk"' });

    const result = await saveSiteDesign({}, designForm('classic', 'stats-desk'));

    expect(result).toEqual({ message: DESIGN_SAVED_MESSAGE, selected: 'classic' });
    expect(designPool.transactions).toBe(1);
    expect(designPool.selects).toEqual([[SETTING_KEYS.frontendDesign]]);
    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendDesign, '"classic"', 1]]);
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
    expect(auditInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      'settings.design_selected',
      { selected: 'classic', previous: 'stats-desk', liveBuilt: 'footy-record' },
      { userId: 1, label: 'admin@example.com' },
    );
    expect(audit).not.toHaveBeenCalled();
  });

  it('records previous as null when no selection was stored, and liveBuilt as classic when unset', async () => {
    const result = await saveSiteDesign({}, designForm('classic', 'classic'));

    expect(result.selected).toBe('classic');
    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendDesign, '"classic"', 1]]);
    expect(auditInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      'settings.design_selected',
      { selected: 'classic', previous: null, liveBuilt: 'classic' },
      { userId: 1, label: 'admin@example.com' },
    );
  });

  it('saves a non-Classic design once it is marked ready, and audits it; nothing is revalidated (the live site is unchanged)', async () => {
    designReadiness['stats-desk'] = true;
    resetStore({ [SETTING_KEYS.frontendDesign]: '"classic"' });

    const result = await saveSiteDesign({}, designForm('stats-desk', 'classic'));

    expect(result.error).toBeUndefined();
    expect(result.selected).toBe('stats-desk');
    expect(requireCapability).toHaveBeenCalledWith('site.settings');
    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendDesign, '"stats-desk"', 1]]);
    expect(auditInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      'settings.design_selected',
      { selected: 'stats-desk', previous: 'classic', liveBuilt: 'classic' },
      { userId: 1, label: 'admin@example.com' },
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('a ready design is still refused without the capability: nothing is read, written or audited', async () => {
    designReadiness['footy-record'] = true;
    vi.mocked(requireCapability).mockRejectedValueOnce(new Error('NEXT_REDIRECT'));

    await expect(saveSiteDesign({}, designForm('footy-record', 'classic'))).rejects.toThrow('NEXT_REDIRECT');

    expect(designPool.selects).toEqual([]);
    expect(designPool.upserts).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
    expect(auditInTransaction).not.toHaveBeenCalled();
  });

  it('does not call revalidatePath: the live design is a build input', async () => {
    await saveSiteDesign({}, designForm('classic', 'classic'));

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('checks the capability first: a rejection writes and audits nothing', async () => {
    vi.mocked(requireCapability).mockRejectedValueOnce(new Error('NEXT_REDIRECT'));

    await expect(saveSiteDesign({}, designForm('classic', 'classic'))).rejects.toThrow('NEXT_REDIRECT');

    expect(requireCapability).toHaveBeenCalledWith('site.settings');
    expect(designPool.selects).toEqual([]);
    expect(designPool.upserts).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
    expect(auditInTransaction).not.toHaveBeenCalled();
  });

  // ---- AFLDB-ISSUE-417: idempotent saves and the stale-form guard ----

  it('saving the design that is already stored writes and audits nothing, and says so', async () => {
    designReadiness['footy-record'] = true;
    resetStore({ [SETTING_KEYS.frontendDesign]: '"classic"' });

    const result = await saveSiteDesign({}, designForm('classic', 'classic'));

    expect(result).toEqual({
      message: 'Classic is already the design selected for the next release. Nothing was changed.',
      selected: 'classic',
    });
    expect(designPool.upserts).toEqual([]);
    expect(auditInTransaction).not.toHaveBeenCalled();
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"classic"');
  });

  it('a second submission of the same post (double click) is a no-op, never a revert', async () => {
    designReadiness['footy-record'] = true;
    resetStore({ [SETTING_KEYS.frontendDesign]: '"footy-record"' });
    // Both posts were captured before the first answer arrived: both still say the form showed footy-record.
    const first = await saveSiteDesign({}, designForm('classic', 'footy-record'));
    const second = await saveSiteDesign(first, designForm('classic', 'footy-record'));

    expect(first.selected).toBe('classic');
    expect(second.selected).toBe('classic');
    expect(second.error).toBeUndefined();
    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendDesign, '"classic"', 1]]);
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"classic"');
  });

  it('the 22 Dec DEV sequence cannot recur: after saving Classic, a re-post of what the form now shows keeps Classic', async () => {
    designReadiness['footy-record'] = true;
    resetStore({ [SETTING_KEYS.frontendDesign]: '"footy-record"' });

    const saved = await saveSiteDesign({}, designForm('classic', 'footy-record'));
    // The form renders from saved.selected: its checked radio and its expected value are both Classic.
    const again = await saveSiteDesign(saved, designForm(saved.selected!, saved.selected!));

    expect(again.selected).toBe('classic');
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"classic"');
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
  });

  it('refuses a save from a stale form (the stored selection moved since render): no write, no audit, the current one returned', async () => {
    designReadiness['footy-record'] = true;
    designReadiness['stats-desk'] = true;
    resetStore({ [SETTING_KEYS.frontendDesign]: '"stats-desk"' });

    // This tab rendered Classic; another tab has since stored Stats Desk; this tab now asks for Footy Record.
    const result = await saveSiteDesign({}, designForm('footy-record', 'classic'));

    expect(result.message).toBeUndefined();
    expect(result.error).toMatch(/^The selection changed to Stats Desk after this page was loaded/);
    expect(result.selected).toBe('stats-desk');
    expect(designPool.upserts).toEqual([]);
    expect(auditInTransaction).not.toHaveBeenCalled();
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"stats-desk"');
  });

  it('refuses a post without a valid expected value before reading anything', async () => {
    for (const expected of [null, 'neon']) {
      const result = await saveSiteDesign({}, designForm('classic', expected));
      expect(result.error).toBe('This form is out of date. Reload the page, then choose the design again.');
      expect(result.selected).toBeUndefined();
    }
    expect(designPool.selects).toEqual([]);
    expect(designPool.upserts).toEqual([]);
    expect(auditInTransaction).not.toHaveBeenCalled();
  });

  it('an unknown stored value reads as Classic for the guard but is replaced, not treated as already Classic', async () => {
    resetStore({ [SETTING_KEYS.frontendDesign]: '"neon"' });

    const result = await saveSiteDesign({}, designForm('classic', 'classic'));

    expect(result).toEqual({ message: DESIGN_SAVED_MESSAGE, selected: 'classic' });
    expect(designPool.upserts).toEqual([[SETTING_KEYS.frontendDesign, '"classic"', 1]]);
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
  });

  it('serialises on a fixed advisory lock taken before the read, in the same transaction (review A-L1)', async () => {
    designReadiness['footy-record'] = true;
    resetStore({ [SETTING_KEYS.frontendDesign]: '"classic"' });

    await saveSiteDesign({}, designForm('footy-record', 'classic'));

    expect(designPool.transactions).toBe(1);
    expect(designPool.events).toEqual(['lock', 'select', 'upsert']);
    expect(designPool.locks).toEqual([['afldb:site_settings:site.frontend_design']]);
  });

  it('first-ever save (no row): writes, audits previous null, and the lock is still taken (review A-L1)', async () => {
    designReadiness['footy-record'] = true;

    const result = await saveSiteDesign({}, designForm('footy-record', 'classic'));

    expect(result).toEqual({ message: DESIGN_SAVED_MESSAGE, selected: 'footy-record' });
    expect(designPool.events).toEqual(['lock', 'select', 'upsert']);
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"footy-record"');
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
    expect(vi.mocked(auditInTransaction).mock.calls[0][2]).toMatchObject({ selected: 'footy-record', previous: null });
  });

  it('two first-ever saves at once: the second waits on the lock, reads the first one\'s row, and is refused (review A-L1)', async () => {
    designReadiness['footy-record'] = true;
    designReadiness['stats-desk'] = true;
    // No row. This save waits on the lock while another administrator's first save (Stats Desk) commits; when the
    // lock is granted that row exists. Both forms were rendered with no row, i.e. showing Classic.
    designPool.onLock = () => {
      designPool.store.set(SETTING_KEYS.frontendDesign, '"stats-desk"');
    };

    const result = await saveSiteDesign({}, designForm('footy-record', 'classic'));

    expect(result.error).toMatch(/^The selection changed to Stats Desk after this page was loaded/);
    expect(result.selected).toBe('stats-desk');
    expect(designPool.upserts).toEqual([]);
    expect(auditInTransaction).not.toHaveBeenCalled();
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"stats-desk"');
  });

  it('a refusal that reads nothing keeps the selection from the earlier answer, never an invalid one (review A-L2)', async () => {
    const known: SiteDesignState = { message: DESIGN_SAVED_MESSAGE, selected: 'footy-record' };
    expect(await saveSiteDesign(known, designForm('neon', 'footy-record')))
      .toEqual({ error: 'Choose one of the listed designs.', selected: 'footy-record' });
    expect(await saveSiteDesign(known, designForm('club-archive', 'footy-record')))
      .toEqual({ error: 'That design is not ready to publish. It can only be previewed.', selected: 'footy-record' });
    expect(await saveSiteDesign(known, designForm('classic', null)))
      .toEqual({
        error: 'This form is out of date. Reload the page, then choose the design again.',
        selected: 'footy-record',
      });
    // The prior state comes from the client: a value that is not a design is never echoed.
    expect(await saveSiteDesign({ selected: 'neon' as never }, designForm('neon', 'classic')))
      .toEqual({ error: 'Choose one of the listed designs.' });
    expect(designPool.events).toEqual([]);
  });

  it('the readiness gate is unchanged: an unready design is refused even when the form is current', async () => {
    resetStore({ [SETTING_KEYS.frontendDesign]: '"classic"' });

    const result = await saveSiteDesign({}, designForm('club-archive', 'classic'));

    expect(result).toEqual({ error: 'That design is not ready to publish. It can only be previewed.' });
    expect(designPool.selects).toEqual([]);
    expect(designPool.upserts).toEqual([]);
  });
});

// ---- AFLDB-ISSUE-417: the REAL SiteDesignSettings, rendered without a DOM ----

/**
 * Render the section with the design form's action state set to `state`, exactly as React would after an action
 * returned it. React resets a form's uncontrolled fields after every action to their DEFAULTS; the static markup
 * carries exactly those defaults (`checked=""` is `defaultChecked`), so `postOf` below is what the reset form posts.
 */
function renderDesignSection(selectedDesign: string, state: SiteDesignState = {}): string {
  harness.active = true;
  harness.calls = 0;
  harness.designState = state;
  try {
    return renderToStaticMarkup(createElement(SiteDesignSettings, {
      liveDesign: 'classic',
      buildId: 'test-build',
      selectedDesign: selectedDesign as never,
      previewBlockedReason: null,
    }));
  } finally {
    harness.active = false;
  }
}

/** The save form (the first form in the section) as its inputs stand: the checked radio and the hidden fields. */
function postOf(html: string): { design: string | null; expected: string | null; disabled: string[] } {
  const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
  const inputs = [...form.matchAll(/<input\b[^>]*>/g)].map((match) => match[0]);
  const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? null;
  const radios = inputs.filter((tag) => attr(tag, 'type') === 'radio');
  const checked = radios.filter((tag) => /\schecked=""/.test(tag) && !/\sdisabled=""/.test(tag));
  expect(checked.length).toBeLessThanOrEqual(1);
  return {
    design: checked[0] ? attr(checked[0], 'value') : null,
    expected: attr(inputs.find((tag) => attr(tag, 'name') === 'expected') ?? '', 'value'),
    disabled: radios.filter((tag) => /\sdisabled=""/.test(tag)).map((tag) => attr(tag, 'value')!),
  };
}

function selectedLine(html: string): string | null {
  return html.match(/data-site-design-selected="([^"]+)"/)?.[1] ?? null;
}

describe('SiteDesignSettings form (AFLDB-ISSUE-417)', () => {
  beforeEach(() => {
    resetStore();
    vi.mocked(auditInTransaction).mockClear();
    Object.assign(designReadiness, ONLY_CLASSIC_READY);
    designReadiness['footy-record'] = true;
  });

  afterEach(() => {
    harness.active = false;
  });

  it('first render: the stored selection is checked, shown and posted as expected', () => {
    const html = renderDesignSection('footy-record');

    expect(postOf(html)).toMatchObject({ design: 'footy-record', expected: 'footy-record' });
    expect(selectedLine(html)).toBe('footy-record');
  });

  it('after a successful save the saved value stays checked and shown, though the page props are stale', async () => {
    resetStore({ [SETTING_KEYS.frontendDesign]: '"footy-record"' });
    const before = postOf(renderDesignSection('footy-record'));

    // The admin picks Classic and saves.
    const result = await saveSiteDesign({}, designForm('classic', before.expected));
    // The action revalidates nothing, so the page still passes the first render's selection.
    const after = renderDesignSection('footy-record', result);

    expect(result.selected).toBe('classic');
    expect(postOf(after)).toMatchObject({ design: 'classic', expected: 'classic' });
    expect(selectedLine(after)).toBe('classic');
    expect(after).toContain(DESIGN_SAVED_MESSAGE);
    expect(after).not.toContain('role="alert"');
  });

  it('a second, unchanged submit of the reset form cannot revert the value', async () => {
    resetStore({ [SETTING_KEYS.frontendDesign]: '"footy-record"' });
    const first = await saveSiteDesign({}, designForm('classic', 'footy-record'));

    // Clicking Save again posts what the reset form holds.
    const post = postOf(renderDesignSection('footy-record', first));
    const second = await saveSiteDesign(first, designForm(post.design, post.expected));
    const third = postOf(renderDesignSection('footy-record', second));

    expect(post.design).toBe('classic');
    expect(second.error).toBeUndefined();
    expect(designPool.store.get(SETTING_KEYS.frontendDesign)).toBe('"classic"');
    expect(auditInTransaction).toHaveBeenCalledTimes(1);
    expect(third).toMatchObject({ design: 'classic', expected: 'classic' });
  });

  it('a failed save shows the error and no success, and the form shows the stored value', async () => {
    resetStore({ [SETTING_KEYS.frontendDesign]: '"classic"' });

    // A direct post of an unready design (its radio is disabled in the form).
    const result = await saveSiteDesign({}, designForm('stats-desk', 'classic'));
    const html = renderDesignSection('classic', result);

    expect(result.error).toBe('That design is not ready to publish. It can only be previewed.');
    expect(html).toContain('role="alert"');
    expect(html).toContain('That design is not ready to publish.');
    expect(html).not.toContain('Saved as the design');
    expect(postOf(html)).toMatchObject({ design: 'classic', expected: 'classic' });
    expect(designPool.upserts).toEqual([]);
  });

  it('a stale-tab refusal shows the error and switches the form to the selection actually stored', async () => {
    resetStore({ [SETTING_KEYS.frontendDesign]: '"footy-record"' });
    // This tab rendered Classic; another tab saved Footy Record since.
    const post = postOf(renderDesignSection('classic'));
    const result = await saveSiteDesign({}, designForm('classic', post.expected));

    // Already stored? No: Classic differs from Footy Record, and the form expected Classic. Refused.
    expect(result.error).toMatch(/^The selection changed to Footy Record/);
    const html = renderDesignSection('classic', result);
    expect(postOf(html)).toMatchObject({ design: 'footy-record', expected: 'footy-record' });
    expect(selectedLine(html)).toBe('footy-record');
    expect(html).not.toContain('Saved as the design');
    expect(designPool.upserts).toEqual([]);
  });

  it('unready designs stay disabled in the form', () => {
    const html = renderDesignSection('classic');

    expect(postOf(html).disabled.sort()).toEqual(['club-archive', 'stats-desk']);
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
