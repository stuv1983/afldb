'use server';

import { revalidatePath } from 'next/cache';

import { authSql } from '@/db/authClient';
import { audit, auditInTransaction, requireCapability } from '@/lib/auth/session';
import { sendEmail } from '@/lib/email/send';
import {
  SETTING_KEYS,
  DEFAULT_AFL_PLACEHOLDERS,
  DEFAULT_AFLW_PLACEHOLDERS,
  parseAflwLeaders,
  parseEarlyAccessIntro,
  parseEarlyAccessNotifyTo,
  parseEarlyAccessQuestions,
  parseGridAudience,
  parseHomeLayout,
  parseHomeRecord,
  parsePlaceholderInterval,
  parsePlaceholders,
  parseSearchAnimation,
  parseSiteLayout,
  parseSiteSettings,
  parseSiteTheme,
  fromStore,
  isSiteDesign,
  DEFAULT_SITE_DESIGN,
  SITE_DESIGNS,
  SITE_DESIGN_READINESS,
  type HomeSectionId,
  type SiteDesign,
} from '@/lib/site-settings';
import { builtSiteDesign } from '@/lib/site-design';

export type SettingsState = { error?: string; message?: string };

/**
 * Write the runtime settings (migration 034).
 *
 * Super admin only, and every submitted value goes through the same parser
 * the read path uses: the form is a convenience, not the validation. A
 * hand-posted `gridAudience=everyone` therefore lands on the default rather
 * than in the database, which matters because that one value decides who can
 * reach a page.
 *
 * The rows are written in one transaction so a half-applied layout is
 * never observable, and the home and search pages are revalidated. Only the
 * keys whose value changes are written and audited (AFLDB-ISSUE-417); a save
 * that changes nothing writes, audits and revalidates nothing.
 */
