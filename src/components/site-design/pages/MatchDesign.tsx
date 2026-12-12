// components | Match design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveMatch } from '@/components/site-design/club-archive/pages/Match';
import { FootyRecordMatch } from '@/components/site-design/footy-record/pages/Match';
import type { MatchDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskMatch } from '@/components/site-design/stats-desk/pages/Match';

/** `/matches/[id]` for a non-Classic design (AFLDB-ISSUE-388 P5). Classic is the page's own JSX. */
export function MatchDesign(props: MatchDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordMatch {...props} />;
    case 'stats-desk': return <StatsDeskMatch {...props} />;
    case 'club-archive': return <ClubArchiveMatch {...props} />;
  }
}
