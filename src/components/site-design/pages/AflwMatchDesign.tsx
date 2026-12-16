// components | AflwMatch design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwMatch } from '@/components/site-design/club-archive/pages/AflwMatch';
import { FootyRecordAflwMatch } from '@/components/site-design/footy-record/pages/AflwMatch';
import type { AflwMatchDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwMatch } from '@/components/site-design/stats-desk/pages/AflwMatch';

/** `/aflw/matches/[key]` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwMatchDesign(props: AflwMatchDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwMatch {...props} />;
    case 'stats-desk': return <StatsDeskAflwMatch {...props} />;
    case 'club-archive': return <ClubArchiveAflwMatch {...props} />;
  }
}
