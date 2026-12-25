'use client';

import { useActionState } from 'react';

import {
  saveSiteDesign,
  type SettingsState,
  type SiteDesignState,
} from '@/app/admin/settings/actions';
import { startSiteDesignPreview } from '@/app/admin/settings/preview-actions';
import {
  SITE_DESIGNS,
  SITE_DESIGN_READINESS,
  type SiteDesign,
} from '@/lib/site-settings';

function labelOf(design: SiteDesign): string {
  return SITE_DESIGNS.find((option) => option.value === design)?.label ?? design;
}

/**
 * One Preview form per design (every design, ready or not).
 *
 * The preview ends in a FULL document load: the root layout is reused across
 * soft navigations, so only a real load makes the new design appear
 * (AFLDB-ISSUE-388 plan 3.5).
 */
function PreviewForm({ design, blocked }: { design: SiteDesign; blocked: boolean }) {
  const [state, action, starting] = useActionState<SettingsState, FormData>(
    async (previous, formData) => {
      const result = await startSiteDesignPreview(previous, formData);
      // A deliberate FULL document load of '/', not a soft navigation (see above),
      // started as soon as the action resolves (AFLDB-ISSUE-388 P1b-F2): for a
      // non-Classic design the action's refresh swaps the root layout's body
      // subtree (Classic chrome -> SiteFrame), which remounts this form and drops
      // any state an effect could have waited on, so the load never happened.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      if (result.message && !result.error) window.location.assign('/');
      return result;
    },
    {},
  );

  return (
    <form action={action} style={{ display: 'inline-block', marginRight: '0.5rem' }}>
      <input type="hidden" name="design" value={design} />
      <button
        className="btn btn-secondary"
        type="submit"
        data-preview-start={design}
        disabled={starting || blocked}
      >
        Preview {labelOf(design)}
      </button>
      {state.error && <p className="notice" role="alert">{state.error}</p>}
    </form>
  );
}

/**
 * The "Site design" section of /admin/settings (AFLDB-ISSUE-388, plan 3.1).
 *
 * Shows the LIVE design (a build input, with its build id), the SELECTION for
 * the next release, each design's readiness, a save form and the preview
 * controls. Its own forms, siblings of the settings form: saving here must not
 * submit a half-edited settings form, and vice versa. The server refusal in
 * `saveSiteDesign` is the real gate; disabling unready options is a convenience.
 */
export function SiteDesignSettings({
  liveDesign,
  buildId,
  selectedDesign,
  previewBlockedReason,
}: {
  liveDesign: SiteDesign;
  buildId: string;
  selectedDesign: SiteDesign;
  /** Why preview cannot start from this origin (plain HTTP, not localhost), or null. */
  previewBlockedReason: string | null;
}) {
  const [state, action, saving] = useActionState<SiteDesignState, FormData>(saveSiteDesign, {});
  // AFLDB-ISSUE-417: the selection as stored. The action's answer when it read the row (it is the newer fact),
  // else the page's render. React resets this form's uncontrolled radios after every action, to their
  // `defaultChecked`; deriving that from `stored` (updated in the same commit as the reset) makes them reset to
  // what was just saved rather than to the stale first render, which is how a second click re-saved the old design.
  const stored = state.selected ?? selectedDesign;
  const differs = liveDesign !== stored;

  return (
    <section className="section" data-site-design-settings>
      <h2>Site design</h2>
      <p className="section-note">
        Live in this release: <strong>{labelOf(liveDesign)}</strong> (build {buildId}).
        {' '}Selected for the next release: <strong data-site-design-selected={stored}>{labelOf(stored)}</strong>.
      </p>
      {differs && (
        <p className="notice">
          The selected design differs from the live design. It takes effect only when the
          site is rebuilt and restarted through the release process.
        </p>
      )}
      <p className="section-note">
        Theme and Layout apply to Classic and to the admin pages; a non-Classic design
        ignores them.
      </p>

      <form action={action}>
        {state.message && <p className="notice" role="status">{state.message}</p>}
        {state.error && <p className="notice" role="alert">{state.error}</p>}

        {/* The selection this form showed: the server refuses the save if the stored one has moved since. */}
        <input type="hidden" name="expected" value={stored} />
        {/* Keyed by the stored value so the radios are re-created from it when it changes, whatever the order of
            React's form reset and this render. */}
        <div key={stored} role="radiogroup" aria-label="Design for the next release">
          {SITE_DESIGNS.map((design) => {
            const ready = SITE_DESIGN_READINESS[design.value];
            return (
              <label key={design.value} style={{ display: 'block', marginBottom: '0.6rem' }}>
                <input
                  type="radio"
                  name="design"
                  value={design.value}
                  defaultChecked={stored === design.value}
                  disabled={!ready}
                  style={{ marginRight: '0.45rem' }}
                />
                <strong style={{ fontWeight: 500 }}>{design.label}</strong>
                {' '}
                <span className="muted">
                  {ready ? 'Ready to publish' : 'Preview only, not ready to publish'}
                </span>
                <span
                  className="muted"
                  style={{ display: 'block', marginLeft: '1.45rem', fontSize: '0.85rem' }}
                >
                  {design.help}
                </span>
              </label>
            );
          })}
        </div>

        <button className="btn" type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save for next release'}
        </button>
      </form>

      <h3>Preview</h3>
      <p className="section-note">
        A preview is visible only to you, for two hours or until you exit it. It does not
        change the live site.
      </p>
      <div>
        {SITE_DESIGNS.map((design) => (
          <PreviewForm key={design.value} design={design.value} blocked={previewBlockedReason !== null} />
        ))}
      </div>
      {/* Last on purpose: a slot added before an existing sibling would shift React's tree-position ids
          (useId, $ACTION_KEY) on the secure path, where this section's DOM must stay unchanged. */}
      {previewBlockedReason !== null && (
        <p className="notice" role="note" data-preview-insecure>{previewBlockedReason}</p>
      )}
    </section>
  );
}
