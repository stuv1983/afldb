// components | club archive shell: catalogue header, section trail, colophon footer
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveHeader } from '@/components/site-design/club-archive/Header';
import { ClubArchiveTrail } from '@/components/site-design/club-archive/Trail';
import { FooterLines } from '@/components/site-design/footer-lines';
import type { ShellInput, ShellParts } from '@/components/site-design/shell-types';
import { toolNavFor } from '@/lib/site-nav-model';
import '@/styles/designs/club-archive.css';

/**
 * Club Archive shell (AFLDB-ISSUE-388 plan 3.7): "a catalogue of clubs, eras
 * and people". A Server Component; the pieces that read the pathname (active
 * section, AFLW swap, the Tools drawer, the section trail) are the small client
 * components beside it. Order ahead of `<main>`: skip link, the preview banner,
 * the header (wordmark, search, theme toggle, Tools drawer, archive nav), then
 * the section trail. The footer carries the colophon lines.
 *
 * Landmarks (ISSUE-173): header, two labelled navs plus the trail, one `<main>`
 * (placed by the frame), footer; all are siblings of `<main>`, none inside it.
 */
export function ClubArchiveShell(input: ShellInput): ShellParts {
  // One audience-filtered tool list for the header and the trail (AFLDB-ISSUE-420, B3-001).
  const tools = toolNavFor(input.gridAudience);
  return {
    before: (
      <>
        <a className="skip-link ds-skip-link" href="#main">Skip to content</a>
        {input.banner}
        <ClubArchiveHeader tools={tools} />
        <ClubArchiveTrail tools={tools} />
      </>
    ),
    after: (
      <footer className="ds-ca-footer" data-ds-footer>
        <div className="ds-ca-inner">
          <FooterLines footer={input.footer} />
        </div>
      </footer>
    ),
  };
}
