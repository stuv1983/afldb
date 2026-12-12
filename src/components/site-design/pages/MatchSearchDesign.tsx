// components | MatchSearch design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveMatchSearch } from '@/components/site-design/club-archive/pages/MatchSearch';
import { FootyRecordMatchSearch } from '@/components/site-design/footy-record/pages/MatchSearch';
import type { MatchSearchDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskMatchSearch } from '@/components/site-design/stats-desk/pages/MatchSearch';

/** `/match-search` for a non-Classic design (AFLDB-ISSUE-388 P5). Classic is the page's own JSX. */
export function MatchSearchDesign(props: MatchSearchDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordMatchSearch {...props} />;
    case 'stats-desk': return <StatsDeskMatchSearch {...props} />;
    case 'club-archive': return <ClubArchiveMatchSearch {...props} />;
  }
}
