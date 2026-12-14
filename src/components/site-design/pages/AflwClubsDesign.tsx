// components | AflwClubs design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwClubs } from '@/components/site-design/club-archive/pages/AflwClubs';
import { FootyRecordAflwClubs } from '@/components/site-design/footy-record/pages/AflwClubs';
import type { AflwClubsDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwClubs } from '@/components/site-design/stats-desk/pages/AflwClubs';

/** `/aflw/clubs` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwClubsDesign(props: AflwClubsDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwClubs {...props} />;
    case 'stats-desk': return <StatsDeskAflwClubs {...props} />;
    case 'club-archive': return <ClubArchiveAflwClubs {...props} />;
  }
}
