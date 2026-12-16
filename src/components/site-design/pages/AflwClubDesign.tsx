// components | AflwClub design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwClub } from '@/components/site-design/club-archive/pages/AflwClub';
import { FootyRecordAflwClub } from '@/components/site-design/footy-record/pages/AflwClub';
import type { AflwClubDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwClub } from '@/components/site-design/stats-desk/pages/AflwClub';

/** `/aflw/clubs/[code]` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwClubDesign(props: AflwClubDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwClub {...props} />;
    case 'stats-desk': return <StatsDeskAflwClub {...props} />;
    case 'club-archive': return <ClubArchiveAflwClub {...props} />;
  }
}
