// components | clubs index design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveClubsIndex } from '@/components/site-design/club-archive/pages/ClubsIndex';
import { FootyRecordClubsIndex } from '@/components/site-design/footy-record/pages/ClubsIndex';
import type { ClubsIndexDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskClubsIndex } from '@/components/site-design/stats-desk/pages/ClubsIndex';

/** `/clubs` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function ClubsIndexDesign(props: ClubsIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordClubsIndex {...props} />;
    case 'stats-desk': return <StatsDeskClubsIndex {...props} />;
    case 'club-archive': return <ClubArchiveClubsIndex {...props} />;
  }
}
