// components | ISSUE-388 Draft Mode preview banner rendered by the root layout
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { PreviewExitButton } from '@/components/PreviewExitButton';
import type { SiteDesignState } from '@/lib/site-design';
import { SITE_DESIGNS } from '@/lib/site-settings';

/**
 * Shown on every page WHENEVER Draft Mode is enabled (AFLDB-ISSUE-388 plan
 * 3.5), never otherwise: the root layout renders it only when
 * `state.draftMode` is true, so a Classic page with Draft Mode off carries no
 * trace of it.
 *
 * Two states. `active`: a valid preview claim for the signed-in super admin;
 * the page is rendered in the previewed design. `ended`: Draft Mode is still
 * on (so the page is rendered per request, uncached) but the claim expired,
 * the session ended or the capability was lost, so the live design is shown.
 * `data-preview-banner` is the stable witness the preview spec and the ISR
 * no-leak proof look for (plan 5.4).
 */
export function PreviewBanner({ state }: { state: SiteDesignState }) {
  const label = state.preview
    ? SITE_DESIGNS.find((d) => d.value === state.preview)?.label ?? state.preview
    : null;
  return (
    <div
      className="preview-banner"
      role="status"
      data-preview-banner={state.preview ? 'active' : 'ended'}
      data-preview-design={state.preview ?? undefined}
    >
      <div className="container preview-banner-inner">
        <span className="preview-banner-mark" aria-hidden="true">Proof</span>
        <p className="preview-banner-text">
          {label
            ? <>Preview: <strong>{label}</strong>. Only you can see this; the live site is unchanged.</>
            : 'Preview ended; you are seeing the live site uncached.'}
        </p>
        <PreviewExitButton />
      </div>
    </div>
  );
}
