// components | footy record shell: skip link, masthead, section bar, footer
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { FooterLines } from '@/components/site-design/footer-lines';
import { FootyRecordHeader, type HeaderLink } from '@/components/site-design/footy-record/FootyRecordHeader';
import type { ShellInput, ShellParts } from '@/components/site-design/shell-types';
import {
  AFLW_PRIMARY_NAV,
  PRIMARY_NAV,
  TOOL_NAV,
  designNavLabel,
  toolNavFor,
  type NavItem,
} from '@/lib/site-nav-model';
import '@/styles/designs/footy-record.css';

/**
 * Footy Record, "a match-day programme" (AFLDB-ISSUE-388 P1b step S3; SPEC.md
 * section 2). A Server Component: it only decides WHAT the nav holds and in
 * what order (every href from `src/lib/site-nav-model.ts`, labels through
 * `designNavLabel`); the pathname-aware masthead is `FootyRecordHeader`.
 *
 * Programme order (SPEC section 2): Seasons, Clubs, Players, Draft, Records sit
 * in the section bar, the other `PRIMARY_NAV` items follow behind "More" (and
 * in the phone menu). The lookup keys below choose ORDER only; a key that is
 * not in `PRIMARY_NAV` renders nothing.
 */
const BAR_ORDER = ['/seasons', '/clubs', '/players', '/draft', '/records'];

function programmeOrder(): { items: NavItem[]; barCount: number } {
  const lead = BAR_ORDER
    .map((href) => PRIMARY_NAV.find((item) => item.href === href))
    .filter((item): item is NavItem => item !== undefined);
  const rest = PRIMARY_NAV.filter((item) => !BAR_ORDER.includes(item.href));
  return { items: [...lead, ...rest], barCount: lead.length };
}

export function FootyRecordShell(input: ShellInput): ShellParts {
  const label = (item: NavItem): HeaderLink => ({ href: item.href, label: designNavLabel(input.design, item) });
  const { items, barCount } = programmeOrder();

  return {
    before: (
      <>
        <a className="skip-link ds-skip-link" href="#main">Skip to content</a>
        {input.banner}
        <FootyRecordHeader
          primary={items.map(label)}
          barCount={barCount}
          aflw={AFLW_PRIMARY_NAV.map(label)}
          tools={toolNavFor(input.gridAudience).map(label)}
          puzzleHrefs={TOOL_NAV.filter((item) => item.audienceGated).map((item) => item.href)}
        />
      </>
    ),
    after: (
      <footer className="ds-fr-footer" data-ds-footer>
        <FooterLines footer={input.footer} />
      </footer>
    ),
  };
}
