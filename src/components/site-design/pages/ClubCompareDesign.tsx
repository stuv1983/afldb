// components | club comparison design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveClubCompare } from '@/components/site-design/club-archive/pages/ClubCompare';
import { FootyRecordClubCompare } from '@/components/site-design/footy-record/pages/ClubCompare';
import type { ClubCompareDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskClubCompare } from '@/components/site-design/stats-desk/pages/ClubCompare';

/** `/clubs/compare` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function ClubCompareDesign(props: ClubCompareDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordClubCompare {...props} />;
    case 'stats-desk': return <StatsDeskClubCompare {...props} />;
    case 'club-archive': return <ClubArchiveClubCompare {...props} />;
  }
}
