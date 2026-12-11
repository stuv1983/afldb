// components | coaches index design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveCoachesIndex } from '@/components/site-design/club-archive/pages/CoachesIndex';
import { FootyRecordCoachesIndex } from '@/components/site-design/footy-record/pages/CoachesIndex';
import type { CoachesIndexDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskCoachesIndex } from '@/components/site-design/stats-desk/pages/CoachesIndex';

/** `/coaches` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function CoachesIndexDesign(props: CoachesIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordCoachesIndex {...props} />;
    case 'stats-desk': return <StatsDeskCoachesIndex {...props} />;
    case 'club-archive': return <ClubArchiveCoachesIndex {...props} />;
  }
}
