// components | stats desk shell: tool bar, left rail, bottom tabs, compare tray, footer
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { FooterLines } from '@/components/site-design/footer-lines';
import type { ShellInput, ShellParts } from '@/components/site-design/shell-types';
import { BottomChrome } from '@/components/site-design/stats-desk/BottomChrome';
import { CompareTray } from '@/components/site-design/stats-desk/CompareTray';
import { TopChrome } from '@/components/site-design/stats-desk/TopChrome';
import { toolNavFor } from '@/lib/site-nav-model';
import '@/styles/designs/stats-desk.css';

/**
 * Stats Desk shell (AFLDB-ISSUE-388 P1b step S3): "a research tool with a footy
 * accent". A Server Component; the pathname-aware pieces are the three small
 * client components imported above.
 *
 * `before`: skip link first, the preview banner, then the tool bar (`TopChrome`
 * renders the bar and the left rail as siblings). `after`: the compare tray, the
 * footer, then the fixed bottom tabs and their More panel. The frame places
 * `<main id="main">` between the two halves, so every piece is a sibling of
 * `<main>` (ISSUE-173) and the wrapper's CSS grid (`stats-desk.css`) puts header,
 * rail, main, tray and footer in their areas. Tools come from `toolNavFor`, so
 * Grid Solver appears only for a public audience.
 */
export function StatsDeskShell(input: ShellInput): ShellParts {
  const tools = toolNavFor(input.gridAudience);

  return {
    before: (
      <>
        <a className="skip-link ds-skip-link" href="#main">Skip to content</a>
        {input.banner}
        <TopChrome tools={tools} />
      </>
    ),
    after: (
      <>
        <CompareTray />
        <footer className="ds-sd-footer" data-ds-footer>
          <FooterLines footer={input.footer} />
        </footer>
        <BottomChrome tools={tools} />
      </>
    ),
  };
}