export async function saveSiteSettings(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const admin = await requireCapability('site.settings');

  const order = String(formData.get('order') ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean) as HomeSectionId[];
  // Checkboxes only appear in the payload when ticked, so "shown" is read
  // from the ticked set and everything else in the order is hidden.
  const shown = new Set(formData.getAll('shown').map(String));
  const layout = parseHomeLayout({
    order,
    hidden: order.filter((id) => !shown.has(id)),
  });

  const homeRecord = parseHomeRecord(formData.get('homeRecord'));
  const aflwLeaders = parseAflwLeaders(formData.get('aflwLeaders'));
  const gridAudience = parseGridAudience(formData.get('gridAudience'));

  // The question list arrives as one JSON field from the client editor.
  let submittedQuestions: unknown = [];
  try {
    submittedQuestions = JSON.parse(String(formData.get('earlyAccessQuestions') ?? '[]'));
  } catch {
    submittedQuestions = [];
  }
  const earlyAccessQuestions = parseEarlyAccessQuestions(submittedQuestions);
  const earlyAccessOpen = formData.get('earlyAccessOpen') === 'on';
  const earlyAccessIntro = parseEarlyAccessIntro(formData.get('earlyAccessIntro'));
  const earlyAccessNotify = formData.get('earlyAccessNotify') === 'on';
  const earlyAccessNotifyTo = parseEarlyAccessNotifyTo(formData.get('earlyAccessNotifyTo'));

  // Search placeholder settings (see changeLog.md)
  const searchPlaceholdersAfl = parsePlaceholders(
    formData.get('searchPlaceholdersAfl'),
    DEFAULT_AFL_PLACEHOLDERS,
  );
  const searchPlaceholdersAflw = parsePlaceholders(
    formData.get('searchPlaceholdersAflw'),
    DEFAULT_AFLW_PLACEHOLDERS,
  );
  const searchPlaceholderInterval = parsePlaceholderInterval(
    formData.get('searchPlaceholderInterval'),
  );
  const searchPlaceholderAnimation = parseSearchAnimation(
    formData.get('searchPlaceholderAnimation'),
  );
  
  const frontendTheme = parseSiteTheme(formData.get('frontendTheme'));
  const frontendLayout = parseSiteLayout(formData.get('frontendLayout'));

  const submitted: readonly (readonly [string, unknown])[] = [
    [SETTING_KEYS.homeLayout, layout],
    [SETTING_KEYS.homeRecord, homeRecord],
    [SETTING_KEYS.aflwLeaders, aflwLeaders],
    [SETTING_KEYS.gridAudience, gridAudience],
    [SETTING_KEYS.earlyAccessOpen, earlyAccessOpen],
    [SETTING_KEYS.earlyAccessIntro, earlyAccessIntro],
    [SETTING_KEYS.earlyAccessQuestions, earlyAccessQuestions],
    [SETTING_KEYS.earlyAccessNotify, earlyAccessNotify],
    [SETTING_KEYS.earlyAccessNotifyTo, earlyAccessNotifyTo],
    [SETTING_KEYS.searchPlaceholdersAfl, searchPlaceholdersAfl],
    [SETTING_KEYS.searchPlaceholdersAflw, searchPlaceholdersAflw],
    [SETTING_KEYS.searchPlaceholderInterval, searchPlaceholderInterval],
    [SETTING_KEYS.searchPlaceholderAnimation, searchPlaceholderAnimation],
    [SETTING_KEYS.frontendTheme, frontendTheme],
    [SETTING_KEYS.frontendLayout, frontendLayout],
  ];
  const actor = { userId: admin.id, label: admin.email };

  // AFLDB-ISSUE-417: only the keys whose value actually changes are written, and the audit row names exactly
  // those, so `updated_at`/`updated_by` mean "last changed" and an unchanged save leaves no trace. The current
  // rows are read under FOR UPDATE in the same transaction, so two concurrent saves cannot both judge a key
  // unchanged against a value the other is replacing; the rows are locked in key order, so two concurrent saves
  // cannot deadlock on each other (AFLDB-ISSUE-417 review A-L3). A key with no row yet is written (the read path's
  // default is not a stored value). The comparison is on decoded values (`fromStore`, which absorbs the
  // double-encoded rows of AFLDB-ISSUE-393), never on the stored bytes.
  const changed = await authSql.begin(async (tx) => {
    const keys = submitted.map(([key]) => key);
    const currentRows = await tx<{ key: string; value: unknown }[]>`
      SELECT key, value FROM site_settings WHERE key = ANY(${keys}) ORDER BY key FOR UPDATE
    `;
    const stored = new Map(currentRows.map((row) => [row.key, fromStore(row.value)]));
    const changedKeys: string[] = [];
    for (const [key, value] of submitted) {
      if (stored.has(key) && sameSettingValue(stored.get(key), value)) continue;
      await tx`
        INSERT INTO site_settings (key, value, updated_by)
        VALUES (${key}, ${JSON.stringify(value)}::jsonb, ${admin.id})
        ON CONFLICT (key) DO UPDATE
          SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
      `;
      changedKeys.push(key);
    }
    if (changedKeys.length > 0) {
      // In the transaction: the audit row commits with the writes or not at all.
      await auditInTransaction(tx, 'settings.saved', {
        changed: changedKeys,
        hidden: layout.hidden,
        order: layout.order,
        homeRecord,
        aflwLeaders,
        gridAudience,
        earlyAccessOpen,
        earlyAccessNotify,
        earlyAccessNotifyTo,
        earlyAccessQuestionCount: earlyAccessQuestions.length,
        searchPlaceholderInterval,
        searchPlaceholderAnimation,
        frontendTheme,
        frontendLayout,
      }, actor);
    }
    return changedKeys;
  });

  if (changed.length === 0) {
    return { message: 'Nothing changed. No settings were written.' };
  }

  revalidatePath('/', 'layout');

  return {
    message: `Saved. ${changed.length} ${changed.length === 1 ? 'setting was' : 'settings were'} updated.`,
  };
}

/**
 * Whether a decoded stored setting equals the value about to be written (AFLDB-ISSUE-417). Structural, with
 * object keys compared in sorted order: jsonb does not preserve key order, so the stored object's key order says
 * nothing. Array order is significant (the home layout order is the value).
 */
