// components | ISSUE-388 client button ending design preview with a full load
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import { useState } from 'react';

import { exitSiteDesignPreview } from '@/app/admin/preview-exit-action';

/**
 * Ends a design preview (AFLDB-ISSUE-388 plan 3.5).
 *
 * The server action clears the Draft Mode cookie and the preview claim; the
 * page then reloads as a FULL document load, because the root layout -- which
 * draws the banner and the frame -- is reused across client-side navigations
 * and would otherwise keep showing the preview.
 */
export function PreviewExitButton() {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className="preview-banner-exit"
      data-preview-exit=""
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          await exitSiteDesignPreview();
        } finally {
          window.location.assign(window.location.href);
        }
      }}
    >
      {pending ? 'Exiting…' : 'Exit preview'}
    </button>
  );
}
