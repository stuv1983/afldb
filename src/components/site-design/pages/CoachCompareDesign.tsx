// components | coach comparison design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveCoachCompare } from '@/components/site-design/club-archive/pages/CoachCompare';
import { FootyRecordCoachCompare } from '@/components/site-design/footy-record/pages/CoachCompare';
import type { CoachCompareDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskCoachCompare } from '@/components/site-design/stats-desk/pages/CoachCompare';

/** `/coaches/compare` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function CoachCompareDesign(props: CoachCompareDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordCoachCompare {...props} />;
    case 'stats-desk': return <StatsDeskCoachCompare {...props} />;
    case 'club-archive': return <ClubArchiveCoachCompare {...props} />;
  }
}