function sameSettingValue(stored: unknown, next: unknown): boolean {
  return canonicalJson(stored) === canonicalJson(next);
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

/**
 * Save the site design SELECTED for the next release (AFLDB-ISSUE-388, 3.1).
 *
 * Its own action on its own form (the separation `sendTestEmail` uses), so a
 * stale Settings tab can never reset the selection, and `saveSiteSettings`
 * above never writes `site.frontend_design`. The stored value is the
 * selection, never the live design: the live design is a build input, so this
 * revalidates nothing and the message says so.
 *
 * Refuses (error, no write, no audit) a value that is not a known design or
 * whose readiness is false; the form disabling those options is a convenience,
 * this refusal is the gate.
 *
 * AFLDB-ISSUE-417: every answer that read the row carries `selected`, the
 * selection as stored when the action finished, and the form renders from it
 * (React resets the form's uncontrolled radios after every action, so they must
 * reset to the stored value, not to the page's first render). The form also
 * posts `expected`, the selection it showed: if the stored selection has moved
 * since (another tab or administrator), the save is refused without a write and
 * the answer shows the current one. Saving the design that is already stored
 * writes and audits nothing, so a repeated or double submission is a no-op.
 * The read, the write and the audit row are one transaction, the row locked.
 */
export type SiteDesignState = SettingsState & { selected?: SiteDesign };

export async function saveSiteDesign(
  prior: SiteDesignState,
  formData: FormData,
): Promise<SiteDesignState> {
  const admin = await requireCapability('site.settings');

  // A refusal that reads nothing keeps the selection the form already knew from an earlier answer, so the form
  // does not fall back to the selection it was first rendered with (review A-L2). It comes back from the client,
  // so it is only echoed for display, and only if it names a design.
  const known = isSiteDesign(prior?.selected) ? { selected: prior.selected } : {};
  const design = formData.get('design');
  if (!isSiteDesign(design)) {
    return { error: 'Choose one of the listed designs.', ...known };
  }
  if (!SITE_DESIGN_READINESS[design]) {
    return { error: 'That design is not ready to publish. It can only be previewed.', ...known };
  }
  const expected = formData.get('expected');
  if (!isSiteDesign(expected)) {
    return { error: 'This form is out of date. Reload the page, then choose the design again.', ...known };
  }

  return authSql.begin(async (tx): Promise<SiteDesignState> => {
    // The row lock below protects an existing row only; before the first save there is no row to lock, and two
    // concurrent first saves would both pass the stale guard. This transaction-scoped lock on a fixed key, taken
    // before the read, serialises every design save, so the second reads the first's committed row and its audit
    // `previous` is right (AFLDB-ISSUE-417 review A-L1).
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${SITE_DESIGN_SAVE_LOCK}, 0))`;
    const previousRows = await tx<{ key: string; value: unknown }[]>`
      SELECT key, value FROM site_settings WHERE key = ${SETTING_KEYS.frontendDesign} FOR UPDATE
    `;
    const previous = previousRows.length > 0
      ? parseSiteSettings(previousRows).frontendDesign
      : null;
    const current = previous ?? DEFAULT_SITE_DESIGN;

    // Already the stored value (the decoded bytes, not the parser's fallback for an unknown value): nothing to do.
    if (previousRows.length > 0 && fromStore(previousRows[0].value) === design) {
      return {
        message: `${siteDesignLabel(design)} is already the design selected for the next release. Nothing was changed.`,
        selected: design,
      };
    }
    if (current !== expected) {
      return {
        error: `The selection changed to ${siteDesignLabel(current)} after this page was loaded (another tab or `
          + 'administrator). Nothing was saved. Check the selection below and save again to change it.',
        selected: current,
      };
    }

    await tx`
      INSERT INTO site_settings (key, value, updated_by)
      VALUES (${SETTING_KEYS.frontendDesign}, ${JSON.stringify(design)}::jsonb, ${admin.id})
      ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
    `;

    await auditInTransaction(tx, 'settings.design_selected', {
      selected: design,
      previous,
      liveBuilt: builtSiteDesign(),
    }, { userId: admin.id, label: admin.email });

    return {
      message: 'Saved as the design for the next release. The live site is unchanged until '
        + 'it is rebuilt and restarted through the release process.',
      selected: design,
    };
  });
}

/** The advisory-lock key every design save takes (a constant, not an export: this is a 'use server' file). */
const SITE_DESIGN_SAVE_LOCK = 'afldb:site_settings:site.frontend_design';

function siteDesignLabel(design: SiteDesign): string {
  return SITE_DESIGNS.find((option) => option.value === design)?.label ?? design;
}

/**
 * Send a test message to the configured recipient.
 *
 * Its own action, and its own form on the page, because it must not be able
 * to submit the settings above: an admin checking whether mail works should
 * not also write whatever half-edited state the form is in. Reads the
 * recipient from the submitted field rather than from the database, so the
 * address can be tested before it is saved.
 */
export async function sendTestEmail(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const admin = await requireCapability('site.settings');
  const to = parseEarlyAccessNotifyTo(formData.get('testTo'));

  const result = await sendEmail({
    to,
    subject: 'AFLDB test message',
    text: 'This is a test from /admin/settings. If it arrived, early-access '
      + 'notifications will too.',
  });

  await audit('settings.test_email', { to, ok: result.ok }, {
    userId: admin.id, label: admin.email,
  });

  if (result.ok) return { message: `Sent to ${to}. Check that it arrives.` };
  if (result.reason === 'not-configured') {
    return { error: 'No SMTP relay is configured. Set AFLDB_SMTP_* in .env on the server.' };
  }
  // The relay's own message is the only useful diagnostic here, and this
  // form is super-admin only, so it is shown rather than swallowed.
  return { error: `Could not send: ${result.detail ?? 'unknown error'}` };
}
