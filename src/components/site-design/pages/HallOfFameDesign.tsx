// components | HallOfFame design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveHallOfFame } from '@/components/site-design/club-archive/pages/HallOfFame';
import { FootyRecordHallOfFame } from '@/components/site-design/footy-record/pages/HallOfFame';
import type { HallOfFameDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskHallOfFame } from '@/components/site-design/stats-desk/pages/HallOfFame';

/** `/hall-of-fame` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function HallOfFameDesign(props: HallOfFameDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordHallOfFame {...props} />;
    case 'stats-desk': return <StatsDeskHallOfFame {...props} />;
    case 'club-archive': return <ClubArchiveHallOfFame {...props} />;
  }
}
