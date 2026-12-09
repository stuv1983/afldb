// components | registry dispatching a design id to its shell
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveShell } from '@/components/site-design/club-archive/Shell';
import { FootyRecordShell } from '@/components/site-design/footy-record/Shell';
import type { ShellInput, ShellParts } from '@/components/site-design/shell-types';
import { StatsDeskShell } from '@/components/site-design/stats-desk/Shell';
import '@/styles/designs/frame.css';

/**
 * Chooses the shell for a non-Classic design (AFLDB-ISSUE-388 plan 3.4, 3.7).
 *
 * A server module called by the root layout ONLY when the effective design is
 * not Classic, so a Classic render never evaluates it. `frame.css` is imported
 * here (the shared typography reset and preset neutralisation); each shell
 * imports its own `<design>.css`. Neither this module nor any shell imports
 * `src/lib/site-design-fonts.ts` (LQ5-1).
 */
export function renderDesignShell(input: ShellInput): ShellParts {
  switch (input.design) {
    case 'footy-record':
      return FootyRecordShell(input);
    case 'stats-desk':
      return StatsDeskShell(input);
    case 'club-archive':
      return ClubArchiveShell(input);
  }
}
