// components | AflwMatchSearch design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwMatchSearch } from '@/components/site-design/club-archive/pages/AflwMatchSearch';
import { FootyRecordAflwMatchSearch } from '@/components/site-design/footy-record/pages/AflwMatchSearch';
import type { AflwMatchSearchDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwMatchSearch } from '@/components/site-design/stats-desk/pages/AflwMatchSearch';

/** `/aflw/match-search` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwMatchSearchDesign(props: AflwMatchSearchDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwMatchSearch {...props} />;
    case 'stats-desk': return <StatsDeskAflwMatchSearch {...props} />;
    case 'club-archive': return <ClubArchiveAflwMatchSearch {...props} />;
  }
}
